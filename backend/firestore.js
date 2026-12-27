import {initializeApp, applicationDefault, cert, deleteApp} from "firebase-admin/app";
import {getFirestore} from "firebase-admin/firestore";
import {isDeepStrictEqual} from "node:util";
import {readFile} from "node:fs/promises";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {join} from "node:path";
import {fileURLToPath} from "node:url";

async function windowsCredential(projectId) {
  if (process.platform !== "win32") throw Error("Windows credential storage requires Windows.");
  const shell = join(process.env.SystemRoot, "System32/WindowsPowerShell/v1.0/powershell.exe");
  const command = `
    $ErrorActionPreference = 'Stop'
    Add-Type -AssemblyName System.Security
    $encrypted = [IO.File]::ReadAllBytes((Join-Path $PWD '.env.firebase.dpapi'))
    $bytes = [Security.Cryptography.ProtectedData]::Unprotect($encrypted,$null,'CurrentUser')
    [Console]::OpenStandardOutput().Write($bytes,0,$bytes.Length)
  `;
  // Keep decrypted bytes in a private pipe, never in a command argument or a temp file.
  const {stdout} = await promisify(execFile)(shell, ["-NoProfile","-NonInteractive","-Command",command], {
    cwd:fileURLToPath(new URL("./.secrets/",import.meta.url)), windowsHide:true, encoding:"buffer", timeout:15000
  }).catch(() => { throw Error("Could not open the protected Firebase credential for this Windows user."); });
  try {
    const account = JSON.parse(stdout.toString("utf8").replace(/^\uFEFF/,""));
    if (account.project_id !== projectId) throw Error("Wrong project");
    return cert(account);
  } catch {
    throw Error("Invalid protected Firebase credential for this project.");
  } finally {
    stdout.fill(0);
  }
}

const lists = ["products","gifts","hubs","users","orders","pending","enquiries"];
const recordId = item => item.id ?? item.gatewayId;
const clean = value => JSON.parse(JSON.stringify(value));

export async function openFirestore(emulatorShop = "uzhavan") {
  const emulator = process.env.FIRESTORE_EMULATOR_HOST;
  const projectId = emulator ? "demo-uzhavan" : process.env.FIREBASE_PROJECT_ID;
  if (!emulator && projectId !== "uzhavan-8b86a") throw Error("Check FIREBASE_PROJECT_ID.");
  const options = {projectId};
  if (!emulator) {
    if (process.platform === "win32" && process.env.FIREBASE_WINDOWS_DPAPI === "true") {
      options.credential = await windowsCredential(projectId);
    } else if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
      try {
        const account = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
        if (account.type !== "service_account" || account.project_id !== projectId || !account.client_email || !account.private_key) {
          throw Error("Invalid service account");
        }
        options.credential = cert(account);
      } catch {
        throw Error("Check FIREBASE_SERVICE_ACCOUNT_JSON. Use the complete service account JSON for FIREBASE_PROJECT_ID.");
      }
    } else {
      if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
        const credential = JSON.parse(await readFile(process.env.GOOGLE_APPLICATION_CREDENTIALS,"utf8"));
        if (credential.project_id !== projectId) throw Error("Service account project does not match FIREBASE_PROJECT_ID.");
      }
      options.credential = applicationDefault();
    }
  }
  const app = initializeApp(options);
  const db = getFirestore(app);
  const root = db.collection("shops").doc(emulator ? emulatorShop : "uzhavan");
  let version;
  let previous = new Map();

  // The API has one in-memory writer. Guard each atomic batch against stale servers.
  async function save(store) {
    const data = clean(store);
    const batch = db.batch();
    const records = new Map();
    const order = {};
    for (const name of lists) {
      order[name] = (data[name] || []).map(recordId);
      for (const row of data[name] || []) {
        const id = recordId(row);
        if (!id || id.includes("/") || records.has(name+"/"+id)) throw Error("Invalid record ID in "+name);
        records.set(name+"/"+id,row);
      }
      delete data[name];
    }
    for (const [id,session] of Object.entries(data.sessions || {})) records.set("sessions/"+id,session);
    delete data.sessions;
    for (const [path,value] of records) {
      if (!isDeepStrictEqual(value,previous.get(path))) batch.set(db.doc(root.path+"/"+path),value);
    }
    for (const path of previous.keys()) if (!records.has(path)) batch.delete(db.doc(root.path+"/"+path));
    const state = {order, data, schema:1};
    if (version) batch.update(root,state,{lastUpdateTime:version});
    else batch.create(root,state);
    const results = await batch.commit();
    version = results.at(-1).writeTime;
    previous = records;
  }

  async function load(seed) {
    const snapshot = await root.get();
    if (!snapshot.exists) {
      if ((await root.listCollections()).length) throw Error("Missing shop manifest. Check Firestore before reseeding.");
      const initial = await seed();
      await save(initial);
      return initial;
    }
    const {order,data,schema} = snapshot.data();
    if (schema !== 1) throw Error("Unknown Firestore schema.");
    version = snapshot.updateTime;
    await Promise.all([...lists,"sessions"].map(async name=>{
      const rows = await root.collection(name).get();
      const values = new Map(rows.docs.map(doc=>[doc.id,doc.data()]));
      for (const [id,value] of values) previous.set(name+"/"+id,value);
      if (name === "sessions") data.sessions = Object.fromEntries(values);
      else data[name] = order[name].map(id=>{
        if (!values.has(id)) throw Error("Missing Firestore record in "+name);
        return values.get(id);
      });
    }));
    if (!(await root.get()).updateTime.isEqual(version)) throw Error("Store changed during startup. Restart the API.");
    return data;
  }

  // Split the existing 2 MiB logo allowance into documents below Firestore's limit.
  async function writeLogo(id,bytes) {
    const batch = db.batch();
    const size = 700000;
    for (let i=0;i<bytes.length;i+=size)
      batch.set(root.collection("logos").doc(id).collection("parts").doc(String(i/size)),{bytes:bytes.subarray(i,i+size)});
    await batch.commit();
  }
  async function readLogo(id) {
    const parts = await root.collection("logos").doc(id).collection("parts").get();
    if (parts.empty) throw Error("Missing logo.");
    return Buffer.concat(parts.docs.map(doc=>doc.get("bytes")));
  }
  const siteRef = root.collection("settings").doc("site");
  const writeSite = site => siteRef.set(site);
  const readSite = async () => (await siteRef.get()).data() ?? {contact:{},posts:[]};
  return {load,save,readSite,writeSite,readLogo,writeLogo,close:()=>deleteApp(app)};
}
