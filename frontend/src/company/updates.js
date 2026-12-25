import { withStoreDefaults } from "../storePolicies";
import { instagram } from "./links";
import "./updates.css";

function element(tag, text, href) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (href) {
    node.href = href;
    if (/^https?:$/.test(node.protocol)) {
      node.target = "_blank";
      node.rel = "noopener noreferrer";
    }
  }
  return node;
}

const socialIcons = {
  Instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" stroke="none"/>',
  Facebook: '<path fill="currentColor" stroke="none" d="M14 22v-9h3l.5-3.5H14V7c0-1.1.4-1.7 1.9-1.7H18V2.2C17.3 2.1 16.3 2 15 2c-3.1 0-5 1.8-5 5v2.5H7V13h3v9Z"/>',
  YouTube: '<rect x="2" y="5" width="20" height="14" rx="4"/><path fill="currentColor" stroke="none" d="M10 8.5v7L16 12Z"/>'
};

function showContact(root, saved) {
  const contact = withStoreDefaults(saved);
  const phone = contact.phone;
  for (const line of root.querySelectorAll("[data-policy]")) {
    const text = contact[line.dataset.policy];
    if (text) line.textContent = text;
  }
  for (const slot of root.querySelectorAll("[data-seller]")) {
    const identity = element("div", "");
    identity.append(element("strong", contact.tradeName), element("span", "Proprietor: " + contact.legalName));
    const numbers = element("div", "");
    for (const entry of contact.registration.split("|")) {
      if (entry.trim()) numbers.append(element("span", entry.trim()));
    }
    slot.replaceChildren(identity, numbers);
  }
  const call = () => element("a", phone, "tel:" + phone.replace(/[^+0-9]/g, ""));
  for (const slot of root.querySelectorAll("[data-branch]")) {
    const branch = element("div", "");
    branch.append(element("strong", "Main Branch"), element("a", "Uzhavan Rice Mart HQ ↗", "https://share.google/pZi0mHlqqvdZlOoQQ"));
    branch.append(element("span", contact.tradeName));
    if (contact.address) branch.append(element("span", contact.address));
    branch.append(call(), element("a", "Chat on WhatsApp", "https://wa.me/919952499582"));
    if (contact.email) branch.append(element("a", contact.email, "mailto:" + contact.email));
    slot.replaceChildren(branch);
    if (phone) for (const label of ["B2B", "Drumstick supply", "Exports"]) {
      const group = element("div", "");
      group.append(element("strong", label), call());
      slot.append(group);
    }
  }
  if (phone) for (const line of root.querySelectorAll("[data-call]")) {
    line.hidden = false;
    line.replaceChildren("Call us on ", call());
  }
  const social = root.querySelector("[data-social]");
  social.querySelectorAll("a").forEach(link => link.remove());
  for (const [name, icon] of Object.entries(socialIcons)) {
    const href = contact[name.toLowerCase()] || (name === "Instagram" ? instagram : "");
    if (!/^https:\/\//i.test(href)) continue;
    const link = element("a", "", href);
    link.title = name;
    link.setAttribute("aria-label", name);
    link.innerHTML = `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="22" height="22">${icon}</svg>`;
    social.hidden = false;
    social.append(link);
  }
  if (contact.credit) root.querySelector("[data-credit]").textContent = " by " + contact.credit;
}

export async function renderUpdates(root) {
  const section = root.querySelector("[data-updates]");
  showContact(root, {});
  let posts = [];
  let unavailable = false;
  try {
    const response = await fetch("/api/site", {cache:"no-store"});
    if (!response.ok) throw Error();
    const site = await response.json();
    showContact(root, site.contact);
    posts = site.posts.sort((a,b) => b.date.localeCompare(a.date));
  } catch { unavailable = true; }
  if (!section) return;
  const kind = section.dataset.updates;
  const home = kind === "all";
  const heading = home ? "Events, news & articles" : kind === "event" ? "Events" : "News & articles";
  section.append(element("h" + (home ? "2" : "1"), heading));
  const list = element("div", "");
  list.className = "updates-list";
  const entries = posts.filter(post => home || post.type === kind || (kind === "news" && post.type === "article"));
  if (!entries.length) list.append(element("p", unavailable ? "Updates are temporarily unavailable." : "Check back for the latest from Uzhavan."));
  for (const post of entries.slice(0, home ? 3 : entries.length)) {
    const card = element("details", "");
    const title = element("summary", "");
    const date = new Date(post.date + "T00:00:00").toLocaleDateString("en-IN", {day:"numeric",month:"short",year:"numeric"});
    title.append(element("small", ({event:"Event", news:"News", article:"Article"}[post.type]) + " · " + date), element("strong", post.title));
    card.append(title, element("p", post.body));
    list.append(card);
  }
  section.append(list);
  if (home) section.append(element("a","All events →","/events/"),element("a","All news & articles →","/blog/"));
}
