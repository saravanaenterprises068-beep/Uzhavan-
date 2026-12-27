import HubMap from "./HubMap";
import MemberActions, {MemberIcon} from "./MemberActions";
import {requireBuyer, returnPath} from "./buyer";
import {offlineStore} from "./ReferencePrices";
import care from "./customer-care.html?raw";
import {useEffect, useState} from "react";
import {api, money, CertificateDialog} from "./App";
import {readBasket, basketKey} from "./RiceShop";
import {ParcelCheckout, Tracking} from "./ParcelCheckout";
import "./customer.css";

function notifySessionChange() {
  try { localStorage.setItem("uzhavan-session-change", String(Date.now())); } catch { /* Optional cross-tab refresh. */ }
}

export function Auth({signup, onModeChange, onVerified, next: nextParam}) {
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const next = nextParam ?? new URLSearchParams(location.search).get("next");
  const back = returnPath(next);
  const [challenge,setChallenge]=useState(null);
  const [seconds,setSeconds]=useState(0);
  useEffect(()=>{
    if (!seconds) return;
    const timer=setTimeout(()=>setSeconds(seconds-1),1000);
    return ()=>clearTimeout(timer);
  },[seconds]);
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const form=event.currentTarget;
    const fields=Object.fromEntries(new FormData(form));
    setBusy(true);
    setError("");
    try {
      if (challenge && event.nativeEvent.submitter?.value!=="resend") {
        const verified = await api("/api/account/verify",{method:"POST",body:JSON.stringify({challengeId:challenge.challengeId,code:fields.code})});
        notifySessionChange();
        if (onVerified) onVerified(verified);
        else location.replace(back);
        return;
      }
      delete fields.code;
      const result=await api("/api/account/"+(signup?"signup":"login"),{method:"POST",body:JSON.stringify(fields)});
      setChallenge(result);
      setSeconds(60);
    } catch(e){setError(e.message)}
    finally {setBusy(false)}
  }
  return <main className="member-auth">
    <div className="member-art">
        <div className="auth-harvest" aria-hidden="true">
          {Array.from({length:18}, (_,i) => <i key={i} style={{
            left: (i*37 % 97)+"%", animationDelay: (i*73 % 390)+"ms",
            "--drift": (i*17 % 64 - 32)+"px", "--spin": (i%2 ? 195 : -165)+"deg"
          }}/>)}
        </div>
        <span>From the fields of Tamil Nadu</span><h2>Rice with roots.</h2></div>
    <form onSubmit={submit}>
      <p className="mini-kicker">UZHAVAN · MY ACCOUNT</p>
      <div hidden={!!challenge}>
      <h1>{signup?"Create an account":"Welcome back"}</h1>
      <p>{signup?"Keep your bills, certificates and parcel details together.":"Log in to use your cart, buy rice and track orders."}</p>
      {signup && <><label>Full name<input required name="name" autoComplete="name" maxLength={100}/></label>
        <label>Mobile number<input required type="tel" name="phone" autoComplete="tel-national" pattern="[6-9][0-9]{9}" placeholder="10-digit mobile number"/></label></>}
      <label>Email address<input required type="email" name="email" autoComplete="email" maxLength={160}/></label>
      <label>Password<input required type="password" minLength={8} maxLength={128} name="password" placeholder="At least 8 characters" autoComplete={signup?"new-password":"current-password"}/></label>
      </div>
      {challenge && <div key={challenge.challengeId}>
        <h1>Check your email</h1>
        <p role="status">Enter the six-digit code sent to <strong>{challenge.email}</strong>. It expires in five minutes.</p>
        <label>Verification code<input autoFocus required name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} placeholder="000000"/></label>
      </div>}
      {error && <p role="alert">{error}</p>}
      <button disabled={busy} className="button button-primary">{busy?"Please wait…":challenge?"Verify code":signup?"Sign up":"Log in"}</button>
      {challenge ? <div className="otp-actions">
        <button type="submit" formNoValidate value="resend" disabled={busy || seconds>0}>{seconds ? "Resend in "+seconds+"s" : "Resend code"}</button>
        <button type="button" disabled={busy} onClick={()=>{setChallenge(null);setError("")}}>Edit details</button>
      </div> : <p>{signup?"Already registered? ":"New to Uzhavan? "}<a href={(signup?"/login":"/signup")+"?next="+encodeURIComponent(back)} onClick={onModeChange?event=>{event.preventDefault();onModeChange(!signup)}:undefined}>{signup?"Log in":"Sign up"}</a></p>}
    </form>
  </main>;
}

