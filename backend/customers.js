import {randomBytes, randomUUID, scrypt, timingSafeEqual, createHash} from "node:crypto";
import {promisify} from "node:util";
import express from "express";
import {issueCode, verifyCode} from "./otp.js";
import {message} from "./commerce.js";

const derive = promisify(scrypt);
const digest = value => createHash("sha256").update(value).digest("hex");
const lifetime = 30 * 86400000;
const cookie = {httpOnly:true, secure:process.env.NODE_ENV === "production", sameSite:"lax", path:"/"};
function check(ok, msg, status=400) {
  if (!ok) throw Object.assign(new Error(msg), {status, parcelError:true});
}
function limit(max) {
  const visits = new Map();
  return (req,res,next) => {
    const now = Date.now();
    for (const [ip,item] of visits) if (item.until < now) visits.delete(ip);
    if (!visits.has(req.ip)) visits.set(req.ip,{count:0,until:now+600000});
    check(++visits.get(req.ip).count <= max, "Too many attempts. Please try again in 10 minutes.",429);
    next();
  };
}
function token(req) {
  return digest(req.headers.cookie?.match(/(?:^|;\s*)uz_session=([^;]+)/)?.[1] || "");
}
export function account(store, req) {
  const session = store.sessions?.[token(req)];
  return session?.expires > Date.now() ? store.users.find(u=>u.id===session.userId) : null;
}
const profile = u => u && ({id:u.id,name:u.name,email:u.email,phone:u.phone});

