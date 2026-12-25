import {offlineStore, basketEnquiry} from "./ReferencePrices";
import care from "./customer-care.html?raw";
import {useEffect, useState} from "react";
import {api, money, CertificateDialog} from "./App";
import {readBasket, basketKey} from "./RiceShop";
import {ParcelCheckout, Tracking} from "./ParcelCheckout";
import "./customer.css";

export function Auth({signup, onModeChange, next: nextParam}) {
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const next = nextParam ?? new URLSearchParams(location.search).get("next");
  const back = /^\/checkout(\?product=[\w%-]+)?$/.test(next) ? next : "/profile";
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
        await api("/api/account/verify",{method:"POST",body:JSON.stringify({challengeId:challenge.challengeId,code:fields.code})});
        location.replace(back);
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
      <p>{signup?"Keep your bills, certificates and parcel details together.":"Log in to track your rice orders."}</p>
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

function Profile({user}) {
  const [orders,setOrders]=useState(null);
  const [view,setView]=useState(null);
  const [error,setError]=useState("");
  useEffect(()=>{
    const reload=()=>api("/api/account/orders").then(setOrders).catch(e=>{if(e.status===401)location.replace("/login");else setError(e.message)});
    reload();
    window.addEventListener("focus",reload);
    return ()=>window.removeEventListener("focus",reload);
  },[]);
  async function logout(){
    try {await api("/api/account/logout",{method:"POST"});localStorage.removeItem("uzhavan-last-tracking");location.replace("/")}
    catch(e){setError(e.message)}
  }
  return <main className="member-main">
    <p className="mini-kicker">MY ACCOUNT</p>
    <h1>{user.name}</h1><p>{user.email} · {user.phone}</p>
    <button className="button button-outline" onClick={logout}>Log out</button>
    <h2>My orders</h2>
    {error && <p role="alert">{error}</p>}
    {!orders && !error && <p>Loading orders…</p>}
    {orders?.length===0 && <p>No orders yet. <a href="/shop">Shop for rice →</a></p>}
    {orders?.map(o=><article className="member-order" key={o.id}>
      <div><small>{new Date(o.createdAt).toLocaleDateString("en-IN")} · {o.id}</small>
        <h3>{o.items.map(i=>i.quantity+" × "+i.name).join(", ")} · ₹{o.total}</h3>
        <p>{o.gc?"Dispatched":"Order placed"} · MSS {o.hub.name}</p>
        {o.remindAt && <p>Refill reminder · {new Date(o.remindAt).toLocaleDateString("en-IN")}</p>}
        <Tracking token={o.trackingToken}/></div>
      <div><button className="button button-outline" onClick={()=>setView({order:o})}>View bill</button>
      {o.certificate && <button className="button button-primary" onClick={()=>setView({order:o,showCertificate:true})}>Certificate</button>}</div>
    </article>)}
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
  const items=direct?[{productId:direct,quantity:1}]:readBasket();
  const lines=items.map(i=>({...i,product:store.products.find(p=>p.id===i.productId)}));
  const back=()=>location.assign(direct?"/shop?product="+encodeURIComponent(direct):"/shop?cart");
  if(order) return <CertificateDialog order={order} replay onClose={()=>location.replace(user?"/profile":"/shop")}/>;
  if(!lines.length || lines.some(l=>!l.product || l.quantity>l.product.stock)) return <main className="member-main">
    <h1>{lines.length?"Your basket needs an update":"Your basket is empty"}</h1><a href="/shop?cart">Return to shop →</a></main>;
  const subtotal=lines.reduce((sum,l)=>sum+l.product.price*l.quantity,0);
  if (store.offline) return <main className="member-main full-checkout">
    <h1>Review your order</h1>
    <section className="order-seller">
      {lines.map(({product,quantity})=><div key={product.id} style={{width:"100%"}}>
        <strong>{product.name}</strong> &middot; {product.weight} &times; {quantity} &middot; {money(product.price*quantity)}
      </div>)}
      <strong>Estimated total {money(subtotal)}</strong>
    </section>
    <p>Online payment is temporarily unavailable. No order has been placed. Confirm the price, stock and MSS pickup charges with the shop before ordering.</p>
    <div className="dialog-actions">
      <button className="button button-quiet" onClick={back}>{direct?"Back to product":"Edit cart"}</button>
      <a className="button button-primary" target="_blank" rel="noopener noreferrer" href={basketEnquiry(lines)}>Enquire on WhatsApp</a>
    </div>
  </main>;
  const gift=store.gifts.filter(g=>g.active && subtotal>=g.minimumSpend).sort((a,b)=>b.minimumSpend-a.minimumSpend)[0];
  function complete(result){
    if(!direct) {
      try {localStorage.removeItem(basketKey)} catch { /* Show the receipt even when storage is blocked. */ }
    }
    setOrder(result);
    history.replaceState(null,"","/checkout");
  }
  return <main className="member-main full-checkout">
    <p className="mini-kicker">UZHAVAN · MSS PARCEL SERVICE</p><h1>Checkout</h1>
    {!user && <p><a href={"/login?next="+encodeURIComponent(location.pathname+location.search)}>Log in</a> to save this order or continue as a guest.</p>}
    <ParcelCheckout {...store} profile={user} lines={lines} gift={gift} subtotal={subtotal} api={api} back={back} complete={complete} busy={busy} setBusy={setBusy}/>
  </main>;
}

export default function CustomerPages({path}) {
  const [user,setUser]=useState();
  const [error,setError]=useState("");
  useEffect(()=>{
    document.title=({"/checkout":"Checkout","/login":"Log in","/signup":"Sign up","/profile":"My orders"})[path]+" | Uzhavan";
    function load(){api("/api/account").then(u=>{
      if(!u && path==="/profile") return location.replace("/login");
      if(u && ["/login","/signup"].includes(path)) return location.replace("/profile");
      setUser(u);
    }).catch(e=>path==="/checkout" ? setUser(null) : setError(e.message))}
    load();
    function restore(e){if(e.persisted) location.reload()}
    window.addEventListener("pageshow",restore);
    return ()=>window.removeEventListener("pageshow",restore);
  },[path]);
  return <div className="members">
    <header><a href="/">Uzhavan<small>BY SARAVANA RICE</small></a><nav><a href="/shop">Shop rice</a>{user && <a href="/profile">My orders</a>}</nav></header>
    {error ? <p role="alert">{error}</p> : user===undefined ? <p>Loading…</p> : path==="/checkout"?<Checkout user={user}/>:path==="/profile"?<Profile user={user}/>:<Auth signup={path==="/signup"}/>}
    <footer dangerouslySetInnerHTML={{__html:care}}/>
  </div>;
}
