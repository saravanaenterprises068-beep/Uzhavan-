import {useState,useEffect} from "react";
export default function EnquiryAdmin({api}) {
  const [list,setList]=useState([]);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  useEffect(()=>{api("/api/admin/enquiries").then(setList).catch(e=>setError(e.message))},[api]);
  async function save(event,id) {
    event.preventDefault();
    const form=event.currentTarget;
    const body=Object.fromEntries(new FormData(form));
    setBusy(true);setError("");
    try{
      const result=await api("/api/admin/enquiries/"+id,{method:"PUT",body:JSON.stringify(body)});
      setList(items=>items.map(i=>i.id===id?result:i));
      if(form.elements.reply)form.elements.reply.value="";
    }catch(e){setError(e.message)}finally{setBusy(false)}
  }
  return <div className="admin-tab-content"><h2>Enquiries and customer support</h2>
    {error && <p role="alert">{error}</p>}
    {!list.length && <p>No requests yet.</p>}
    {list.map(q=><article className="request-row" key={q.id}>
      <div><small>{new Date(q.createdAt).toLocaleString("en-IN")} · {q.id}</small>
        <h3>{{contact:"Customer support",products:"Product quote",export:"Export quote",label:"Private label"}[q.kind]}</h3>
        {Object.entries(q.fields).map(([key,value])=><p key={key}><b>{key}</b> · {value}</p>)}
        {q.logo && <a target="_blank" rel="noreferrer" href={"/api/admin/enquiries/"+q.id+"/logo"}>View brand logo ↗</a>}
        {q.kind==="contact" ? <a href={"mailto:"+encodeURIComponent(q.fields.email).replace("%40","@")}>Reply by email</a> : <p>WhatsApp · Staff {q.staff||"pending"} · Customer {q.customer||"pending"}</p>}
        {q.reply && <p>Last reply · {q.reply} ({q.replyStatus})</p>}
      </div>
      <form onSubmit={e=>save(e,q.id)}>
        <label>Status<select name="status" defaultValue={q.status}>{["New","In progress","Closed"].map(s=><option key={s}>{s}</option>)}</select></label>
        {q.consent?<label>WhatsApp reply (optional)<textarea name="reply" rows={3} maxLength={600}/></label>:q.to && <a href={"tel:+"+q.to}>Call customer</a>}
        <button disabled={busy} className="button button-primary">Save &amp; send any reply</button>
      </form>
    </article>)}
  </div>;
}
