import { tmpdir } from "node:os";
const TMP = tmpdir();
await import("./build-usystem.mjs"); // (re)builds the bundle from the current source
globalThis.__mem = new Map();
globalThis.__mem.set("mac_learned", JSON.stringify({ lan_ip: "10.194.83.210", ips: ["10.194.83.210"], local_name: "Amirv-Mac.local" })); // old network
globalThis.__ip = "192.168.0.58"; globalThis.__net = { isConnected: true, type: "WIFI" };
const NEW = "192.168.0.99"; let macAt = NEW; const asked = new Set();
const body = (p) => p === "/health" ? { ok: true, source: "live", rows: 5, log_path: "x", lan_ip: macAt, ips: [macAt], local_name: "Amirv-Mac.local" }
  : p === "/state" ? { online: true, stale_seconds: 1, source: "live", current: { at: "t", mode: "PASSIVE", profile: "A", appliances: {} }, gate_active: false }
  : p.startsWith("/history") ? [] : {};
globalThis.fetch = async (url) => { const u = new URL(url); asked.add(u.hostname); if (u.hostname !== macAt) { await new Promise((r) => setTimeout(r, 300)); throw new Error("Network request failed"); } return { ok: true, json: async () => body(u.pathname) }; };
const S = await import(TMP + "/usys.bundle.mjs");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const snap = () => S.useSystem();
let fails = 0; const check = (n, c, extra = "") => { console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  " + extra)); if (!c) fails++; };

snap(); const t0 = Date.now();
for (let i = 0; i < 60 && snap().status !== "ok"; i++) await wait(250);
let s = snap();
check("saved addresses are dead, yet the app found the Mac at its new address by itself", s.status === "ok" && s.host === NEW, `${s.status} ${s.host}`);
check("it tried the old saved address first, then scanned the phone's own network", asked.has("10.194.83.210") && asked.has("192.168.0.1") && asked.has(NEW), [...asked].slice(0, 5).join());
console.log("  found in", Date.now() - t0, "ms");
await wait(300);
check("the new address is remembered for next time", JSON.parse(globalThis.__mem.get("mac_learned")).lan_ip === NEW);

// the Mac moves again while the app is running (DHCP change): the app must recover without a restart
macAt = "192.168.0.150"; asked.clear();
for (let i = 0; i < 160 && snap().host !== macAt; i++) await wait(250);
s = snap();
check("Mac changes address while the app is open: it recovers and follows it", s.status === "ok" && s.host === macAt, `${s.status} ${s.host}`);
console.log(fails ? `${fails} FAILED` : "ALL PASSED"); process.exit(fails ? 1 : 0);