function Profile({user,onUpdate}) {
  const [historyOnly,setHistoryOnly]=useState(location.hash==="#orders");
  const [editing,setEditing]=useState(false);
  const [saving,setSaving]=useState(false);
  const [message,setMessage]=useState("");
  useEffect(()=>{
    const switchView=()=>{
      setHistoryOnly(location.hash==="#orders");
      window.scrollTo(0,0);
    };
    window.addEventListener("hashchange",switchView);
    return ()=>window.removeEventListener("hashchange",switchView);
  },[]);
  async function save(event){
    event.preventDefault();
    const fields=Object.fromEntries(new FormData(event.currentTarget));
    setSaving(true);
    try {
      onUpdate(await api("/api/account",{method:"PATCH",body:JSON.stringify(fields)}));
      setEditing(false);
      setMessage("Your details have been saved.");
    } catch(e){setMessage(e.message)}
    finally {setSaving(false)}
  }
  const [orders,setOrders]=useState(null);
  const [view,setView]=useState(null);
  const [error,setError]=useState("");
  useEffect(()=>{
    const reload=()=>api("/api/account/orders").then(setOrders).catch(e=>{if(e.status===401) location.reload(); else setError(e.message)});
    reload();
    window.addEventListener("focus",reload);
    return ()=>window.removeEventListener("focus",reload);
  },[]);
  const initials=user.name.trim().split(/\s+/).slice(0,2).map(n=>n[0]).join("").toUpperCase();
  const sorted=orders && [...orders].sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  return <main className="member-main account-page">
    <div className="account-cover">
      <span className="account-initials" aria-hidden="true">{initials}</span>
      <div><span>MY ACCOUNT</span><h1>{user.name}</h1></div>
    </div>
    <div className="account-tabs">
      <a href="/profile" aria-current={!historyOnly?"page":undefined}><MemberIcon name="user"/>Profile</a>
      <a href="/profile#orders" aria-current={historyOnly?"page":undefined}><MemberIcon name="box"/>My Orders {orders && <span>{orders.length}</span>}</a>
    </div>
    <div className={historyOnly?"order-history":"account-columns"}>
    {!historyOnly && <section className="customer-details">
      <div className="account-heading"><h2>Personal details</h2>
        {!editing && <button onClick={()=>{setEditing(true);setMessage("")}}>Edit</button>}
      </div>
      {editing ? <form onSubmit={save}>
        <label>Full name<input name="name" required maxLength={100} defaultValue={user.name} autoComplete="name"/></label>
        <label>Mobile number<input name="phone" type="tel" required maxLength={10} pattern="[6-9][0-9]{9}" autoComplete="tel-national" defaultValue={user.phone}/></label>
        <p>Changes apply to future orders.</p>
        <button disabled={saving} className="button button-primary">{saving?"Saving...":"Save changes"}</button>
        <button disabled={saving} type="button" className="button button-quiet" onClick={()=>{setEditing(false);setMessage("")}}>Cancel</button>
      </form> : <dl>
        <dt>Full name</dt><dd>{user.name}</dd>
        <dt>Mobile number</dt><dd>+91 {user.phone}</dd>
        <dt>Email address</dt><dd>{user.email}</dd>
      </dl>}
      {message && <p role="status">{message}</p>}
      <a className="account-help" href="/contact-us/">Contact customer support &rarr;</a>
    </section>}
    <section>
    <div className="account-heading"><h2>{historyOnly?"My Orders":"Recent orders"}</h2>
      {!historyOnly && !!orders?.length && <a href="/profile#orders">View all &rarr;</a>}
    </div>
    {error && <p role="alert">{error}</p>}
    {!orders && !error && <p>Loading orders…</p>}
    {orders?.length===0 && <div className="empty-orders"><MemberIcon name="box"/><h3>No orders yet</h3>
      <p>Your bills, farmer certificates and parcel updates will appear here after your first order.</p>
      <a className="button button-primary" href="/shop">Shop rice &rarr;</a></div>}
    {sorted?.slice(0,historyOnly?sorted.length:3).map(o=><article className="member-order" key={o.id}>
      <div className="order-info">
        <div className="account-heading"><small>{new Date(o.createdAt).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})} &middot; {o.id}</small>
          <span className="order-status">{o.gc?"Dispatched":"Order placed"}</span></div>
        <h3>{o.items.map(i=>i.quantity+" x "+i.name+" ("+i.weight+")").join(", ")}</h3>
        <p><strong>{money(o.total)}</strong> &middot; MSS {o.hub.name} &middot; {o.payment==="demo"?"Demo order":"Paid"}</p>
        {o.hub && <div className="order-pickup"><small>{o.hub.address}, {o.hub.city} {o.hub.pin}</small><HubMap hub={o.hub}/></div>}
        {o.remindAt && <p>Refill reminder · {new Date(o.remindAt).toLocaleDateString("en-IN")}</p>}
        {o.gc && <Tracking token={o.trackingToken}/>}</div>
      <div><button className="button button-outline" onClick={()=>setView({order:o})}>View bill</button>
      {o.certificate && <button className="button button-primary" onClick={()=>setView({order:o,showCertificate:true})}>Certificate</button>}</div>
    </article>)}
    </section></div>
    {view && <CertificateDialog {...view} onClose={()=>setView(null)}/>}
  </main>;
}

