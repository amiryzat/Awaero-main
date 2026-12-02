import { tmpdir } from "node:os";
const TMP = tmpdir();
// Rebuild the bundle from the CURRENT useSystem.ts, then run WiFi only with random packet loss.
import { build } from "../../../web-dashboard/node_modules/esbuild/lib/main.js";
import { writeFileSync } from "node:fs";
const mocks = {
  "@react-native-async-storage/async-storage": `const m=globalThis.__mem; export default { getItem:async k=>m.has(k)?m.get(k):null, setItem:async(k,v)=>{m.set(k,v)} };`,
  react: `export const useSyncExternalStore=(sub,get)=>{ sub(()=>{}); return get(); };`,
  "react-native": `export const AppState={currentState:"active",addEventListener(){}};`,
  "expo-network": `export const NetworkStateType={WIFI:"WIFI",CELLULAR:"CELLULAR"}; export const getIpAddressAsync=async()=>"192.168.0.58"; export const getNetworkStateAsync=async()=>({isConnected:true,type:"WIFI"});`,
};
const r = await build({ entryPoints: [new URL("../../src/lib/useSystem.ts", import.meta.url).pathname], bundle: true, write: false, format: "esm", platform: "node",
  plugins: [{ name: "mock", setup(b) { b.onResolve({ filter: /.*/ }, (a) => mocks[a.path] ? { path: a.path, namespace: "mock" } : (a.path.startsWith("@/") ? { path: a.path, namespace: "stub" } : null)); b.onLoad({ filter: /.*/, namespace: "mock" }, (a) => ({ contents: mocks[a.path], loader: "js" })); b.onLoad({ filter: /.*/, namespace: "stub" }, () => ({ contents: "export {}", loader: "js" })); } }] });
writeFileSync(TMP + "/jit.bundle.mjs", r.outputFiles[0].text);
globalThis.__mem = new Map();
const WIFI = "192.168.0.57"; let loss = 0, hang = 0, alive = true; let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const body = (p) => p === "/health" ? { ok: true, source: "live", rows: 1, log_path: "x", lan_ip: WIFI, ips: [WIFI], local_name: "Amirv-Mac.local" }
  : p === "/state" ? { online: true, stale_seconds: 1, source: "live", current: { at: "t", mode: "PASSIVE", profile: "A", appliances: {} }, gate_active: false } : p.startsWith("/history") ? [] : {};
globalThis.fetch = (url, o) => new Promise((res, rej) => {
  const u = new URL(url); const host = u.hostname.toLowerCase(); const sig = o?.signal;
  const ok = alive && (host === WIFI || host === "amirv-mac.local");
  if (!ok) { const t = setTimeout(() => rej(new Error("Network request failed")), 4000); sig?.addEventListener("abort", () => { clearTimeout(t); rej(Object.assign(new Error("Aborted"), { name: "AbortError" })); }); return; }
  if (u.pathname !== "/health" && rnd() < loss) return rej(new Error("Network request failed")); // a dropped packet on a poll
  if (rnd() < hang) { const t = setTimeout(() => rej(new Error("Network request failed")), 4000); sig?.addEventListener("abort", () => { clearTimeout(t); rej(Object.assign(new Error("Aborted"), { name: "AbortError" })); }); return; } // a request that hangs until it times out
  setTimeout(() => res({ ok: true, json: async () => body(u.pathname) }), 20);
});
const S = await import(TMP + "/jit.bundle.mjs");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0; const check = (n, c, extra = "") => { console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "   " + extra)); if (!c) fails++; };
S.useSystem();
for (let i = 0; i < 80 && S.useSystem().status !== "ok"; i++) await wait(100);
check("connected over WiFi", S.useSystem().status === "ok");

loss = 0.2; // each /state or /history poll fails 20% of the time: about 36% of polls
let samples = 0, notOk = 0, longest = 0, run = 0;
const t0 = Date.now();
while (Date.now() - t0 < 20000) { const s = S.useSystem(); samples++; if (s.status !== "ok") { notOk++; run += 25; longest = Math.max(longest, run); } else run = 0; await wait(25); }
console.log(`  with packet loss: not-live ${(100 * notOk / samples).toFixed(1)}% of the time, longest gap ${longest} ms`);
check("a path that is up does not blink (never more than 1 second not live)", longest <= 1000, `longest gap ${longest} ms`);
check("live data is still present while packets drop", S.useSystem().state?.online === true);

loss = 0; hang = 0.15; // 15% of ALL requests (health probes too) hang until they time out, like the phone's real WiFi did
samples = 0; notOk = 0; longest = 0; run = 0; const t1 = Date.now();
while (Date.now() - t1 < 25000) { const s = S.useSystem(); samples++; if (s.status !== "ok") { notOk++; run += 25; longest = Math.max(longest, run); } else run = 0; await wait(25); }
console.log(`  with hanging requests: not-live ${(100 * notOk / samples).toFixed(1)}% of the time, longest gap ${longest} ms`);
check("hanging requests do not blank the screen for more than 1 second", longest <= 1000, `longest gap ${longest} ms`);

hang = 0; loss = 0; alive = false; const tDead = Date.now(); let leftOk = -1;
while (Date.now() - tDead < 10000) { if (S.useSystem().status !== "ok") { leftOk = Date.now() - tDead; break; } await wait(25); }
console.log("  real outage reported after", leftOk, "ms");
check("a real outage is still reported within 5 seconds", leftOk >= 0 && leftOk <= 5000, String(leftOk));
alive = true; const tBack = Date.now(); let back = -1;
while (Date.now() - tBack < 10000) { if (S.useSystem().status === "ok") { back = Date.now() - tBack; break; } await wait(25); }
check("recovers after the real outage", back >= 0, String(back)); console.log("  recovered after", back, "ms");
console.log(fails ? `${fails} FAILED` : "ALL PASSED"); process.exit(fails ? 1 : 0);
