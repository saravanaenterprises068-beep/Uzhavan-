import {test} from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {openFirestore} from "./firestore.js";

const host = process.env.FIRESTORE_EMULATOR_HOST;
test("Firestore persists shop records, content and logos across restarts", {skip: !host}, async t => {
  assert.match(host,/^(127\.0\.0\.1|localhost):\d+$/);
  process.env.FIRESTORE_IMPORT_LOCAL = "false";
  const id = randomUUID();
  let cloud = await openFirestore(id);
  t.after(()=>cloud.close());
  const store = await cloud.load(()=>({
    products:[{id:"rice",stock:10}],orders:[],gifts:[],hubs:[],pending:[],users:[],enquiries:[],sessions:{}
  }));
  store.products[0].stock--;
  store.products[0].imageUrl="data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA";
  store.orders.unshift({id:"test-order",total:100});
  store.sessions.test = {userId:"test-user"};
  await cloud.save(store);
  await cloud.writeSite({contact:{},posts:[{title:"News"}]});
  const logo = Buffer.alloc(2097152,1);
  await cloud.writeLogo("test",logo);
  await cloud.close();
  cloud = await openFirestore(id);
  assert.deepEqual(await cloud.load(()=>assert.fail("Unexpected reseed")),store);
  assert.equal((await cloud.readSite()).posts[0].title,"News");
  assert.deepEqual(await cloud.readLogo("test"),logo);
  const url = "http://"+host+"/v1/projects/demo-uzhavan/databases/(default)/documents/shops/"+id;
  assert.equal((await fetch(url)).status,403);
  assert.equal((await fetch(url+"/orders/test-order")).status,403);
  assert.equal((await fetch(url+"/orders/unauthorized",{method:"PATCH",headers:{"Content-Type":"application/json"},body:'{"fields":{}}'})).status,403);
});
