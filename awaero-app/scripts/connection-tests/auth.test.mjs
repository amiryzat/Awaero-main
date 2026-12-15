import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { setTimeout as wait } from "node:timers/promises";
await import("./build-usystem.mjs");
globalThis.__mem = new Map();
globalThis.__session = null;
let reads = 0, expired = false;
const leaks = [];
globalThis.fetch = async (url, opts) => {
  const { pathname, hostname } = new URL(url);
  const token = opts.headers?.Authorization;
  if (pathname === "/health") {
    if (token) leaks.push(url);
    return Response.json({ ok: true, server_id: hostname === "192.168.0.2" ? "other" : "mac", ips: ["192.168.0.2"] });
  }
  if (pathname === "/session" && JSON.parse(opts.body).password === "correct")
    return Response.json({ token: "test", server_id: "mac" });
  if (pathname !== "/session") {
    reads++;
    if (hostname === "192.168.0.2" || token !== "Bearer test") leaks.push(url);
    if (!expired) return Response.json(pathname === "/state" ? { online: true } : []);
  }
  return Response.json({}, { status: 401 });
};
const app = await import(tmpdir() + "/usys.bundle.mjs");
const snapshot = app.useSystem;
snapshot();
await wait(800);
assert.equal(reads, 0);
assert.equal(snapshot().signedIn, false);
await assert.rejects(app.signIn("wrong"), /401/);
await app.signIn("correct");
await wait(800);
assert.equal(snapshot().status, "ok");
assert.ok(reads > 0);
assert.deepEqual(leaks, []);
expired = true;
await wait(800);
assert.equal(snapshot().signedIn, false);
assert.equal(snapshot().state, null);
assert.equal(globalThis.__session, null);
console.log("PASS discovery, login, private requests and expired session");
process.exit(0);
