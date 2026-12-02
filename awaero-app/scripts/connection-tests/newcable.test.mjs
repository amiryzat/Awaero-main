// The Mac's USB (link-local) address is chosen afresh on each plug-in. The phone must learn the new one fast.
import { tmpdir } from "node:os";
const TMP = tmpdir();
await import("./build-usystem.mjs");
globalThis.__mem = new Map();
const WIFI = "192.168.0.57"; let cableIp = "169.254.216.229"; let cableUp = true;
const body = (p) => p === "/health" ? { ok: true, source: "live", rows: 1, log_path: "x", lan_ip: WIFI, ips: [WIFI, ...(cableUp ? [cableIp] : [])], local_name: "Amirv-Mac.local" }
  : p === "/state" ? { online: true, stale_seconds: 1, source: "live", current: { at: "t", mode: "PASSIVE", profile: "A", appliances: {} }, gate_active: false } : p.startsWith("/history") ? [] : {};
globalThis.fetch = (url, o) => new Promise((res, rej) => {
  const u = new URL(url), host = u.hostname.toLowerCase(), sig = o?.signal;
  const ok = host === WIFI || host === "amirv-mac.local" || (cableUp && host === cableIp);
  if (!ok) { const t = setTimeout(() => rej(new Error("Network request failed")), 4000); sig?.addEventListener("abort", () => { clearTimeout(t); rej(Object.assign(new Error("Aborted"), { name: "AbortError" })); }); return; }
  setTimeout(() => res({ ok: true, json: async () => body(u.pathname) }), 10);
});
const S = await import(TMP + "/usys.bundle.mjs");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0; const check = (n, c, extra = "") => { console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "   " + extra)); if (!c) fails++; };
const until = async (cond, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (cond(S.useSystem())) return Date.now() - t0; await wait(25); } return -1; };
S.useSystem();
await until((s) => s.host === cableIp, 8000);
check("first plug: cable address learned and used", S.useSystem().host === cableIp, S.useSystem().host);
// unplug, then plug in again: the Mac picks a DIFFERENT link-local address
cableUp = false; await until((s) => s.host === WIFI, 8000); await wait(4000);
cableIp = "169.254.102.48"; cableUp = true;
const t = await until((s) => s.host === cableIp && s.status === "ok", 40000);
console.log("  new cable address in use after", t, "ms");
check("plugged in again with a NEW Mac address: the phone finds and uses it within 5 s", t >= 0 && t <= 5000, String(t));
console.log(fails ? `${fails} FAILED` : "ALL PASSED"); process.exit(fails ? 1 : 0);
