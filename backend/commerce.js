import { createHmac, timingSafeEqual } from "node:crypto";

const env = process.env;
const whatsappSender = "919952499582";
export const paymentMode = env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET
  ? "razorpay" : env.FIRESTORE_EMULATOR_HOST && env.NODE_ENV !== "production" ? "demo" : "unavailable";

export function authentic(value, signature, secret = env.RAZORPAY_KEY_SECRET) {
  if (!secret || !/^[a-f\d]{64}$/i.test(signature || "")) return false;
  const mac = createHmac("sha256", secret).update(value).digest();
  return timingSafeEqual(mac, Buffer.from(signature, "hex"));
}

export async function gateway(path, payload) {
  const auth = Buffer.from(env.RAZORPAY_KEY_ID + ":" + env.RAZORPAY_KEY_SECRET).toString("base64");
  const result = await fetch("https://api.razorpay.com/v1/" + path, {
    method: payload ? "POST" : "GET",
    headers: { Authorization: "Basic " + auth, "Content-Type": "application/json" },
    body: payload && JSON.stringify(payload), signal: AbortSignal.timeout(12000)
  });
  if (!result.ok) throw new Error("Razorpay request failed: " + result.status);
  return result.json();
}

// Approved utility template parameters: receiver, order ID, rice total, pickup counter.
export async function sendConfirmation(order) {
  if (!order.customer.whatsapp) return "declined";
  if (order.payment === "demo" || env.RAZORPAY_KEY_ID?.startsWith("rzp_test_")) return "demo";
  return message("91"+order.customer.phone, "", [order.customer.name,order.id,"₹"+order.total,order.hub.name]);
}

export async function message(to, kind, params) {
  const { WHATSAPP_TOKEN, WHATSAPP_PHONE_ID, WHATSAPP_GRAPH_VERSION } = env;
  const WHATSAPP_TEMPLATE = env[kind ? "WHATSAPP_"+kind+"_TEMPLATE" : "WHATSAPP_TEMPLATE"];
  if (!to || !/^[1-9]\d{9,14}$/.test(to) || to === whatsappSender) return "check recipient";
  if (!WHATSAPP_TOKEN || !WHATSAPP_PHONE_ID || !WHATSAPP_TEMPLATE || !WHATSAPP_GRAPH_VERSION) return "unconfigured";
  try {
    const phoneUrl = "https://graph.facebook.com/" + WHATSAPP_GRAPH_VERSION + "/" + WHATSAPP_PHONE_ID;
    const authorization = "Bearer " + WHATSAPP_TOKEN;
    // Meta uses an opaque phone ID. Check the registered number before sending buyer details.
    const lookup = await fetch(phoneUrl + "?fields=display_phone_number", {
      headers: { Authorization: authorization }, signal: AbortSignal.timeout(8000)
    });
    if (!lookup.ok) return "sender lookup failed";
    const { display_phone_number } = await lookup.json();
    if (display_phone_number?.replace(/\D/g, "") !== whatsappSender) return "sender mismatch";
    const result = await fetch(phoneUrl + "/messages", {
      method: "POST", signal: AbortSignal.timeout(8000),
      headers: { Authorization: authorization, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp", to, type: "template",
        template: { name: WHATSAPP_TEMPLATE, language: { code: env.WHATSAPP_LANGUAGE || "en" },
          components: [{ type: "body", parameters: params
            .map(text => ({ type: "text", text: text.replace(/\s+/g, " ") })) }] }
      })
    });
    return result.ok && (await result.json()).messages?.[0]?.id ? "accepted" : "failed";
  } catch { return "failed"; }
}

export async function orderUpdate(order, kind) {
  if (kind==="REMINDER" ? !order.reminderConsent : !order.customer.whatsapp) return "declined";
  if (order.payment==="demo" || env.RAZORPAY_KEY_ID?.startsWith("rzp_test_")) return "demo";
  const details = kind==="TRACKING" ? [order.gc, order.hub.name, "https://www.metturtransports.com/tracking/"] : [String(order.days)];
  return message("91"+order.customer.phone,kind,[order.customer.name,order.id,...details]);
}

export function startReminders(getStore,update) {
  let running=false;
  async function run() {
    if(running) return;
    running=true;
    try {
      const due=getStore().orders.filter(o=>o.reminderConsent && o.remindAt && Date.parse(o.remindAt)<=Date.now()
        && !["accepted","demo","declined"].includes(o.reminderStatus) && !(o.nextAttempt>Date.now()));
      for (const order of due) {
        const status=await orderUpdate(order,"REMINDER");
        await update(next=>{
          const saved=next.orders.find(o=>o.id===order.id);
          saved.reminderStatus=status;
          saved.nextAttempt=Date.now()+3600000;
        });
      }
    } catch(error) { console.error("Reminder processing failed", error.message); }
    finally { running=false; }
  }
  const timer=setInterval(run,60000);
  timer.unref();
  run();
  return timer;
}
