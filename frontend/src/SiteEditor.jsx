import AdminDialog from "./AdminDialog";
import { withStoreDefaults } from "./storePolicies";
import { instagram } from "./company/links";
import { useEffect, useState } from "react";

const policies = [
  ["dispatch", "Dispatch time after payment"],
  ["delivery", "Transit or pickup time and service areas"],
  ["cancellation", "Cancellation window and conditions"],
  ["returns", "Return window, eligibility and costs"],
  ["refund", "Refund method, processing and credit timelines"]
];
const fields = [
  ["tradeName", "Registered trade name"], ["legalName", "Proprietor (legal name)"], ["registration", "GSTIN, FSSAI and Udyam (separate with |)"],
  ["address", "Main branch address"], ["phone", "Shared phone number", "tel"],
  ["email", "Email", "email"], ["credit", "Made with love by"],
  ["instagram", "Instagram", "url"], ["facebook", "Facebook", "url"], ["youtube", "YouTube", "url"],
];

function editorSite(data) {
  const contact = withStoreDefaults(data.contact);
  contact.instagram ||= instagram;
  return {...data, contact};
}

export default function SiteEditor({ api }) {
  const [site, setSite] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api("/api/admin/site").then(data=>setSite(editorSite(data))).catch(error => setMessage(error.message));
  }, [api]);
  if (!site) return <p className="admin-tab-content">{message || "Loading homepage…"}</p>;

  function open(value) {
    setError("");
    setMessage("");
    setDraft(value);
  }
  async function save(data) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      setSite(editorSite(await api("/api/admin/site", { method:"PUT", body:JSON.stringify(data) })));
      setDraft(null);
      setMessage("Changes saved.");
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  const post = draft?.post;
  const change = patch => setDraft({...draft, post:{...post,...patch}});
  function submit(event) {
    event.preventDefault();
    if (draft.contact) return save({...site, contact:draft.contact});
    const posts = site.posts.slice();
    posts[draft.index] = post;
    return save({...site, posts});
  }
  const adding = draft?.index === site.posts.length;
  return <div className="admin-tab-content site-editor">
    <div className="admin-section-heading"><h2>Events, news &amp; articles</h2><a href="/#updates" target="_blank" rel="noreferrer">View homepage ↗</a></div>
    <p>The three latest published entries appear on the homepage. Drafts stay private.</p>
    <div className="post-add">
      {["event","news","article"].map(type=><button key={type} className="button button-outline" disabled={busy}
        onClick={()=>open({index:site.posts.length,post:{type,date:new Date().toLocaleDateString("sv-SE"),title:"",body:"",published:false}})}>
        + Add {type}
      </button>)}
    </div>
    {message && <p role="status">{message}</p>}
    {!draft && error && <p role="alert">{error}</p>}
    {site.posts.map((entry,i)=><div key={i} className="entry-row">
      <span className="manage-main"><strong>{entry.title}</strong><small>{entry.type} · {entry.date} · {entry.published?"Published":"Draft"}</small></span>
      <button className="button button-quiet" disabled={busy} onClick={()=>open({index:i,post:entry})}>Edit</button>
      <button className="button button-quiet" disabled={busy} onClick={()=>{if(window.confirm("Remove this entry from the website?")) save({...site,posts:site.posts.filter((_,j)=>j!==i)});}}>Remove</button>
    </div>)}
    <div className="entry-row">
      <strong>Branch, footer &amp; store policies</strong>
      <button className="button button-outline" disabled={busy} onClick={()=>open({contact:site.contact})}>Edit details</button>
    </div>
    {draft && <AdminDialog title={post ? (adding?"Add ":"Edit ")+post.type : "Branch, footer & policies"}
      onClose={()=>open(null)} busy={busy} error={error} onSubmit={submit} submitLabel={adding?"Add "+post.type:"Save changes"}>
      {post ? <div className="field-grid">
        <label>Category<select value={post.type} onChange={e=>change({type:e.target.value})}>{["event","news","article"].map(type=><option key={type}>{type}</option>)}</select></label>
        <label>Date<input required type="date" value={post.date} onChange={e=>change({date:e.target.value})}/></label>
        <label className="field-full">Title<input required maxLength={140} value={post.title} onChange={e=>change({title:e.target.value})}/></label>
        <label className="field-full">Details<textarea required rows="5" maxLength={6000} value={post.body} onChange={e=>change({body:e.target.value})}/></label>
        <label className="check-label"><input type="checkbox" checked={post.published} onChange={e=>change({published:e.target.checked})}/> Published</label>
      </div> : <div className="contact-editor">
        <p>Use the same identity and contact details as your merchant application. Clearing a seller field restores the original business details. Update the FSSAI number if it changes on renewal.</p>
        <p>Review before submission &middot; {[...fields.slice(0,6),...policies].filter(([key])=>!draft.contact[key]?.trim()).map(([,label])=>label).join(", ") || "All fields filled. Verify the public pages before submitting."}</p>
        <div className="field-grid">{fields.map(([key,label,type])=><label key={key}>{label}<input type={type || "text"} maxLength={350} placeholder={type==="url"?"https://":""} value={draft.contact[key] || ""} onChange={e=>setDraft({contact:{...draft.contact,[key]:e.target.value}})}/></label>)}</div>
        <h3>Shipping, cancellations and refunds</h3>
        <p>Review these estimates and terms with the shop before launch. Clearing a policy restores its default wording. Saving publishes these details on the <a href="/shipping-and-delivery/" target="_blank" rel="noreferrer">shipping</a> and <a href="/cancellation-and-refund-policy/" target="_blank" rel="noreferrer">refund</a> pages.</p>
        {policies.map(([key,label])=><label key={key}>{label}<textarea rows={3} maxLength={350} value={draft.contact[key] || ""} onChange={e=>setDraft({contact:{...draft.contact,[key]:e.target.value}})}/></label>)}
      </div>}
    </AdminDialog>}
  </div>;
}
