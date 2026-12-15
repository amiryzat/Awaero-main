import { tmpdir } from "node:os";
const TMP = tmpdir();
import { build } from "../../../web-dashboard/node_modules/esbuild/lib/main.js";
import { writeFileSync } from "node:fs";
// Bundle the phone's real offline.ts with its three dependencies replaced by in-memory fakes.
const mem = new Map();
const mocks = {
  "@react-native-async-storage/async-storage": `const m=globalThis.__mem; export default { getItem:async k=>m.has(k)?m.get(k):null, setItem:async(k,v)=>{m.set(k,v)}, removeItem:async k=>{m.delete(k)} };`,
  "@/lib/useSystem": `export const authHeaders=()=>({}); export const baseUrl=h=>"http://"+h+":8000"; export const useSystem=()=>({status:"ok",host:"mac"}); export const getJson=async(p,h)=>{ if(!globalThis.__up) throw new Error("Network request failed"); return globalThis.__serve(p) };`,
  react: `export const useEffect=()=>{};`,
};
const r = await build({
  entryPoints: [new URL("../../src/lib/offline.ts", import.meta.url).pathname], bundle: true, write: false, format: "esm", platform: "node",
  plugins: [{ name: "mock", setup(b) { b.onResolve({ filter: /.*/ }, (a) => mocks[a.path] ? { path: a.path, namespace: "mock" } : null); b.onLoad({ filter: /.*/, namespace: "mock" }, (a) => ({ contents: mocks[a.path], loader: "js" })); } }],
});
writeFileSync(TMP + "/offline.bundle.mjs", r.outputFiles[0].text);
globalThis.__mem = mem; globalThis.__up = true;
const files = { "trials.csv": { name: "trials.csv", bytes: 20, modified: "m1" }, "big.csv": { name: "big.csv", bytes: 900_000, modified: "m1" }, "archive/run1.csv": { name: "archive/run1.csv", bytes: 12, modified: "m1" } };
const bodies = { "/logs/trials.csv": "a,b\n1,2\n3,4\n5,6", "/logs/archive/run1.csv": "x\n1", "/logs/big.csv": "BIG" };
const fetched = [];
globalThis.__serve = (p) => p === "/logs" ? Object.values(files) : p === "/trials" ? { n: 78 } : null;
globalThis.fetch = async (url) => { const p = new URL(url).pathname; fetched.push(decodeURI(p)); return { ok: true, text: async () => bodies[decodeURI(p)] }; };
const O = await import(TMP + "/offline.bundle.mjs");
let fails = 0; const check = (n, c) => { console.log((c ? "PASS " : "FAIL ") + n); if (!c) fails++; };

// 1. connected: live answer, and a copy is saved
let a = await O.loadJson("/trials", "mac", true);
check("connected returns live data, not stale", a && a.data.n === 78 && a.stale === false);
// 2. server gone: the saved copy comes back, flagged stale, with the time it was saved
globalThis.__up = false;
let b = await O.loadJson("/trials", "mac", false);
check("offline returns the saved copy flagged stale", b && b.data.n === 78 && b.stale === true && b.at > 0);
// 3. says connected but the request fails: still falls back to the saved copy
let c = await O.loadJson("/trials", "mac", true);
check("connected-but-failing falls back to the saved copy", c && c.stale === true && c.data.n === 78);
// 4. nothing saved for a path: null, never invented
check("no saved copy returns null", (await O.loadJson("/never-saved", "mac", false)) === null);
// 5. sync rules
globalThis.__up = true;
let n1 = await O.syncLogs("mac");
const idx = await O.savedLogs();
check("sync saves small files, skips the 900 KB one", n1 === 2 && idx["trials.csv"] && idx["archive/run1.csv"] && !idx["big.csv"]);
check("file names with a folder are requested with a real slash", fetched.includes("/logs/archive/run1.csv"));
check("saved text is exactly what the server sent", (await O.readLog("trials.csv")) === bodies["/logs/trials.csv"]);
fetched.length = 0;
let n2 = await O.syncLogs("mac");
check("second sync downloads nothing when unchanged", n2 === 0 && fetched.length === 0);
files["trials.csv"] = { name: "trials.csv", bytes: 24, modified: "m2" }; bodies["/logs/trials.csv"] += "\n7,8";
let n3 = await O.syncLogs("mac");
check("a changed file is downloaded again, others are not", n3 === 1 && (await O.readLog("trials.csv")).endsWith("7,8") && fetched.length === 1);
let n4 = await O.syncLogs("mac", "big.csv");
check("a large file is saved when asked for by name", n4 === 1 && (await O.readLog("big.csv")) === "BIG");
// 6. server down during sync: error surfaces, saved files untouched
globalThis.__up = false;
let threw = false; try { await O.syncLogs("mac"); } catch { threw = true; }
check("sync throws when the Mac is gone, saved logs stay readable", threw && (await O.readLog("trials.csv")).endsWith("7,8"));
console.log(fails ? `${fails} FAILED` : "ALL PASSED");
process.exit(fails ? 1 : 0);
