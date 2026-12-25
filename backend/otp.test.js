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
