import HubMap from "./HubMap";
import {basketEnquiry} from "./ReferencePrices";
import SellerDetails from "./SellerDetails";
import { useEffect, useRef, useState } from "react";

const money = n => "₹" + n.toLocaleString("en-IN");
const unique = values => [...new Set(values)].sort();
const mssUrl = "https://www.metturtransports.com/tracking/";

function distance(hub, coords) {
  const rad = Math.PI / 180;
  const a = Math.sin((hub.lat - coords.latitude) * rad / 2) ** 2 +
    Math.cos(coords.latitude * rad) * Math.cos(hub.lat * rad) *
    Math.sin((hub.lng - coords.longitude) * rad / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
}

async function pay(api, payload) {
  if (!window.Razorpay) await new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = resolve;
    s.onerror = () => reject(new Error("Could not load Razorpay. Check your connection."));
    document.head.append(s);
  });
  const options = await api("/api/payment/start", {method:"POST", body:JSON.stringify(payload)});
  const {name, email, phone} = payload.customer;
  const result = await new Promise((resolve, reject) => {
    const checkout = new window.Razorpay({...options, name:"Uzhavan", description:"Rice • MSS counter pickup",
      prefill:{name, email, contact:"+91" + phone}, theme:{color:"#8c3d2b"}, handler:resolve,
      modal:{ondismiss:() => reject(new Error("Payment cancelled. Your basket is saved."))}});
    checkout.open();
  });
  try {
    return await api("/api/payment/verify", {method:"POST", body:JSON.stringify(result)});
  } catch {
    throw new Error("Payment confirmation pending. Please contact the shop with " + result.razorpay_payment_id + " before paying again.");
  }
}

