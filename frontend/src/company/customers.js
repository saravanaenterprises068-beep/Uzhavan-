import {loginPopup} from "../loginPopup";
function cards(root) {
  const list = root.querySelector("#value-cards");
  if (!list) return;
  const [prev,next] = root.querySelectorAll(".value-arrows button");
  const status = root.querySelector(".value-arrows span");
  const total = list.children.length;
  const stride = () => list.children[1].offsetLeft-list.children[0].offsetLeft;
  function update() {
    const start = Math.round(list.scrollLeft/stride());
    const end = Math.min(total,start + Number(getComputedStyle(list).getPropertyValue("--count")));
    prev.disabled = start===0;
    next.disabled = end===total;
    const summary=(start+1)+(end>start+1?"–"+end:"")+" of "+total;
    if(status.textContent!==summary)status.textContent=summary;
  }
  for(const button of [prev,next]) button.onclick=()=>list.scrollBy({
    left:stride()*(button===prev?-1:1),behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"
  });
  list.addEventListener("scroll",update,{passive:true});
  new ResizeObserver(update).observe(list);
  update();
}

async function submit(form) {
  const fields=Object.fromEntries(new FormData(form));
  const {logo,consent}=fields;
  delete fields.logo;
  delete fields.consent;
  const kind=form.closest("[data-quote-modal]").dataset.quoteModal;
  const error=form.querySelector(".qf-error");
  const button=form.querySelector(".qf-submit");
  const success=form.querySelector(".qf-success");
  if(button.disabled)return;
  button.disabled=true;
  button.textContent="Sending…";
  error.hidden=true;
  try {
    const payload={kind,fields,consent:Boolean(consent)};
    if(logo) {
      if(logo.size>2097152) throw Error("Please choose a logo under 2 MB.");
      payload.logo=await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result);
        reader.onerror=()=>reject(Error("Unable to read the logo."));
        reader.readAsDataURL(logo);
      });
    }
    const response=await fetch("/api/enquiries",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
    const result=await response.json();
    if(!response.ok)throw Error(result.error || "Unable to save request.");
    form.querySelector(".qf-actions").style.display="none";
    success.textContent="Thanks, "+fields.name+". Your request has been saved. Reference "+result.id.slice(0,8).toUpperCase()+".";
    success.hidden=false;
    const link=document.createElement("a");
    link.className="wa-enquiry";
    link.href="https://wa.me/919952499582?text="+encodeURIComponent(["Uzhavan "+kind+" request "+result.id,...Object.entries(fields).filter(([,v])=>v).map(([k,v])=>k+" — "+v)].join("\n"));
    link.textContent="Continue on WhatsApp ↗";
    link.target="_blank";
    link.rel="noopener noreferrer";
    success.after(link);
    link.focus();
  } catch(e){
    error.hidden=false;
    error.textContent=e.message;
    button.disabled=false;
    button.textContent="Retry request";
  }
}

export function setupCustomers(root) {
  cards(root);
  root.addEventListener("click", event => {
    const link = event.target.closest('.customer-links a[href^="/login"], .customer-links a[href^="/signup"]');
    if (!link) return;
    event.preventDefault();
    loginPopup(link, link.pathname === "/signup");
  });

  for(const form of root.querySelectorAll(".quote-form")) {
    form.addEventListener("submit",e=>{e.preventDefault();submit(form)});
  }
}
