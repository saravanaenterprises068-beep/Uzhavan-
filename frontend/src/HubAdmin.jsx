import HubMap from "./HubMap";
import AdminDialog from "./AdminDialog";
import { useEffect, useState } from "react";

export function Hubs({api, perform, busy, saveError, clearError}) {
  const [hubs, setHubs] = useState([]);
  const [editor, setEditor] = useState(null);
  const edit = editor?.hub;
  function open(value) { clearError(); setEditor(value); }
  const [error, setError] = useState("");
  const load = async () => setHubs(await api("/api/admin/hubs"));
  useEffect(()=>{load().catch(e=>setError(e.message))},[]);
  async function save(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const body = {...Object.fromEntries(data),active:data.has("active")};
    const ok = await perform(async()=>{
      await api("/api/admin/hubs"+(edit?"/"+edit.id:""),{method:edit?"PUT":"POST",body:JSON.stringify(body)});
      await load();
    },"Pickup hub saved.");
    if (ok) setEditor(null);
  }
  function remove(h) {
    if (!confirm("Remove "+h.name+" from checkout? Existing orders will keep the counter details.")) return;
    perform(async()=>{
      await api("/api/admin/hubs/"+h.id,{method:"DELETE"});
      await load();
    },"Pickup hub removed.");
  }
  const field = (key,label,props={}) => <label>{label}<input required name={key} defaultValue={edit?.[key]??""} {...props}/></label>;
  return <div className="admin-tab-content parcel">
    <div className="admin-section-heading"><h2>MSS pickup hubs</h2>
      <button className="button button-primary" disabled={busy} onClick={()=>open({hub:null})}>+ Add hub</button>
    </div>
    <p>GPS uses the counter coordinates. Add nearby PIN codes to suggest this counter to more customers.</p>
    {error && <p role="alert">{error}</p>}
    {editor && <AdminDialog title={edit?"Edit pickup hub":"Add pickup hub"} onSubmit={save} busy={busy}
      submitLabel={edit?"Save changes":"Add hub"} error={saveError} onClose={()=>open(null)}>
      <div className="parcel-fields">
        {field("name","Counter name")}{field("phone","Counter mobile",{type:"tel",pattern:"[6-9][0-9]{9}"})}
        {field("address","Street & landmark")}{field("city","City / area")}
        {field("state","State",{defaultValue:edit?.state??"Tamil Nadu"})}{field("pin","PIN code",{pattern:"[1-9][0-9]{5}"})}
        {field("lat","Latitude",{type:"number",step:"any",min:6,max:38})}{field("lng","Longitude",{type:"number",step:"any",min:68,max:98})}
        {field("servicePins","Nearby PIN codes (comma separated)",{required:false})}
        {field("freight","Freight per bag (₹)",{type:"number",min:0,max:10000,defaultValue:edit?.freight??109})}
      </div>
      <label>Google Maps link (optional)
        <input name="mapsUrl" type="url" maxLength={2048} placeholder="https://maps.app.goo.gl/…" defaultValue={edit?.mapsUrl || ""}/>
        <small>Leave blank to use the latitude and longitude above.</small>
      </label>
      <label className="wa-opt"><input type="checkbox" name="active" defaultChecked={edit?.active??true}/>Available at checkout</label>
    </AdminDialog>}
    {hubs.map(h=><div className="hub-admin" key={h.id}><span><strong>{h.name} · {h.city} {h.pin}</strong>{!h.active && " · Inactive"}<small>{h.address} · {h.phone} · ₹{h.freight}/bag</small><HubMap hub={h}/></span>
      <button className="button button-quiet" disabled={busy} onClick={()=>open({hub:h})}>Edit</button>
      <button className="button button-quiet" disabled={busy} onClick={()=>remove(h)}>Remove</button>
    </div>)}
  </div>;
}

export function Dispatch({order, api, perform, setOrders, busy}) {
  function save(event) {
    event.preventDefault();
    const gc = new FormData(event.currentTarget).get("gc");
    perform(async()=>{
      const updated = await api("/api/admin/orders/"+order.id+"/tracking",{method:"PUT",body:JSON.stringify({gc})});
      setOrders(list=>list.map(o=>o.id===order.id?updated:o));
    },"MSS tracking number saved.");
  }
  return <form className="dispatch" onSubmit={save}>
    <span>{order.customer.address} · {order.customer.alternate} {order.customer.email}<br/>
      Freight ₹{order.freight} at pickup · WhatsApp {order.whatsappStatus} · {order.paymentId || "Demo"}
      <br/>Supply · {order.days || "—"} days · Tracking message · {order.trackingStatus || "Awaiting GC"}
      {order.remindAt && <> · Reminder {new Date(order.remindAt).toLocaleDateString("en-IN")} ({order.reminderStatus || "scheduled"})</>}
      {order.stockReview && <strong> · Stock needs review</strong>}</span>
    <input name="gc" aria-label="MSS GC or LR number" placeholder="MSS GC / LR number" required defaultValue={order.gc} maxLength={40}/>
    <button className="button button-outline" disabled={busy}>Save tracking</button>
  </form>;
}
