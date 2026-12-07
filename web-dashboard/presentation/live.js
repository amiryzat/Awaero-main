// "Room right now" on the System chapter. base.js decides whether the server can be read.
import { found } from "./base.js";

let base = null;
const APPLIANCES = ["light", "fan", "tv", "lamp", "ac"];
const APPLIANCE_NAMES = ["Main light", "Fan", "TV", "Desk lamp", "Air conditioner"];
const PROFILES = { T: "Standing", A: "Sitting", B: "Resting", C: "Unoccupied" };

function showRoom({ online, current, source }) {
  const node = document.querySelector("[data-live=room]");
  node.hidden = false;
  if (!online || !current) {
    node.textContent = "Room right now: the camera system is stopped.";
    return;
  }
  const on = APPLIANCE_NAMES.filter((_, i) => current.appliances[APPLIANCES[i]]);
  const profile = PROFILES[current.profile] ?? "Gesture control";
  node.textContent = `${source === "replay" ? "Replay" : "Room right now"}: ${profile}. ${on.length ? `On: ${on.join(", ")}.` : "All outputs off."}`;
}

async function refresh() {
  const node = document.querySelector("[data-live=room]");
  try {
    const response = await fetch(`${base}/state`, { cache: "no-store", signal: AbortSignal.timeout(4000) });
    if (!response.ok) throw new Error(response.status);
    showRoom(await response.json());
  } catch {
    node.hidden = true;
  }
  setTimeout(refresh, 3000);
}

found.then(value => {
  base = value;
  if (base !== null) refresh();
});