export function customerRoutes(getStore, update, admin, cloud) {
  const router = express.Router();
  const authLimit = limit(30);
  router.use((req,res,next)=>{
    res.set("Cache-Control","no-store");
    if (req.method !== "GET" && req.get("sec-fetch-site")==="cross-site") return res.sendStatus(403);
    next();
  });
  router.get("/api/account",(req,res)=>res.set("Cache-Control","no-store").json(profile(account(getStore(),req))));
  router.patch("/api/account",authLimit,express.json({limit:"4kb"}),async(req,res)=>{
    const name=String(req.body?.name || "").trim();
    const phone=String(req.body?.phone || "").trim();
    const result=await update(next=>{
      const user=account(next,req);
      check(user,"Please log in.",401);
      check(name && name.length<=100 && /^[6-9]\d{9}$/.test(phone),"Enter your name and ten-digit mobile number.");
      user.name=name;
      user.phone=phone;
      return profile(user);
    });
    res.json(result);
  });
  router.get("/api/account/orders",(req,res)=>{
    const user = account(getStore(),req);
    check(user,"Please log in.",401);
    res.set("Cache-Control","no-store").json(getStore().orders.filter(o=>o.userId===user.id));
  });
  for (const action of ["signup","login"]) router.post("/api/account/"+action,authLimit,express.json(),async(req,res)=>{
    const email=String(req.body?.email || "").trim().toLowerCase();
    const password=req.body?.password;
    check(email.length<=160 && /^[a-z0-9._%+\-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email),"Enter a valid email.");
    check(typeof password==="string" && password.length>=8 && password.length<=128,"Use 8–128 characters for the password.");
    let user=getStore().users?.find(u=>u.email===email);
    const salt=user?.salt || randomBytes(16).toString("hex");
    const hash=await derive(password,salt,64);

    if(action==="login") {
      check(user && timingSafeEqual(hash,Buffer.from(user.hash,"hex")),"Incorrect email or password.",401);
    } else {
      check(!user,"This email is already registered. Please log in.",409);
      const name=String(req.body.name || "").trim();
      const phone=String(req.body.phone || "").trim();
      check(name && name.length<=100 && /^[6-9]\d{9}$/.test(phone),"Enter your name and ten-digit mobile number.");
      user={id:randomUUID(),name,email,phone,salt,hash:hash.toString("hex")};
    }
    res.status(202).json(await issueCode(user,action));
  });
  router.post("/api/account/verify",authLimit,express.json(),async(req,res)=>{
    const {user,action}=verifyCode(req.body?.challengeId,req.body?.code);
    const email=user.email;
    const sessionId=randomBytes(32).toString("hex");
    await update(next=>{
      next.users ??= [];
      next.sessions ??= {};
      if(action==="signup"){
        check(!next.users.some(u=>u.email===email),"This email is already registered. Please log in.",409);
        next.users.push(user);
      }
      for(const [id,s] of Object.entries(next.sessions)) if(s.expires<Date.now()) delete next.sessions[id];
      delete next.sessions[token(req)];
      next.sessions[digest(sessionId)]={userId:user.id,expires:Date.now()+lifetime};
    });
    res.cookie("uz_session",sessionId,{...cookie,maxAge:lifetime}).json(profile(user));
  });
  router.post("/api/account/logout",async(req,res)=>{
    await update(next=>{if(next.sessions) delete next.sessions[token(req)]});
    res.clearCookie("uz_session",cookie).sendStatus(204);
  });

  router.post("/api/enquiries",limit(12),express.json({limit:"3mb"}),async(req,res)=>{
    const {kind,fields,logo,consent}=req.body || {};
    check(["products","export","label","contact"].includes(kind) && fields,"Choose a request type.");
    const data={};
    for(const key of ["name","company","business","phone","email","product","city","country","category","volume","quantity","packaging","subject","message"]){
      const value=String(fields[key]||"").trim();
      check(value.length<=(key==="message"?500:120),"Please shorten "+key+".");
      if(value) data[key]=value;
    }
    const digits=data.phone?.replace(/[\s()-]/g,"") || "";
    const to=/^[6-9]\d{9}$/.test(digits) ? "91"+digits : digits.replace(/^\+/,"");
    if(kind==="contact"){
      check(data.name && data.message && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email || ""),"Enter your name, email and message.");
      if(data.phone) check(/^[1-9]\d{9,14}$/.test(to),"Check your contact number.");
    } else check(data.name && /^[1-9]\d{9,14}$/.test(to),"Enter a name and valid contact number with country code.");
    if(kind==="export" || kind==="label") check(data.company && data.quantity,"Enter your company and quantity.");
    if(kind==="export") check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email),"Enter your email.");
    const id=randomUUID();
    const item={id,kind,fields:data,to,consent:kind!=="contact" && consent===true,createdAt:new Date().toISOString(),status:"New"};
    if(kind==="label"){
      const match=typeof logo==="string" && logo.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/);
      check(match,"Choose a PNG, JPEG or WebP logo.");
      const bytes=Buffer.from(match[2],"base64");
      const signature=bytes.subarray(0,12).toString("hex");
      const valid={png:signature.startsWith("89504e470d0a1a0a"),jpeg:signature.startsWith("ffd8ff"),webp:signature.startsWith("52494646")&&signature.endsWith("57454250")};
      check(valid[match[1]] && bytes.length<=2097152,"Upload a valid logo up to 2 MB.");
      item.logo=match[1];
      await cloud.writeLogo(id,bytes);
    }
    await update(next=>{(next.enquiries ??= []).unshift(item)});
    res.status(201).json({id});
    if(kind==="contact") return;
    const details=Object.entries(data).map(([k,v])=>k+" — "+v).join(" · ");
    const [staff,customer]=await Promise.all([
      message(process.env.WHATSAPP_STAFF_NUMBER,"STAFF",[kind,id,details.slice(0,900)]),
      item.consent ? message(to,"ENQUIRY",[data.name,kind,id,data.quantity||data.volume||"To be confirmed"]) : "declined"
    ]);
    await update(next=>Object.assign(next.enquiries.find(q=>q.id===id),{staff,customer}));
  });
  router.get("/api/admin/enquiries",admin,(_,res)=>res.json(getStore().enquiries||[]));
  router.get("/api/admin/enquiries/:id/logo",admin,async(req,res)=>{
    const item=getStore().enquiries?.find(q=>q.id===req.params.id);
    check(item?.logo,"Logo not found.",404);
    res.set("X-Content-Type-Options","nosniff").type("image/"+item.logo).send(await cloud.readLogo(item.id));
  });
  router.put("/api/admin/enquiries/:id",admin,express.json(),async(req,res)=>{
    const {reply,status}=req.body;
    check(["New","In progress","Closed"].includes(status),"Select a status.");
    const item=await update(next=>{
      const q=next.enquiries?.find(q=>q.id===req.params.id);
      check(q,"Request not found.",404);
      if(reply) {
        check(q.consent && typeof reply==="string" && reply.trim() && reply.length<=600,"Check consent and response length.");
        q.reply=reply.trim();
        q.replyStatus="pending";
      }
      q.status=status;
      return q;
    });
    if(!reply) return res.json(item);
    const result=await message(item.to,"REPLY",[item.fields.name,item.id,item.reply]);
    res.json(await update(next=>{
      const q=next.enquiries.find(q=>q.id===item.id);
      q.replyStatus=result;
      return q;
    }));
  });
  return router;
}
