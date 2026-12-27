import {test} from "node:test";
import assert from "node:assert/strict";
import {createHmac, randomUUID} from "node:crypto";
import {once} from "node:events";

test("MSS checkout validates, charges only rice, and fulfils captured payments once", {skip:!process.env.FIRESTORE_EMULATOR_HOST}, async t => {
  assert.match(process.env.FIRESTORE_EMULATOR_HOST,/^(127\.0\.0\.1|localhost):\d+$/);
  Object.assign(process.env, {
    EMULATOR_SHOP:randomUUID(), PORT:"0", ADMIN_ACCESS_CODE:"test-only", NODE_ENV:"production",
    RAZORPAY_KEY_ID:"mock", RAZORPAY_KEY_SECRET:"mocksecret", RAZORPAY_WEBHOOK_SECRET:"hook",
    WHATSAPP_TRACKING_TEMPLATE:"tracking", WHATSAPP_REMINDER_TEMPLATE:"reminder", WHATSAPP_TOKEN:"mock", WHATSAPP_PHONE_ID:"123", WHATSAPP_TEMPLATE:"confirmation", WHATSAPP_GRAPH_VERSION:"vTest"
  });
  const {server} = await import("./server.js");
  if (!server.listening) await once(server,"listening");
  const url = "http://127.0.0.1:" + server.address().port;
  const http = globalThis.fetch;
  t.after(async () => {
    globalThis.fetch = http;
    server.close();
  });
  let amount;
  let sender = "+91 99524 99582";
  const sent = [];
  const payment = {id:"pay_mock", order_id:"order_mock",status:"captured",currency:"INR"};
  const mail = [];
  Object.assign(process.env,{RESEND_FROM_EMAIL:"test@example.test",RESEND_API_KEY:"mock"});
  globalThis.fetch = async (path, options) => {
    if (path === "https://api.resend.com/emails") {
      assert.equal(options.method,"POST");
      assert.equal(new Headers(options.headers).get("authorization"),"Bearer mock");
      const message=JSON.parse(options.body);
      assert.equal(message.from,"test@example.test");
      if (message.to==="rejected@example.test") return Response.json({message:"Rejected"},{status:403});
      mail.push(message);
      return Response.json({id:"mock-message-id"});
    }
    if (path === "https://api.razorpay.com/v1/orders") {
      amount = JSON.parse(options.body).amount;
      return Response.json({id:payment.order_id});
    }
    if (path === "https://api.razorpay.com/v1/payments/pay_mock") return Response.json({...payment,amount});
    if (path === "https://graph.facebook.com/vTest/123?fields=display_phone_number") {
      return Response.json({display_phone_number:sender});
    }
    if (path === "https://graph.facebook.com/vTest/123/messages") {
      sent.push(JSON.parse(options.body));
      return Response.json({messages:[{id:"mock"}]});
    }
    throw new Error("Unexpected service");
  };
  const post = (path,body,headers={}) => http(url+"/api/"+path,{method:"POST",body:JSON.stringify(body),
    headers:{"Content-Type":"application/json",...headers}});
  const store = () => http(url+"/api/store").then(r=>r.json());
  const {products:[rice],hubs:[hub]} = await store();
  const today = new Date().toLocaleDateString("sv-SE",{timeZone:"Asia/Kolkata"});
  const supplyDate = new Date(Date.parse(today)+30*86400000).toISOString().slice(0,10);
  const data = {supplyDate,reminderConsent:true,customer:{name:"Test Receiver", phone:"9000000000",whatsapp:true},
    hubId:hub.id,freight:hub.freight,items:[{productId:rice.id,quantity:2}],subtotal:rice.price*2};
  assert.equal((await post("orders",data)).status,401);
  assert.equal((await post("admin/hubs",{})).status,401);
  assert.equal((await post("payment/start",data)).status,401);
  assert.equal((await post("payment/start",{...data,accountCheckout:false})).status,401);
  const rejected = await post("account/signup",{...data.customer,email:"rejected@example.test",password:"test-only-password"});
  assert.equal(rejected.status,503);
  assert.equal(rejected.headers.get("set-cookie"),null);
  assert.equal((await rejected.json()).challengeId,undefined);
  const signup = async email => {
    const response = await post("account/signup",{...data.customer,email,password:"test-only-password"});
    assert.equal(response.status,202);
    assert.equal(response.headers.get("set-cookie"),null);
    const {challengeId}=await response.json();
    assert.equal(mail.at(-1).to,email);
    const code=mail.at(-1).text.match(/\b[0-9]{6}\b/)[0];
    assert.ok(mail.at(-1).html.includes(`<strong>${code}</strong>`));
    const verify=code=>post("account/verify",{challengeId,code});
    assert.equal((await verify(code==="111111"?"222222":"111111")).status,400);
    const verified=await verify(code);
    assert.equal(verified.status,200);
    assert.equal((await verify(code)).status,400);
    return verified.headers.get("set-cookie").split(";")[0];
  };
  const buyer = await signup("buyer@example.test");
  const other = await signup("other@example.test");
  for (const change of [{supplyDate:today},{supplyDate:"2027-02-30"},{supplyDate:"2099-01-01"},{freight:0},{subtotal:1},{hubId:"invalid"},{customer:{phone:"123"}}]) {
    assert.equal((await post("payment/start",{...data,...change},{cookie:buyer})).status,change.subtotal ? 409 : 400);
  }
  const loginRequest = await post("account/login",{email:"buyer@example.test",password:"test-only-password"});
  assert.equal(loginRequest.status,202);
  assert.equal(loginRequest.headers.get("set-cookie"),null);
  assert.match(mail.at(-1).text,/log in to Uzhavan/);
  const loginCode=mail.at(-1).text.match(/\b[0-9]{6}\b/)[0];
  const verifiedLogin=await post("account/verify",{challengeId:(await loginRequest.json()).challengeId,code:loginCode});
  assert.equal(verifiedLogin.status,200);
  assert.ok(verifiedLogin.headers.get("set-cookie"));
  const orders = cookie => http(url+"/api/account/orders",{headers:{cookie}});
  assert.equal((await orders("")).status,401);
  assert.equal((await post("payment/start",{...data,accountCheckout:false},{cookie:buyer})).status,409);
  assert.equal((await post("payment/start",{...data,accountCheckout:true,accountEmail:"another@example.test"},{cookie:buyer})).status,409);
  data.accountCheckout=true;
  assert.equal((await post("payment/start",data)).status,401);
  assert.equal((await post("payment/start",data,{cookie:buyer})).status,200);
  assert.equal(amount, rice.price*200);
  assert.equal((await store()).products[0].stock,rice.stock);
  const sign = (text,key) => createHmac("sha256",key).update(text).digest("hex");
  const verify = {razorpay_order_id:payment.order_id,razorpay_payment_id:payment.id,
    razorpay_signature:sign("order_mock|pay_mock","mocksecret")};
  assert.equal((await post("payment/verify",{...verify,razorpay_signature:"bad"},{cookie:buyer})).status,400);
  assert.equal((await post("payment/verify",verify)).status,401);
  assert.equal((await post("payment/verify",verify,{cookie:other})).status,404);
  payment.status="authorized";
  assert.equal((await post("payment/verify",verify,{cookie:buyer})).status,409);
  assert.equal(sent.length,0);
  payment.status="captured";
  const event = {event:"payment.captured",payload:{payment:{entity:{...payment,amount}}}};
  assert.equal((await post("razorpay/webhook",event)).status,403);
  const hook = await post("razorpay/webhook",event,{"x-razorpay-signature":sign(JSON.stringify(event),"hook")});
  assert.equal(hook.status,204);
  const order = await (await post("payment/verify",verify,{cookie:buyer})).json();
  assert.equal(order.certificate.customerName, data.customer.name);
  assert.equal(order.certificate.orderId, order.id);
  assert.equal(order.days,30);
  assert.equal(order.remindAt,supplyDate+"T03:30:00.000Z");
  assert.equal(order.freight,218);
  assert.equal(order.total,data.subtotal);
  assert.equal((await store()).products[0].stock,rice.stock-2);
  assert.equal(sent.length,1);
  assert.equal(sent[0].to,"91"+data.customer.phone);
  assert.equal(sent[0].template.components[0].parameters[1].text,order.id);
  const {sendConfirmation} = await import("./commerce.js");
  sender = "+91 90000 00001";
  assert.equal(await sendConfirmation(order), "sender mismatch");
  assert.equal(sent.length, 1);
  sender="+91 99524 99582";
  assert.deepEqual(await (await orders(other)).json(),[]);
  assert.deepEqual((await (await orders(buyer)).json()).map(o=>o.id),[order.id]);
  const login = await post("admin/login",{accessCode:"test-only"});
  const cookie = login.headers.get("set-cookie").split(";")[0];
  const resp = await http(url+"/api/admin/orders/"+order.id+"/tracking",{method:"PUT",
    headers:{cookie,"Content-Type":"application/json"},body:JSON.stringify({gc:"QA123"})});
  assert.equal(resp.status,200);
  assert.equal(sent[1].template.name,"tracking");
  assert.equal(sent[1].template.components[0].parameters[2].text,"QA123");
  const {startReminders} = await import("./commerce.js");
  const due = {...order,remindAt:new Date(0).toISOString()};
  const db = {orders:[{...due,id:"no-consent",reminderConsent:false},due]};
  let timer;
  await new Promise(resolve=>{
    timer=startReminders(()=>db, mutate=>{mutate(db);resolve()});
  });
  clearInterval(timer);
  assert.equal(due.reminderStatus,"accepted");
  assert.equal(sent.length,3);
  assert.equal(sent[2].template.name,"reminder");
  assert.equal(sent[2].to,"91"+data.customer.phone);
  assert.equal(sent[2].template.components[0].parameters[2].text,"30");
  const track = cookie=>http(url+"/api/tracking/"+order.trackingToken,{headers:{cookie}});
  assert.equal((await track("")).status,401);
  assert.equal((await track(other)).status,404);
  assert.deepEqual(await (await track(buyer)).json(),{gc:"QA123"});
  assert.equal((await post("payment/verify",verify,{cookie:other})).status,404);
});
