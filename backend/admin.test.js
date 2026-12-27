import {test} from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {once} from "node:events";

const host = process.env.FIRESTORE_EMULATOR_HOST;
test("Admin workflows and customer-facing store", {skip:!host}, async t => {
  assert.match(host,/^(127\.0\.0\.1|localhost):\d+$/);
  Object.assign(process.env,{
    NODE_ENV:"test", PORT:"0", EMULATOR_SHOP:randomUUID(), ADMIN_ACCESS_CODE:"test-only",
    WHATSAPP_TOKEN:"", RAZORPAY_KEY_ID:"", RAZORPAY_KEY_SECRET:"", RESEND_API_KEY:""
  });
  const {server}=await import("./server.js");
  if (!server.listening) await once(server,"listening");
  t.after(()=>server.close());
  const url="http://127.0.0.1:"+server.address().port+"/api/";
  let cookie="";
  async function request(path,method="GET",body,status=200,session=cookie){
    const response=await fetch(url+path,{method,headers:{cookie:session,"Content-Type":"application/json"},body:JSON.stringify(body)});
    assert.equal(response.status,status,method+" "+path+" returned "+response.status);
    if (response.status===204) return;
    if (path==="admin/login" && status===200) cookie=response.headers.get("set-cookie").split(";")[0];
    if (response.headers.get("content-type")?.startsWith("image/")) return Buffer.from(await response.arrayBuffer());
    return response.json();
  }
  const store=()=>request("store");
  await t.test("authentication and admin-only reads and writes",async()=>{
    await request("health");
    for (const path of ["session","orders","hubs","enquiries","site"]) await request("admin/"+path,"GET",undefined,401);
    for (const path of ["products","gifts","hubs"]) await request("admin/"+path,"POST",{},401);
    await request("admin/login","POST",{accessCode:"wrong"},401);
    await request("admin/login","POST",{accessCode:"test-only"});
    await request("admin/session");
    assert.deepEqual(Object.keys(await store()).sort(),["gifts","hubs","paymentMode","products"]);
  });
  const initial=await store();
  await t.test("product image upload, retention, removal and access",async()=>{
    const path="admin/products";
    const sample=initial.products[0];
    const photo="UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA";
    const imageUrl="data:image/webp;base64,"+photo;
    await request(path,"POST",{...sample,imageUrl},401,"");
    for (const invalid of ["invalid", "data:image/jpeg;base64,"+photo, "https://example.org/image.jpg"]) {
      await request(path,"POST",{...sample,imageUrl:invalid},400);
    }
    const item=await request(path,"POST",{...sample,imageUrl},201);
    assert.equal(item.imageUrl,imageUrl);
    assert.ok(!("photo" in item));
    assert.equal((await store()).products.find(p=>p.id===item.id).imageUrl,imageUrl);
    const detail=path+"/"+item.id;
    assert.equal((await request(detail,"PUT",sample)).imageUrl,imageUrl);
    assert.equal((await request(detail,"PUT",{...item,imageUrl:null})).imageUrl,undefined);
    await request(detail,"DELETE",undefined,204);
  });
  const samples={
    products:{...initial.products[0],category:"Raw Rice",price:345},
    gifts:{...initial.gifts[0],active:true},
    hubs:{...initial.hubs[0],active:true,servicePins:"600001, 600002"}
  };
  for (const [kind,sample] of Object.entries(samples)) await t.test(kind+" validation and CRUD",async()=>{
    const path="admin/"+kind;
    await request(path,"POST",{...sample,name:" "},400);
    const created=await request(path,"POST",{...sample,name:"QA "+kind},kind==="hubs"?200:201);
    assert.notEqual(created.id,sample.id);
    assert.deepEqual((await store())[kind].find(x=>x.id===created.id),created);
    const detail=path+"/"+created.id;
    const edited=await request(detail,"PUT",{...created,name:"Revised",active:false});
    assert.equal(edited.name,"Revised");
    if (kind==="hubs") {
      assert.ok(!(await store()).hubs.some(x=>x.id===created.id));
      assert.deepEqual((await request(path)).find(x=>x.id===created.id),edited);
    } else assert.deepEqual((await store())[kind].find(x=>x.id===created.id),edited);
    await request(detail,"DELETE",undefined,kind==="hubs"?200:204);
    await request(detail,"DELETE",undefined,kind==="hubs"?400:404);
    assert.deepEqual((await store())[kind],initial[kind]);
  });
  await t.test("footer, events, news and articles including drafts",async()=>{
    const contact={tradeName:"QA Store",legalName:"QA Owner",dispatch:"Test dispatch",refund:"Test refund",address:"Chennai",email:"info@example.test",phone:"9000000000",instagram:"https://example.test/"};
    const posts=["event","news","article"].map(type=>({type,date:"2026-12-25",published:false,title:type,body:"Test details"}));
    const save=()=>request("admin/site","PUT",{contact,posts});
    await request("admin/site","PUT",{contact:{phone:"bad"},posts},400);
    await save();
    assert.deepEqual((await request("site")).posts,[]);
    assert.deepEqual((await request("admin/site")).posts,posts);
    for(const post of posts){post.published=true;post.title+=" edited"}
    await save();
    assert.deepEqual((await request("site")).posts,posts);
    for(const key of Object.keys(contact)) assert.equal((await request("site")).contact[key],contact[key]);
    posts.splice(0);await save();
    assert.deepEqual((await request("site")).posts,[]);
  });
  await t.test("contact requests reach admin without requiring a phone or opting into WhatsApp",async()=>{
    const fields={name:"Customer",email:"qa@example.test",subject:"Pickup",message:"Where can I collect?"};
    await request("enquiries","POST",{kind:"contact",fields:{...fields,message:""}},400);
    const {id}=await request("enquiries","POST",{kind:"contact",fields,consent:true},201);
    const saved=(await request("admin/enquiries")).find(q=>q.id===id);
    assert.deepEqual(saved.fields,fields);
    assert.equal(saved.consent,false);
  });
  await t.test("quotes, exports, logo access, consent, replies and closure",async()=>{
    const fields={company:"QA",quantity:"100 bags",phone:"9000000000",name:"Test",email:"qa@example.test"};
    const logo="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
    await request("enquiries","POST",{kind:"label",fields,logo:"data:image/png;base64,AAAA"},400);
    for(const kind of ["products","export","label"]){
      const consent=kind!=="products";
      const {id}=await request("enquiries","POST",{kind,fields,logo,consent},201);
      const path="admin/enquiries/"+id;
      const saved=(await request("admin/enquiries")).find(q=>q.id===id);
      assert.deepEqual(saved.fields,fields);
      if(kind==="label"){
        await request(path+"/logo","GET",undefined,401,"");
        assert.deepEqual(await request(path+"/logo"),Buffer.from(logo.split(",")[1],"base64"));
      }
      const updated=await request(path,"PUT",{status:"In progress",reply:"Thank you"},consent?200:400);
      if(consent)assert.equal(updated.replyStatus,"unconfigured");
      assert.equal((await request(path,"PUT",{status:"Closed"})).status,"Closed");
    }
  });
  await t.test("stock, gift award, customer-only checkout, tracking and logout",async()=>{
    const rice=initial.products[0],hub=initial.hubs[0];
    const imageUrl="data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA";
    const gift=initial.gifts[0];
    await request("admin/gifts/"+gift.id,"PUT",{...gift,imageUrl:"bad"},400);
    await request("admin/gifts/"+gift.id,"PUT",{...gift,imageUrl});
    const mapsUrl="https://maps.app.goo.gl/example";
    await request("admin/hubs/"+hub.id,"PUT",{...hub,mapsUrl:"https://example.org/maps"},400);
    await request("admin/hubs/"+hub.id,"PUT",{...hub,mapsUrl});
    const body={customer:{name:"Test",phone:"9000000000"},days:10,hubId:hub.id,freight:hub.freight,subtotal:rice.price*4,items:[{productId:rice.id,quantity:4}]};
    await request("orders","POST",body,401);
    const adminCookie=cookie;
    const originalFetch=globalThis.fetch;
    let code;
    process.env.RESEND_API_KEY="mock";
    process.env.RESEND_FROM_EMAIL="shop@example.test";
    globalThis.fetch=async (path,options)=>{
      if(path!=="https://api.resend.com/emails") return originalFetch(path,options);
      code=JSON.parse(options.body).text.match(/\b[0-9]{6}\b/)[0];
      return Response.json({id:"mock"});
    };
    try {
      const {challengeId}=await request("account/signup","POST",{...body.customer,email:"customer@example.test",password:"customer-test-password"},202);
      const verified=await originalFetch(url+"account/verify",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({challengeId,code})});
      assert.equal(verified.status,200);
      cookie=verified.headers.get("set-cookie").split(";")[0];
    } finally { globalThis.fetch=originalFetch; }
    const buyerCookie=cookie;
    const changes={name:"Updated buyer",phone:"9888888888",email:"ignored@example.test"};
    await request("account","PATCH",changes,401,"");
    await request("account","PATCH",{...changes,phone:"123"},400);
    const updated=await request("account","PATCH",changes);
    assert.equal(updated.email,"customer@example.test");
    assert.equal(updated.phone,changes.phone);
    assert.equal((await request("account")).name,changes.name);
    for(const days of [0,731,1.5])await request("orders","POST",{...body,days},400);
    await request("orders","POST",{...body,items:[{productId:rice.id,quantity:rice.stock},{productId:rice.id,quantity:1}]},400);
    const order=await request("orders","POST",body,201);
    cookie=adminCookie;
    assert.equal(order.gift.imageUrl,imageUrl);
    assert.equal(order.hub.mapsUrl,mapsUrl);
    assert.equal((await store()).products[0].stock,rice.stock-4);
    assert.equal((await request("admin/orders"))[0].id,order.id);
    await request("admin/orders/"+order.id+"/tracking","PUT",{gc:"x"},400);
    await request("admin/orders/"+order.id+"/tracking","PUT",{gc:"test123"});
    assert.deepEqual(await request("tracking/"+order.trackingToken,"GET",undefined,200,buyerCookie),{gc:"TEST123"});
    await request("admin/logout","POST",{},204);
    await request("admin/orders","GET",undefined,401);
  });
});