export function Tracking({token}) {
  const [gc, setGc] = useState("");
  useEffect(() => {
    if (!token) return;
    const refresh = () => fetch("/api/tracking/" + encodeURIComponent(token), {cache:"no-store"})
      .then(r => r.ok ? r.json() : {}).then(data => setGc(data.gc || "")).catch(() => {});
    refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [token]);
  return <div className="mss-track">
    <a href={mssUrl} target="_blank" rel="noopener noreferrer">Track MSS parcel ↗</a>
    <small>{gc ? "GC / LR " + gc + " · " : ""}Use the consignment number and registered mobile after dispatch.</small>
  </div>;
}

export function ParcelCheckout({offline = false, hubs = [], paymentMode, profile, lines, subtotal, gift, api, back, complete, busy, setBusy}) {
  const [supplyDate,setSupplyDate] = useState("");
  const today = new Date().toLocaleDateString("sv-SE", {timeZone:"Asia/Kolkata"});
  const dateAfter = days => new Date(Date.parse(today) + days * 86400000).toISOString().slice(0,10);
  const days = (Date.parse(supplyDate) - Date.parse(today)) / 86400000;
  const [reminderConsent,setReminderConsent] = useState(false);
  const [step, setStep] = useState(1);
  const [hubId, select] = useState("");
  const [state, setState] = useState("");
  const [city, setCity] = useState("");
  const [pin, setPin] = useState("");
  const [search, setSearch] = useState("");
  const [gps, setGps] = useState(null);
  const [hint, setHint] = useState("");
  const [error, setError] = useState("");
  const [customer, setCustomer] = useState({name:profile?.name || "", phone:(profile?.phone || "").replace(/\D/g,"").slice(-10), alternate:"", email:profile?.email || "", whatsapp:false});
  const form = useRef(null);
  const locationRequest = useRef(0);
  const hub = hubs.find(h => h.id === hubId);
  const count = lines.reduce((n,l) => n + l.quantity,0);
  const filtered = hubs.filter(h => (!state || h.state === state) && (!city || h.city === city) &&
    [h.name,h.address,h.city,h.phone,h.pin].join(" ").toLowerCase().includes(search.toLowerCase().trim()));
  if (gps) filtered.sort((a,b) => distance(a,gps)-distance(b,gps));
  if (pin.length === 6) filtered.sort((a,b) => Number(matches(b,pin))-Number(matches(a,pin)));
  function matches(h, value) { return h.pin === value || h.servicePins?.split(/[,\s]+/).includes(value); }
  function reset() {
    locationRequest.current++;
    select(""); setHint(""); setState(""); setCity(""); setSearch(""); setGps(null); setPin("");
    form.current.querySelector(".hub-list")?.scrollTo(0,0);
  }
  function findPin(value) {
    reset(); setPin(value);
    if (value.length !== 6) return;
    const found = hubs.find(h => h.pin === value) || hubs.find(h => matches(h,value));
    select(found?.id || "");
    setHint(found ? "Suggested counter for " + value + " · " + found.name : "No counter listed for this PIN. Try GPS or choose a counter below.");
  }
  function locate() {
    reset();
    const id = locationRequest.current;
    const failed = () => { if (id === locationRequest.current) setHint("Location unavailable. Enter your PIN or select a counter."); };
    if (!navigator.geolocation) return failed();
    setHint("Finding nearby counters…");
    navigator.geolocation.getCurrentPosition(({coords}) => {
      if (id !== locationRequest.current) return;
      const first = [...hubs].sort((a,b) => distance(a,coords)-distance(b,coords))[0];
      if (!first) return failed();
      setGps(coords); select(first.id);
      setHint("Nearest listed counter · " + first.name + " · " + distance(first,coords).toFixed(1) + " km away. Check the distance before continuing.");
    },failed,{timeout:10000,maximumAge:120000});
  }
  function changeStep(value) {
    setStep(value); setError("");
    window.scrollTo({top:0,behavior:"instant"});
  }
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    if (!hub) return setError("Select a pickup counter first.");
    if (!customer.name.trim()) return setError("Enter the receiver’s full name.");
    if (step === 1) return changeStep(2);
    if (offline || !["razorpay","demo"].includes(paymentMode)) return;
    setBusy(true); setError("");
    try {
      const payload = {customer, days, supplyDate, reminderConsent, accountCheckout:true, accountEmail:profile?.email, hubId, freight:hub.freight, subtotal,
        items:lines.map(({productId,quantity})=>({productId,quantity}))};
      const order = paymentMode === "razorpay" ? await pay(api,payload)
        : await api("/api/orders",{method:"POST",body:JSON.stringify(payload)});

      complete(order);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  function field(key, label, attrs) {
    return <label>{label}<input {...attrs} value={customer[key]} onChange={e=>setCustomer({...customer,[key]:e.target.value})}/></label>;
  }
  return <form className="parcel" ref={form} onSubmit={submit}>
    <div className="parcel-steps"><strong aria-current={step===1?"step":undefined}>1 · Parcel counter &amp; receiver</strong><strong aria-current={step===2?"step":undefined}>2 · Payment &amp; confirmation</strong></div>
    {offline && <p role="status">Online payment is unavailable. You can preview pickup costs and review your basket. Receiver details stay on this page and no order will be placed.</p>}
    {!offline && step===1 && paymentMode==="unavailable" && <p role="status">Online payments are currently unavailable. You can review pickup costs or <a href="/contact-us/">contact us</a> for help.</p>}
    <div className="parcel-layout"><div>
      {step===1 ? <>
        <div className="parcel-intro"><strong>MSS Parcel Service</strong><span>Counter pickup only</span></div>
        {hubs.length>0 && hubs.every(h=>h.freight===hubs[0].freight) &&
          <p className="parcel-tariff"><strong>Freight · {money(hubs[0].freight)} per bag</strong> · Pay at the counter</p>}
        <p>Collect your bags at the selected counter. Home delivery is unavailable.</p>
        <h3>Find your nearest counter</h3>
        <div className="parcel-fields">
          <label>PIN code<input placeholder="Enter 6 digits" inputMode="numeric" maxLength={6} value={pin} onChange={e=>findPin(e.target.value.replace(/\D/g,""))}/></label>
          <button className="locate" type="button" disabled={!hubs.length} onClick={locate}>◎ Use my location</button>
          <label>State<select value={state} onChange={e=>{reset();setState(e.target.value)}}><option value="">All states</option>{unique(hubs.map(h=>h.state)).map(v=><option key={v}>{v}</option>)}</select></label>
          <label>City / area<select value={city} onChange={e=>{reset();setState(state);setCity(e.target.value)}}><option value="">All cities</option>{unique(hubs.filter(h=>!state||h.state===state).map(h=>h.city)).map(v=><option key={v}>{v}</option>)}</select></label>
        </div>
        <input type="search" aria-label="Search pickup counters" placeholder="Search counter, street or phone" value={search} onChange={e=>{reset();setState(state);setCity(city);setSearch(e.target.value)}}/>
        <div role="status">{hint}</div>
        <div className="hub-list">{filtered.map(h=><label key={h.id} className={hubId===h.id?"chosen":""}>
          <input type="radio" name="hub" checked={hubId===h.id} onChange={()=>{locationRequest.current++;select(h.id);setHint("")}}/>
          <span><strong>{h.name} · {h.city}</strong><small>{h.address} · {h.pin}</small><small>{h.phone}{gps && " · " + distance(h,gps).toFixed(1) + " km"}</small></span>
          <b>{money(h.freight)} / bag</b>
        </label>)}
        {!filtered.length && <p>{hubs.length ? "No matches. Try a different area." : "No pickup counters are available right now."}</p>}</div>
        <h3>Receiver details</h3><p>MSS will contact this person when the bags are ready for collection.</p>
        <div className="parcel-fields">
          {field("name","Full name as on ID",{required:true,maxLength:100,autoComplete:"name"})}
          {field("phone","Mobile number",{required:true,type:"tel",autoComplete:"tel-national",placeholder:"10 digits",pattern:"[6-9][0-9]{9}",maxLength:10})}
          {field("alternate","Alternate phone (optional)",{type:"tel",pattern:"[6-9][0-9]{9}",maxLength:10})}
          {field("email","Email (optional)",{type:"email",autoComplete:"email",maxLength:160})}
        </div>
        {!offline && <>
        <h3>Your rice supply</h3>
        <label>When do you expect to run out of rice?
          <input required type="date" name="supplyDate" min={dateAfter(1)} max={dateAfter(730)}
            value={supplyDate} onChange={e=>setSupplyDate(e.target.value)}
            onClick={e=>{ if (e.isTrusted && e.detail && e.currentTarget === e.target) e.currentTarget.showPicker?.(); }}/>
        </label>
        <label className="wa-opt"><input type="checkbox" checked={reminderConsent} onChange={e=>setReminderConsent(e.target.checked)}/>Remind me on WhatsApp on the selected date.</label>
        <label className="wa-opt"><input type="checkbox" checked={customer.whatsapp} onChange={e=>setCustomer({...customer,whatsapp:e.target.checked})}/>Send my order confirmation and MSS tracking details on WhatsApp from Uzhavan (+91 99524 99582).</label>
        </>}
      </> : <>
        <h3>Pickup &amp; receiver</h3>
        <p><strong>{customer.name}</strong> · {customer.phone}<br/>{customer.alternate} {customer.email}</p>
        <p>MSS · {hub.name}<br/>{hub.address}, {hub.city}, {hub.state} {hub.pin}<br/>Counter phone · {hub.phone}</p>
        {!offline && <p>Rice supply until <strong>{new Date(supplyDate).toLocaleDateString("en-IN",{dateStyle:"medium", timeZone:"Asia/Kolkata"})}</strong>{reminderConsent && " · WhatsApp reminder requested"}</p>}
        <h3>Payment method</h3>
        {paymentMode==="razorpay" ? <p><strong>Razorpay</strong><br/>Pay securely by UPI, card, netbanking or wallet.</p> :
         <p>{paymentMode==="demo" ? "Preview order only. No money will be collected or WhatsApp message sent." : "Online payments are currently unavailable."}</p>}
        {offline ? <p><a href={basketEnquiry(lines)} target="_blank" rel="noreferrer">Ask about these packs on WhatsApp</a></p> :
          <p>Your farmer-welfare certificate will be issued to <strong>{customer.name}</strong>.</p>}
      </>}
    </div><aside><h3>Order summary</h3>
      {lines.map(l=><div key={l.productId}><span>{l.product.name}<small>{l.product.weight} × {l.quantity}</small></span><strong>{money(l.product.price*l.quantity)}</strong></div>)}
      {gift && <div><span className="reward-label">{gift.imageUrl && <img className="gift-photo" src={gift.imageUrl} alt=""/>}{gift.name}</span><b>Free</b></div>}
      <div>Subtotal<strong>{money(subtotal)}</strong></div>
      <div className="parcel-total">{offline?"Estimated rice total":"Total now"}<strong>{money(subtotal)}</strong></div>
      <p><strong>Pay at pickup</strong><br/>{hub ? money(hub.freight)+" × "+count+(count===1?" bag = ":" bags = ")+money(hub.freight*count) : "Select a counter for freight."}</p>
      {hub && <div>Including pickup freight<strong>{money(subtotal+hub.freight*count)}</strong></div>}
      {hub && <p>MSS · {hub.name}<br/>{hub.city} {hub.pin}<br/><HubMap hub={hub}/></p>}
      <a href={mssUrl} target="_blank" rel="noreferrer">MSS parcel tracker ↗</a>
    </aside></div>
    {error && <p role="alert" className="form-error">{error}</p>}
    <SellerDetails />
    {!offline && step===2 && <label className="wa-opt policy-consent"><input type="checkbox" required/><span>I agree to the <a href="/terms-and-conditions/" target="_blank" rel="noreferrer">terms and conditions</a> and have read the <a href="/privacy-policy/" target="_blank" rel="noreferrer">privacy</a>, <a href="/shipping-and-delivery/" target="_blank" rel="noreferrer">shipping</a> and <a href="/cancellation-and-refund-policy/" target="_blank" rel="noreferrer">cancellation and refund</a> policies.</span></label>}
    <div className="dialog-actions"><button className="button button-quiet" type="button" disabled={busy} onClick={()=>step===2?changeStep(1):back()}>{step===2?"Change pickup or receiver":"Back"}</button>
    <button className="button button-primary" disabled={busy || !hubs.length || (step===2 && !["demo","razorpay"].includes(paymentMode))}>{busy?"Confirming…":step===1?(offline?"Review order":"Continue to payment"):paymentMode==="demo"?"Place demo order":paymentMode!=="razorpay"?"Payments unavailable":"Pay "+money(subtotal)+" with Razorpay"}</button></div>
  </form>;
}
