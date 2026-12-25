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

function setupLoginDialog(root) {
  const dialog = document.createElement("dialog");
  dialog.className = "account-auth-dialog";
  const close = document.createElement("button");
  close.className = "account-auth-close";
  close.type = "button";
  close.setAttribute("aria-label", "Close account form");
  close.textContent = "×";
  const content = document.createElement("div");
  content.className = "members account-auth-members";
  dialog.append(close, content);
  document.body.append(dialog);

  let authRoot;
  let returnFocus;
  let renderId = 0;
  let formGeneration = 0;
  const loadForm = () => Promise.all([
    import("react"), import("react-dom/client"), import("../CustomerPages.jsx"),
    import("react-dom"), import("../customer.css"),
  ]);
  for (const link of root.querySelectorAll('.customer-links a[href^="/login"]')) {
    const warm = () => loadForm().catch(() => {});
    link.addEventListener("pointerenter", warm, {once:true});
    link.addEventListener("focus", warm, {once:true});
  }

  root.addEventListener("click", event => {
    const link = event.target.closest('.customer-links a[href^="/login"], .customer-links a[href^="/signup"]');
    if (!link) return;
    event.preventDefault();
    open(link.pathname === "/signup", link);
  });
  window.addEventListener("uzhavan:login-required", event => {
    open(false, event.detail?.opener || null);
  });

  async function open(signup, opener) {
    returnFocus = opener;
    const currentRender = ++renderId;
    dialog.setAttribute("aria-label", signup ? "Create an account" : "Log in");
    opener?.setAttribute("aria-busy", "true");
    try {
      const [{createElement}, {createRoot}, {Auth}, {flushSync}] = await loadForm();
      if (currentRender !== renderId) return;
      const oldTop = dialog.open ? dialog.getBoundingClientRect().top : null;
      authRoot ??= createRoot(content);
      const next = opener?.href ? new URL(opener.href).searchParams.get("next") : null;
      flushSync(() => authRoot.render(createElement(Auth, {
        key: `${signup ? "signup" : "login"}-${++formGeneration}`,
        signup,
        next,
        onModeChange: mode => open(mode, opener),
      })));
      if (!dialog.open) dialog.showModal();
      else if (oldTop !== null && matchMedia("(prefers-reduced-motion: no-preference)").matches) {
        const offset = oldTop - dialog.getBoundingClientRect().top;
        dialog.animate([{translate:"0 " + offset + "px"}, {translate:"0 0"}],
          {duration:340, easing:"cubic-bezier(.22,1,.36,1)"});
      }
      dialog.scrollTop = 0;
      if (matchMedia("(pointer:fine)").matches) content.querySelector('[name="email"]')?.focus({preventScroll:true});
    } catch {
      if (currentRender === renderId) {
        if (!dialog.open) dialog.showModal();
        authRoot?.unmount();
        authRoot = undefined;
        content.innerHTML = '<p role="alert">The account form could not be loaded. Please close this dialog and try again.</p>';
      }
    } finally {
      opener?.removeAttribute("aria-busy");
    }
  }

  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => {
    renderId++;
    if (returnFocus?.isConnected) returnFocus.focus({preventScroll:true});
  });
}

export function setupCustomers(root) {
  cards(root);
  setupLoginDialog(root);
  for(const form of root.querySelectorAll(".quote-form")) {
    form.addEventListener("submit",e=>{e.preventDefault();submit(form)});
  }
  async function session(){
    try {
      const response=await fetch("/api/account",{cache:"no-store"});
      if(!response.ok)return;
      const user=await response.json();
      for(const slot of root.querySelectorAll(".customer-links")) {
        if(!user){
          slot.innerHTML='<a href="/login">Log in</a>';
          continue;
        }
        slot.innerHTML='<a class="member-icon" href="/profile" aria-label="Profile and orders"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 6 0 0 1 16 0v2" stroke-linecap="round"/></svg></a>';
        slot.firstElementChild.title=user.name+" · My orders";
      }
    }catch { /* Keep the login links available when offline. */ }
  }
  session();
  window.addEventListener("pageshow",e=>{if(e.persisted) session()});
}
