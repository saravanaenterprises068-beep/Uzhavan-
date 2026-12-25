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
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api("/api/admin/site").then(data=>setSite(editorSite(data))).catch(error => setMessage(error.message));
  }, [api]);
  if (!site) return <p className="admin-tab-content">{message || "Loading homepage…"}</p>;

  function edit(change) {
    setSite({ ...site, ...change });
    setMessage("");
  }
  function updatePost(index, patch) {
    edit({ posts: site.posts.map((entry, i) => i === index ? { ...entry, ...patch } : entry) });
  }
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    try {
      setSite(editorSite(await api("/api/admin/site", { method: "PUT", body: JSON.stringify(site) })));
      setMessage("Saved. Published entries are now visible on the website.");
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  return <form className="admin-tab-content site-editor" onSubmit={save}>
    <fieldset disabled={busy} style={{border:0, minWidth:0, padding:0}}>
      <div className="admin-section-heading"><h2>Events, news &amp; articles</h2><a href="/#updates" target="_blank" rel="noreferrer">View homepage ↗</a></div>
      <p>The three latest published entries appear on the homepage. Events have their own page. News and articles appear on the blog. Drafts stay private.</p>
      {site.posts.map((post, i) => <div className="admin-form" key={i}>
        <div className="field-grid">
          <label>Category<select style={{padding:12}} value={post.type} onChange={e=>updatePost(i,{type:e.target.value})}><option value="event">Event</option><option value="news">News</option><option value="article">Article</option></select></label>
          <label>Date<input required type="date" value={post.date} onChange={e=>updatePost(i,{date:e.target.value})}/></label>
          <label className="field-full">Title<input required maxLength={140} value={post.title} onChange={e=>updatePost(i,{title:e.target.value})}/></label>
          <label className="field-full">Details<textarea required rows="5" maxLength={6000} value={post.body} onChange={e=>updatePost(i,{body:e.target.value})}/></label>
          <label className="check-label"><input type="checkbox" checked={post.published} onChange={e=>updatePost(i,{published:e.target.checked})}/> Published</label>
          <button className="button button-quiet" type="button" onClick={()=>{if (!post.title || window.confirm("Remove this entry when you save?")) edit({posts:site.posts.filter((_,j)=>j!==i)});}}>Remove</button>
        </div>
      </div>)}
      <div className="post-add">
        {["event","news","article"].map(type=><button key={type} className="button button-outline" type="button"
          onClick={()=>edit({posts:[...site.posts,{type,date:new Date().toLocaleDateString("sv-SE"),title:"",body:"",published:false}]})}>
          + Add {type}
        </button>)}
      </div>
      <div className="admin-form"><h3>Main branch &amp; footer</h3>
        <p>Use the same identity and contact details as your merchant application. Clearing a seller field restores the original business details. Update the FSSAI number if it changes on renewal.</p>
        <p>Review before submission &middot; {[...fields.slice(0,6),...policies].filter(([key])=>!site.contact[key]?.trim()).map(([,label])=>label).join(", ") || "All fields filled. Verify the public pages before submitting."}</p>
        <div className="field-grid">{fields.map(([key,label,type])=><label key={key}>{label}<input type={type || "text"} maxLength={350} placeholder={type==="url"?"https://":""} value={site.contact[key] || ""} onChange={e=>edit({contact:{...site.contact,[key]:e.target.value}})}/></label>)}</div>
        <h3>Shipping, cancellations and refunds</h3>
        <p>Review these estimates and terms with the shop before launch. Clearing a policy restores its default wording. Saving publishes these details on the <a href="/shipping-and-delivery/" target="_blank" rel="noreferrer">shipping</a> and <a href="/cancellation-and-refund-policy/" target="_blank" rel="noreferrer">refund</a> pages.</p>
        {policies.map(([key,label])=><label key={key}>{label}<textarea rows={3} maxLength={350} value={site.contact[key] || ""} onChange={e=>edit({contact:{...site.contact,[key]:e.target.value}})}/></label>)}
      </div>
      <button className="button button-primary" style={{marginBlock:18}}>{busy?"Saving…":"Save homepage"}</button>
      <p role="status">{message}</p>
    </fieldset>
  </form>;
}