function Checkout({user}) {
  const [store,setStore]=useState(null);
  const [busy,setBusy]=useState(false);
  const [order,setOrder]=useState(null);
  const direct=new URLSearchParams(location.search).get("product");
  useEffect(()=>{api("/api/store").then(setStore).catch(()=>setStore(offlineStore))},[]);
  if(!store) return <main className="member-main">Loading checkout…</main>;
  const items=direct?[{productId:direct,quantity:1}]:readBasket(user.id);
  const lines=items.map(i=>({...i,product:store.products.find(p=>p.id===i.productId)}));
  const back=()=>location.assign(direct?"/shop?product="+encodeURIComponent(direct):"/shop?cart");
  if(order) return <CertificateDialog order={order} replay onClose={()=>location.replace(user?"/profile":"/shop")}/>;
  if(!lines.length || lines.some(l=>!l.product || l.quantity>l.product.stock)) return <main className="member-main">
    <h1>{lines.length?"Your basket needs an update":"Your basket is empty"}</h1><a href="/shop?cart">Return to shop →</a></main>;
  const subtotal=lines.reduce((sum,l)=>sum+l.product.price*l.quantity,0);

  const gift=store.gifts.filter(g=>g.active && subtotal>=g.minimumSpend).sort((a,b)=>b.minimumSpend-a.minimumSpend)[0];
  function complete(result){
    if(!direct) {
      try {localStorage.removeItem(basketKey(user.id))} catch { /* Show the receipt even when storage is blocked. */ }
    }
    setOrder(result);
    history.replaceState(null,"","/checkout");
  }
  return <main className="member-main full-checkout">
    <p className="mini-kicker">UZHAVAN · MSS PARCEL SERVICE</p><h1>Checkout</h1>
    <section className="checkout-identity" aria-label="Checkout account">
      <strong>Signed in as {user.name}</strong>
      <p>After payment, find your receipt and parcel tracking in <a href="/profile#orders">My orders</a>.</p>
    </section>
    <ParcelCheckout {...store} profile={user} lines={lines} gift={gift} subtotal={subtotal} api={api} back={back} complete={complete} busy={busy} setBusy={setBusy}/>
  </main>;
}

export default function CustomerPages({path}) {
  const [user,setUser]=useState();
  const [error,setError]=useState("");
  useEffect(()=>{
    document.title=({"/checkout":"Checkout","/login":"Log in","/signup":"Sign up","/profile":"My orders"})[path]+" | Uzhavan";
    let active = true;
    async function load() {
      if (path === "/checkout" || path === "/profile") {
        const buyer = await requireBuyer();
        if (active) setUser(buyer);
        return;
      }
      try {
        const u = await api("/api/account");
        if (u?.id) return location.replace(returnPath(new URLSearchParams(location.search).get("next")));
        setUser(null);
      } catch {
        setError("Sign-in is temporarily unavailable. Please try again later.");
      }
    }
    load();
    function restore(e){if(e.persisted || e.key==="uzhavan-session-change") location.reload()}
    window.addEventListener("pageshow",restore);
    window.addEventListener("storage",restore);
    return ()=>{
      active = false;
      window.removeEventListener("pageshow",restore);
      window.removeEventListener("storage",restore);
    };
  },[path]);
  return <div className="members">
    <header><a href="/">Uzhavan<small>BY SARAVANA RICE</small></a><nav><a href="/shop">Shop rice</a>{user && <MemberActions user={user} count={readBasket(user.id).reduce((sum,i)=>sum+i.quantity,0)} onCart={()=>location.assign("/shop?cart")}/>}</nav></header>
    {error ? <main className="member-main"><h1>Sign-in required</h1><p role="alert">{error}</p>
      <button className="button button-primary" onClick={()=>location.reload()}>Try again</button>
      <a className="button button-quiet" href="/products/">Browse rice</a></main> : user===undefined ? <p>Loading…</p> : !user && ["/checkout","/profile"].includes(path) ?
      <main className="member-main"><h1>Sign in to continue</h1>
        <button className="button button-primary" onClick={async event=>setUser(await requireBuyer(event.currentTarget))}>Log in</button>
        <a className="button button-quiet" href="/products/">Browse rice</a>
      </main> : path==="/checkout"?<Checkout user={user}/>:path==="/profile"?<Profile user={user} onUpdate={setUser}/>:<Auth signup={path==="/signup"}/>}
    <footer dangerouslySetInnerHTML={{__html:care}}/>
  </div>;
}
