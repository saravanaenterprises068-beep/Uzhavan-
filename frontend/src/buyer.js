import {loginPopup} from "./loginPopup";

export function returnPath(next) {
  return /^(?:\/checkout(?:\?product=[\w%-]+)?|\/shop\?cart)$/.test(next) ? next : "/profile";
}

export async function currentBuyer() {
  try {
    const response = await fetch("/api/account", {cache:"no-store", credentials:"same-origin"});
    if (response.ok) {
      const user = await response.json();
      if (user?.id) return user;
    }
  } catch { /* Without a verified session only the catalogue is available. */ }
  return null;
}

export async function requireBuyer(opener = document.activeElement) {
  return await currentBuyer() || loginPopup(opener);
}
