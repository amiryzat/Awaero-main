// Where to read live data from: "" (this server), the Mac's localhost, or null (saved copy).
// The public page reads localhost only after Chrome has been allowed to (once, by opening it
// with ?live), so visitors are never asked and the Mac needs no special address afterwards.
const local = ["localhost", "127.0.0.1"].includes(location.hostname) || /^(192\.168\.|10\.)|\.local$/.test(location.hostname);
const MAC = "http://localhost:8000";

async function find() {
  if (local) return "";
  if (new URLSearchParams(location.search).has("live")) return MAC;
  try {
    return (await navigator.permissions.query({ name: "loopback-network" })).state === "granted" ? MAC : null;
  } catch {
    return null;   // browsers without this permission also block https -> localhost
  }
}

export const found = find();
