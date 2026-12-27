/** Initial Chennai pickup options from https://www.metturtransports.com/locations.php
 * Coordinates are the centres of the published India Post DIGIPIN cells. */
export const initialHubs = [
  ["Adyar", "216, 2nd Avenue, Indira Nagar, near water tank", "600020", "6380754827", 12.994467, 80.250803],
  ["Ambattur", "18/3, Menambedu Road, Industrial Estate, near bus stand", "600058", "6381293978", 13.102579, 80.170706],
  ["Avadi", "1120, TNEB 60th Feet Road, opposite Bank of India", "600054", "7806802137", 13.10639, 80.100119],
  ["Guindy", "C15, Industrial Estate", "600032", "9345913503", 13.010294, 80.207544],
  ["T. Nagar", "61/24, Burkit Road", "600017", "9488575099", 13.034533, 80.233431],
  ["Tambaram", "446/6, GST Road, opposite LKS Jewellery", "600045", "9345960325", 12.931982, 80.12343],
  ["Velachery", "37C, 14th Street, Vikas Plaza, Spic Nagar, Sarathy Nagar", "600042", "9361850042", 12.974382, 80.220488],
].map(([name,address,pin,phone,lat,lng]) => ({
  id: "mss-" + pin, name, address, pin, phone, lat, lng, city: "Chennai", state: "Tamil Nadu",
  active: true, freight: 109, servicePins: ""
}));

function check(ok, message) {
  if (!ok) throw Object.assign(new Error(message), { status: 400, parcelError: true });
}
function text(value, field, max = 90) {
  check(typeof value === "string" && value.trim() && value.trim().length <= max, "Check " + field + ".");
  return value.trim();
}
function number(value, low, high, field) {
  const n = Number(value);
  check(["number","string"].includes(typeof value) && String(value).trim() && Number.isFinite(n) && n >= low && n <= high, "Check " + field + ".");
  return n;
}
export function editHub(store, method, id, input, newId) {
  const hubs = store.hubs;
  const index = hubs.findIndex(h => h.id === id);
  if (method !== "POST") check(index >= 0, "This hub no longer exists.");
  if (method === "DELETE") return hubs.splice(index, 1)[0];
  const pins = String(input.servicePins || "").split(/[,\s]+/).filter(Boolean);
  check([input.pin, ...pins].every(pin => /^[1-9]\d{5}$/.test(pin)), "Enter six-digit PIN codes.");
  check(/^[6-9]\d{9}$/.test(input.phone), "Enter a valid hub mobile number.");
  const hub = {
    id: method === "POST" ? newId : id, name: text(input.name, "hub name"),
    address: text(input.address, "hub address", 220), city: text(input.city, "city"),
    state: text(input.state, "state"), pin: String(input.pin), phone: String(input.phone),
    servicePins: [...new Set(pins)].join(", "), active: input.active === true,
    lat: number(input.lat, 6, 38, "latitude"), lng: number(input.lng, 68, 98, "longitude"),
    freight: number(input.freight, 0, 10000, "freight per bag")
  };
  if (input.mapsUrl?.trim?.()) {
    const link = text(input.mapsUrl, "Google Maps link", 2048);
    let url;
    try { url = new URL(link); } catch { check(false, "Enter a valid Google Maps link."); }
    const {hostname, pathname} = url;
    const googleMaps = (["google.com","www.google.com","google.co.in","www.google.co.in","goo.gl"].includes(hostname) &&
      (pathname === "/maps" || pathname.startsWith("/maps/"))) ||
      ["maps.app.goo.gl","maps.google.com","maps.google.co.in","share.google"].includes(hostname);
    check(googleMaps && url.protocol === "https:" && !url.username && !url.password && !url.port,
      "Use an HTTPS Google Maps link or leave it blank to use the coordinates.");
    hub.mapsUrl = link;
  }
  check(Number.isInteger(hub.freight), "Enter freight in whole rupees.");
  if (method === "POST") hubs.push(hub);
  else hubs[index] = hub;
  return hub;
}

export function parcelDetails(store, body) {
  const hub = store.hubs.find(h => h.active && h.id === body?.hubId);
  check(hub, "Select an available MSS counter.");
  check(body.freight === hub.freight, "Freight changed. Reopen checkout to review the new rate.");
  const c = body.customer || {};
  check(typeof c.phone === "string" && /^[6-9]\d{9}$/.test(c.phone) && (!c.alternate || /^[6-9]\d{9}$/.test(c.alternate)), "Enter a valid ten-digit mobile number.");
  const email = String(c.email || "").trim();
  check(!email || (email.length <= 160 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)), "Check your email address.");
  return {hub: {...hub}, customer: {
    name: text(c.name, "receiver name", 100), phone: String(c.phone), alternate: String(c.alternate || ""),
    email, whatsapp: c.whatsapp === true, address: [hub.name, hub.address, hub.city, hub.state, hub.pin].join(", ")
  }};
}
export function assignTracking(store, id, input) {
  const order = store.orders.find(o => o.id === id && o.hub);
  check(order, "Order not found.");
  const gc = String(input.gc || "").trim().toUpperCase();
  check(/^[A-Z0-9/-]{3,40}$/.test(gc), "Check the MSS consignment number.");
  order.gc = gc;
  return order;
}
