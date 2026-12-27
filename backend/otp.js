import {Resend} from "resend";
import {randomBytes, randomInt, createHmac, timingSafeEqual} from "node:crypto";

const secret = randomBytes(32);
const hash = (id, code) => createHmac("sha256",secret).update(id+code).digest();
const pending = new Map();
const recent = new Map();
const fail = (message,status=400) => {throw Object.assign(new Error(message), {status,parcelError:true})};

function sweep() {
  const now = Date.now();
  for (const [id,item] of pending) if (item.expires <= now) pending.delete(id);
  for (const [email,item] of recent) if (item.until <= now) recent.delete(email);
}
setInterval(sweep,60000).unref();

function deliveryFailure(error, sender) {
  const status = error?.statusCode;
  const detail = String(error?.message || "");
  if (status === 403 && /@resend\.dev>?$/i.test(sender) &&
      /only send testing emails|own email address|testing emails to/i.test(detail)) {
    fail("Email verification is in test mode. Only the Resend account owner's email can receive codes until the shop verifies a sender domain.", 503);
  }
  if (status === 401 || status === 403 || /domain is not verified/i.test(detail)) {
    fail("Email verification needs attention from the shop. Please contact support.", 503);
  }
  if (status === 429) fail("The email service has reached its sending limit. Please try again later.", 503);
  fail("We could not send the code. Please try again in a minute.", 503);
}

export async function issueCode(user,action) {
  const sender = process.env.RESEND_FROM_EMAIL?.trim();
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!sender || !apiKey) fail("Email verification is not configured. Please contact the shop.",503);
  const email = user.email;
  const now = Date.now();
  const previous = recent.get(email);
  if (previous?.next > now) fail("Please wait a minute before requesting another code.",429);
  const window = previous?.until > now ? previous : {until:now+3600000,count:0};
  if (window.count >= 6) fail("Email limit reached. Please try again in an hour.",429);
  window.next = now+60000;
  window.count++;
  recent.set(email,window);
  const id = randomBytes(24).toString("hex");
  const code = String(randomInt(1000000)).padStart(6,"0");
  const purpose = action==="signup" ? "create your Uzhavan account" : "log in to Uzhavan";
  const note = "This code expires in 5 minutes. Never share it. If you did not request it, ignore this email.";
  try {
    const resend = new Resend(apiKey);
    const {data,error} = await resend.emails.send({
      from: sender,
      to: email,
      subject: "Your Uzhavan verification code",
      html: `<div style="max-width:480px;margin:auto;padding:28px;background:#fcf7ef;color:#40291e;font:16px/1.5 Arial,sans-serif">
        <strong style="font: bold 28px Georgia,serif;color:#8c3d2b">Uzhavan</strong>
        <p>Use this code to ${purpose}.</p>
        <p style="letter-spacing:6px;font-size:32px;color:#8c3d2b"><strong>${code}</strong></p>
        <p>${note}</p>
      </div>`,
      text: "Your code to " + purpose + " is " + code + ". " + note
    }, {signal:AbortSignal.timeout(15000)});
    if (error) throw error;
    if (!data?.id) throw new Error("Resend returned no email ID");
  } catch (error) {
    const message = String(error?.message || "")
      .replaceAll(email, "[recipient]")
      .replaceAll(sender, "[sender]")
      .replaceAll(apiKey, "[redacted]")
      .replace(/\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b/g, "[email]")
      .slice(0, 240);
    console.error("Resend OTP email failed", {
      statusCode: Number.isInteger(error?.statusCode) ? error.statusCode : undefined,
      type: typeof error?.name === "string" ? error.name : "UnknownError",
      message,
    });
    deliveryFailure(error, sender);
  }
  if (recent.get(email) !== window || window.next !== now+60000) fail("Use the newest email code.");
  for (const [key,item] of pending) if (item.user.email===email) pending.delete(key);
  pending.set(id,{user, action, digest:hash(id,code), expires:Date.now()+300000, attempts:5});
  return {challengeId:id,email};
}

export function verifyCode(id,code) {
  const item = pending.get(id);
  if (!item || item.expires <= Date.now()) fail("Code expired or already used. Start again.");
  if (typeof code !== "string" || !/^\d{6}$/.test(code) || !timingSafeEqual(hash(id,code),item.digest)) {
    if (--item.attempts===0) {
      pending.delete(id);
      fail("Too many incorrect codes. Start again.",429);
    }
    fail("Incorrect verification code. Please try again.");
  }
  pending.delete(id);
  const window = recent.get(item.user.email);
  if (window) window.next = 0;
  return item;
}
