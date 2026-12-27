import {useEffect, useRef, useState, useId} from "react";
import "./memberActions.css";

const icons = {
  user:"M20 21v-1a8 7 0 0 0-16 0v1 M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z",
  cart:"M2 3h3l3 13h11l3-10H6 M10 20a1 1 0 1 1-2 0 1 1 0 0 1 2 0 M20 20a1 1 0 1 1-2 0 1 1 0 0 1 2 0",
  box:"M12 2 2 7v10l10 5 10-5V7L12 2Z M2 7l10 5 10-5 M12 12v10 M7 4.5l10 5",
  exit:"M10 3H4v18h6 M10 12h12m-5-5 5 5-5 5",
};
export function MemberIcon({name}) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={icons[name]}/></svg>;
}

export default function MemberActions({user,count,onCart}) {
  const [open,setOpen]=useState(false);
  const [failed,setFailed]=useState(false);
  const trigger=useRef(null);
  const group=useRef(null);
  const id=useId();
  useEffect(()=>{
    if (!open) return;
    function outside(e){if (!group.current?.contains(e.target)) setOpen(false)}
    function escape(e){if(e.key==="Escape"){setOpen(false);trigger.current?.focus()}}
    document.addEventListener("pointerdown",outside);
    document.addEventListener("focusin",outside);
    document.addEventListener("keydown",escape);
    return ()=>{
      document.removeEventListener("pointerdown",outside);
      document.removeEventListener("focusin",outside);
      document.removeEventListener("keydown",escape);
    };
  },[open]);
  async function logout(){
    try {
      const response=await fetch("/api/account/logout",{method:"POST"});
      if (!response.ok) throw Error();
      try {
        localStorage.removeItem("uzhavan-basket:"+user.id);
        localStorage.setItem("uzhavan-session-change",String(Date.now()));
      } catch {}
      location.replace("/");
    } catch { setFailed(true); }
  }
  return <div className="member-actions">
    <button className="cart-symbol" type="button" aria-label={"Cart ("+count+")"} onClick={e=>{setOpen(false);onCart(e)}}>
      <MemberIcon name="cart"/>{count>0 && <span aria-hidden="true">{count>99?"99+":count}</span>}
    </button>
    <div ref={group}>
      <button ref={trigger} type="button" className="account-symbol" aria-label="Account menu" aria-controls={id} aria-expanded={open} onClick={()=>setOpen(!open)}><MemberIcon name="user"/></button>
      {open && <div id={id} className="account-options">
        <div><strong>{user.name}</strong><span>{user.email}</span></div>
        <a href="/profile" onClick={()=>setOpen(false)}><MemberIcon name="user"/>Profile</a>
        <a href="/profile#orders" onClick={()=>setOpen(false)}><MemberIcon name="box"/>My Orders</a>
        <button type="button" onClick={logout}><MemberIcon name="exit"/>Log out</button>
        {failed && <span role="alert">Could not log out. Try again.</span>}
      </div>}
    </div>
  </div>;
}
