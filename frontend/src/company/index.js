import { setupCustomers } from "./customers";
import { renderUpdates } from "./updates.js";
import { mountShopping } from "../RiceShop.jsx";
import care from "../customer-care.html?raw";
import shell from "./shell.html?raw";
import titles from "./titles.json";
import { mountTheme } from "./theme.js";
import "./theme.css";
import "./preview.css";

const pages = import.meta.glob("./pages/*.html", { query: "?raw", import: "default" });
const aliases = new Map([["/pricing", "/products"], ["/about", "/about-us"], ["/export", "/exports"], ["/contact", "/contact-us"]]);

function animateNavigation(root) {
  const menu = [...root.querySelectorAll("#primary-menu a")];
  const active = menu.findIndex(link => link.hasAttribute("aria-current"));
  const motion = matchMedia("(prefers-reduced-motion: no-preference)");
  const key = "uzhavan-navigation";
  let previous;
  try {
    previous = JSON.parse(sessionStorage.getItem(key));
    sessionStorage.removeItem(key);
  } catch { return; }
  for (const link of root.querySelectorAll("#primary-menu a, #mobile-menu a")) {
    link.addEventListener("click", event => {
      if (!motion.matches || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      sessionStorage.setItem(key, JSON.stringify({ from: active, to: link.pathname }));
    });
  }
  if (!motion.matches || active < 0 || previous?.to !== location.pathname || previous.from === active) return;
  const direction = active > previous.from ? 1 : -1;
  (root.querySelector(".front-page .hero-section") || root.querySelector("#content")).animate([
    { opacity: 0.35, transform: `translateX(${direction * 28}px)` },
    { opacity: 1, transform: "translateX(0)" }
  ], {duration: 420, easing: "cubic-bezier(.22,1,.36,1)"});
  const current = menu[active];
  const start = menu[previous.from]?.getBoundingClientRect();
  const end = current.getBoundingClientRect();
  if (start?.width && end.width) {
    current.querySelector(".nav-marker").animate([
      { transform: `translateX(${start.x + start.width / 2 - end.x - end.width / 2}px)` },
      { transform: "translateX(0)" }
    ], {duration: 480, easing: "cubic-bezier(.22,1,.36,1)"});
  }
}

export async function renderCompany(root, path) {
  if (path === "/the-forest-of-flavours-that-brings-people-together") return location.replace("/blog/");
  const route = aliases.get(path) || path;
  const slug = route === "/" ? "home" : route.slice(1);
  const load = pages[`./pages/${slug}.html`];
  document.title = load ? titles[slug] : "Page not found";
  // Only bundled, static templates are inserted. The URL selects a module.
  const styles = {
    "about-us": () => import("./about.css"),
    "contact-us": () => import("./contact.css"),
    "products": () => import("./products.css"),
    "exports": () => import("./export.css"),
    "events": () => import("./events.css"),
    "cooking-method": () => import("./cooking-method.css"),
    "the-forest-of-flavours-that-brings-people-together": () => import("./blog-single.css"),
  };
  const [content] = load ? await Promise.all([load(), styles[slug]?.()]) : [ '<main id="primary" class="missing"><h1>Page not found</h1><a href="/">Return home</a></main>'];
  root.innerHTML = shell;
  root.querySelector(".footer-bottom").insertAdjacentHTML("beforebegin", care);
  root.querySelector("#content").innerHTML = content;
  if (slug === "about-us") {
    const gallery = root.querySelector(".branch-openings");
    const photos = import.meta.glob("./inaugurations/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG,WEBP}", { query: "?url", import: "default" });
    const files = Object.keys(photos).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
    for (const [index, file] of files.entries()) {
      const link = document.createElement("a");
      const image = new Image();
      image.alt = "Uzhavan branch inauguration, photo " + (index + 1);
      image.loading = "lazy";
      link.href = image.src = await photos[file]();
      link.target = "_blank";
      link.rel = "noopener";
      link.append(image);
      gallery.querySelector(".opening-photos").append(link);
    }
    gallery.hidden = !files.length;
  }
  for (const link of root.querySelectorAll("#primary-menu a, #mobileNavOverlay a")) {
    if ((link.pathname.replace(/\/+$/, "") || "/") === route) {
      link.parentElement.classList.add("current-menu-item");
      link.setAttribute("aria-current", "page");
      if (link.closest("#primary-menu")) {
        const marker = document.createElement("span");
        marker.className = "nav-marker";
        link.append(marker);
      }
    }
  }
  setupCustomers(root);
  animateNavigation(root);
  for (const link of root.querySelectorAll(".site-footer a[href]")) {
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  }
  root.querySelector(".cf-form")?.addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector("button");
    if (button.disabled) return;
    const status = form.querySelector("[role=status]");
    button.disabled = true;
    status.textContent = "Sending your message...";
    try {
      const fields = Object.fromEntries(new FormData(form));
      const response = await fetch("/api/enquiries", {
        method: "POST", headers: {"Content-Type":"application/json"},
        body: JSON.stringify({kind:"contact", fields})
      });
      if (!response.headers.get("content-type")?.includes("application/json")) {
        status.textContent = "Online enquiries are unavailable. Please use the email or WhatsApp link above.";
        return;
      }
      const result = await response.json();
      if (!response.ok || !result.id) throw new Error(result.error || "Please try again.");
      form.reset();
      status.textContent = "Message received. Your reference is " + result.id;
    } catch (error) {
      status.textContent = "Message could not be confirmed. Please call us or try again. " + error.message;
    } finally {
      button.disabled = false;
    }
  });
  renderUpdates(root);
  mountShopping(root);
  mountTheme();
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
