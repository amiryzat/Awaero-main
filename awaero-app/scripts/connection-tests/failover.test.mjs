import { tmpdir } from "node:os";
const TMP = tmpdir();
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
writeFileSync(TMP + "/fo.bundle.mjs", r.outputFiles[0].text);

globalThis.__mem = new Map(); // first run ever: the app has not learned anything yet
globalThis.__mem.set("mac_host", "10.194.83.210"); // the dead address typed during the hotspot trouble: it must not slow anything down
const CABLE = "169.254.216.229", WIFI = "192.168.0.57";
const up = { [CABLE]: true, [WIFI]: true }; // which of the Mac's two addresses currently answer
const body = (p) => p === "/health" ? { ok: true, source: "live", rows: 1, log_path: "x", lan_ip: WIFI, ips: [WIFI, CABLE], local_name: "Amirv-Mac.local" }
  : p === "/state" ? { online: true, stale_seconds: 1, source: "live", current: { at: "t", mode: "PASSIVE", profile: "A", appliances: {} }, gate_active: false } : p.startsWith("/history") ? [] : {};
globalThis.fetch = (url, o) => new Promise((res, rej) => {
  const u = new URL(url), host = u.hostname, sig = o?.signal;
  const dead = host.toLowerCase() === "amirv-mac.local" ? !(up[CABLE] || up[WIFI]) : !(host in up && up[host]);
  if (dead) {
    // a pulled USB cable does NOT fail at once on iOS: the request just hangs until it times out (measured on the real phone)
    // everything else that is dead (WiFi down, stale typed address) is silent and just hangs
    const t = setTimeout(() => rej(new Error("Network request failed")), 4000); // a silent WiFi path just hangs
    sig?.addEventListener("abort", () => { clearTimeout(t); rej(Object.assign(new Error("Aborted"), { name: "AbortError" })); }); return;
  }
  setTimeout(() => res({ ok: true, json: async () => body(u.pathname) }), 8);
});
const S = await import(TMP + "/fo.bundle.mjs");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const snap = () => S.useSystem();
let fails = 0; const check = (n, c, extra = "") => { console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "   " + extra)); if (!c) fails++; };
const until = async (cond, ms = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (cond(snap())) return Date.now() - t0; await wait(25); } return -1; };

snap();
// the app has never seen the Mac: it only knows the Bonjour name. Give it one round to learn both addresses.
let t = await until((s) => s.status === "ok", 8000);
check("first connection found the Mac", t >= 0, JSON.stringify(snap().paths));
await until((s) => s.paths.filter((p) => p.ok).length >= 2 && s.host === CABLE, 8000);
let s = snap();
console.log("  paths:", s.paths.map((p) => `${p.kind} ${p.host} ${p.ok ? "up" : "down"}`).join(" | "));
check("both connections are known and alive at the same time", s.paths.some((p) => p.host === CABLE && p.ok) && s.paths.some((p) => p.host === WIFI && p.ok));
check("cable plugged in: data is live over the CABLE", s.status === "ok" && s.host === CABLE && s.state?.online, `${s.status} ${s.host}`);

// ---- unplug: the cable path dies, WiFi still works
up[CABLE] = false; const tUnplug = Date.now(); let gap = 0, last = Date.now(), maxGap = 0, wasOk = true;
let switched = -1;
while (Date.now() - tUnplug < 8000) {
  const x = snap(); const now = Date.now();
  if (x.status === "ok" && x.host === WIFI) { switched = now - tUnplug; break; }
  await wait(20);
}
check("unplugged: app moved to WiFi by itself", switched >= 0, `${snap().status} ${snap().host}`);
console.log("  switch time after unplug:", switched, "ms");
check("switch took under 1 second", switched >= 0 && switched < 1000, String(switched));
check("live data (not null) is back on the new path", snap().state?.online === true && snap().host === WIFI);

// ---- plug back in: cable is preferred again
up[CABLE] = true; const tPlug = Date.now();
t = await until((x) => x.status === "ok" && x.host === CABLE, 8000);
check("cable plugged back in: data goes live over the cable again", t >= 0, `${snap().status} ${snap().host}`);
console.log("  back on cable after:", t, "ms");

// ---- everything gone, then WiFi returns
up[CABLE] = false; up[WIFI] = false;
t = await until((x) => x.status !== "ok" && x.host === "", 8000);
check("both paths dead: app says so honestly and clears live data", t >= 0 && snap().state === null, `${snap().status}`);
await wait(3000);
check("it keeps searching (never gives up)", snap().status === "unreachable" || snap().status === "searching");
up[WIFI] = true; const tBack = Date.now();
t = await until((x) => x.status === "ok" && x.host === WIFI, 8000);
check("WiFi returns: reconnected by itself", t >= 0, `${snap().status} ${snap().host}`);
console.log("  reconnected after:", t, "ms");
console.log(fails ? `${fails} FAILED` : "ALL PASSED"); process.exit(fails ? 1 : 0);
