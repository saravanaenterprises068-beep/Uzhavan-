// Run locally with the same Firestore configuration as the API. No credentials go into Vite.
import "./environment.js";
import {writeFile} from "node:fs/promises";
import {getFirestore} from "firebase-admin/firestore";
import {openFirestore} from "./firestore.js";

if (process.env.FIRESTORE_EMULATOR_HOST) throw Error("Cannot publish test data.");
const cloud = await openFirestore();
try {
  const result = await getFirestore().collection("shops/uzhavan/products")
    .select("name", "weight", "price", "description", "highlight", "category").get();
  const products = result.docs.map(doc => ({id:doc.id, ...doc.data()}));
  if (!products.length || products.some(p => !p.name || !p.weight || !(p.price > 0))) {
    throw Error("Check the public product list before exporting.");
  }
  const counters = await getFirestore().collection("shops/uzhavan/hubs").where("active","==",true)
    .select("name","address","city","state","pin","phone","lat","lng","freight","servicePins").get();
  const hubs = counters.docs.map(doc => ({id:doc.id, ...doc.data()}));
  const date = new Date().toLocaleDateString("en-IN", {timeZone:"Asia/Kolkata",year:"numeric",month:"long",day:"numeric"});
  await writeFile(new URL("../frontend/src/catalogue.json", import.meta.url), JSON.stringify({date,products,hubs}, null, 2)+"\n");
} finally {
  await cloud.close();
}
