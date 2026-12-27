let active;
export function loginPopup(opener = document.activeElement, signup = false) {
  if (active) return Promise.resolve(null);
  active = new Promise(resolve => showForm(opener, signup, resolve));
  return active;
}

function showForm(trigger, initialMode, resolve) {
  let verified = null;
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
    import("react"), import("react-dom/client"), import("./CustomerPages.jsx"),
    import("react-dom"), import("./customer.css"),
  ]);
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

      flushSync(() => authRoot.render(createElement(Auth, {
        key: `${signup ? "signup" : "login"}-${++formGeneration}`,
        signup,
        onVerified: user => {
          if (currentRender !== renderId || !dialog.open) return;
          verified = user;
          dialog.close();
        },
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
    authRoot?.unmount();
    dialog.remove();
    active = null;
    if (verified) window.dispatchEvent(new CustomEvent("uzhavan:signed-in", {detail:verified}));
    resolve(verified);
    if (returnFocus?.isConnected) returnFocus.focus({preventScroll:true});
  });
  open(initialMode, trigger);
}
