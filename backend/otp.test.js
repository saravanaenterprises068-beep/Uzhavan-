import {test} from "node:test";
import assert from "node:assert/strict";
import {issueCode,verifyCode} from "./otp.js";

test("OTP cooldown, replacement, single use, expiry and lockout", async t=>{
  const user={email:"otp@example.test"};
  process.env.RESEND_API_KEY="mock";
  process.env.RESEND_FROM_EMAIL="sender@example.test";
  let now=Date.now();
  t.mock.method(Date,"now",()=>now);
  const codes=[];
  t.mock.method(globalThis,"fetch",async(url,options)=>{
    assert.equal(url,"https://api.resend.com/emails");
    const body=JSON.parse(options.body);
    assert.equal(body.to,user.email);
    codes.push(body.text.match(/\b\d{6}\b/)[0]);
    return Response.json({id:"mock"});
  });
  const first=await issueCode(user,"signup");
  await assert.rejects(issueCode(user,"signup"),{status:429});
  now+=60001;
  const replacement=await issueCode(user,"signup");
  assert.throws(()=>verifyCode(first.challengeId,codes[0]),/expired/);
  assert.equal(verifyCode(replacement.challengeId,codes[1]).user.email,user.email);
  assert.throws(()=>verifyCode(replacement.challengeId,codes[1]),/already used/);
  const expired=await issueCode(user,"login");
  now+=300001;
  assert.throws(()=>verifyCode(expired.challengeId,codes[2]),/expired/);
  const locked=await issueCode(user,"login");
  for(let i=1;i<=5;i++){
    assert.throws(()=>verifyCode(locked.challengeId,"invalid"),{status:i===5?429:400});
  }
  assert.throws(()=>verifyCode(locked.challengeId,codes[3]),/expired/);
  assert.equal(codes.length,4);
  delete process.env.RESEND_API_KEY;
  await assert.rejects(issueCode(user,"login"),{status:503});
  assert.equal(codes.length,4);
});

test("OTP send failures log provider diagnostics without credentials or email addresses", async t=>{
  process.env.RESEND_API_KEY="resend-test-secret";
  process.env.RESEND_FROM_EMAIL="sender@example.test";
  t.mock.method(globalThis,"fetch",async()=>Response.json(
    {name:"validation_error",statusCode:403,message:"Sender sender@example.test cannot send to person@example.test"},
    {status:403}
  ));
  let logged;
  t.mock.method(console,"error",(...args)=>{logged=args});

  await assert.rejects(issueCode({email:"person@example.test"},"signup"),{status:503});
  assert.equal(logged[0],"Resend OTP email failed");
  assert.equal(logged[1].statusCode,403);
  assert.match(logged[1].message,/Sender \[sender\] cannot send to \[recipient\]/);
  assert.doesNotMatch(JSON.stringify(logged),/sender@example\.test|person@example\.test|resend-test-secret/);
});

test("Resend sandbox rejection explains the sender restriction without exposing the owner", async t=>{
  process.env.RESEND_API_KEY="mock";
  process.env.RESEND_FROM_EMAIL="onboarding@resend.dev";
  t.mock.method(globalThis,"fetch",async()=>Response.json({
    name:"validation_error",statusCode:403,
    message:"You can only send testing emails to your own email address (owner@example.test)."
  },{status:403}));
  const log=t.mock.method(console,"error",()=>{});
  for (const action of ["signup","login"]) {
    await assert.rejects(issueCode({email:action+"@example.test"},action),error=>{
      assert.equal(error.status,503);
      assert.match(error.message,/test mode/);
      assert.doesNotMatch(error.message,/owner@example.test|try again in a minute/);
      return true;
    });
  }
  assert.doesNotMatch(JSON.stringify(log.mock.calls.map(c=>c.arguments)),/owner@example.test/);
});
