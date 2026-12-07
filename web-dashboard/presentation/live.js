// Overlays the dashboard server's numbers on the page. The HTML holds the 7 Dec snapshot.
// A hosted copy only looks for the Mac with ?live, so visitors get no local-network prompt.
const local = ["localhost", "127.0.0.1"].includes(location.hostname) || /^(192\.168\.|10\.)|\.local$/.test(location.hostname);
const base = local ? "" : new URLSearchParams(location.search).has("live") ? "http://localhost:8000" : null;

const APPLIANCES = ["light", "fan", "tv", "lamp", "ac"];
const APPLIANCE_NAMES = ["Main light", "Fan", "TV", "Desk lamp", "Air conditioner"];
const PATHS = ["T", "A", "B", "C", "open_palm", "peace", "point", "rock", "fist"];
const PROFILES = { T: "Standing", A: "Sitting", B: "Resting", C: "Unoccupied" };

const all = selector => [...document.querySelectorAll(selector)];
const text = (selector, value) => all(selector).forEach(node => { node.textContent = value; });
const pct = value => `${value.toFixed(1)}%`;
const clock = seconds => `${Math.floor(Math.round(seconds) / 60)} min ${Math.round(seconds) % 60} s`;
const stat = (s, unit) => (s ? `${s.mean.toFixed(2)} ${unit} · SD ${s.sd.toFixed(2)} ${unit} · n=${s.n}` : "Not applicable");

function showTrials({ overall, per_path: paths, latency }) {
  if (!overall.n) return;
  document.querySelector("[data-result]").firstChild.textContent = overall.pct.toFixed(1);
  text("[data-live=count]", `${overall.correct} of ${overall.n} live decisions correct`);
  text("[data-live=ci]", `Likely true range: ${overall.ci[0]}–${overall.ci[1].toFixed(1)}% (95% interval)`);
  all(".chart li").forEach((row, i) => {
    const path = paths[PATHS[i]];
    row.querySelector("i").style.setProperty("--score", `${path?.pct ?? 0}%`);
    row.querySelector("b").textContent = `${path?.correct ?? 0} / ${path?.n ?? 0}`;
  });
  const { PASSIVE: passive, ACTIVE: active } = latency;
  if (passive.total_ms) {
    text("[data-live=passive]", `${(passive.total_ms.mean / 1000).toFixed(2)} s`);
    document.querySelector("[data-live=passive-sd]").innerHTML = `to react while watching<br>varies by about ${(passive.total_ms.sd / 1000).toFixed(2)} s · ${Number(passive.total_ms.n)} tests`;
  }
  if (active.total_ms) {
    text("[data-live=active]", `${active.total_ms.mean.toFixed(2)} ms`);
    document.querySelector("[data-live=active-sd]").innerHTML = `to react to a hand sign<br>varies by about ${active.total_ms.sd.toFixed(0)} ms · ${Number(active.total_ms.n)} tests`;
  }
  const timing = [["vlm_s", "s"], ["decide_ms", "ms"], ["actuate_ms", "ms"]];
  all("[data-live=timing] tr").forEach((row, i) => {
    const [key, unit] = timing[i];
    const cells = row.querySelectorAll("td");
    cells[0].textContent = stat(passive[key], unit);
    cells[1].textContent = stat(active[key], unit);
  });
}

function showScenario({ runs, mean }) {
  if (!runs?.length) return;
  const average = f => runs.reduce((sum, run) => sum + f(run), 0) / runs.length;
  const reductions = APPLIANCES.map(a => average(run => run.per_appliance[a]));
  text("[data-live=reduction]", pct(mean));
  text("[data-live=core]", pct((reductions[0] + reductions[1] + reductions[3]) / 3));
  text("[data-live=runs]", runs.length === 1 ? "one scripted 10-minute run" : `${runs.length} scripted 10-minute runs (mean)`);
  all("[data-live=scenario] tr").forEach((row, i) => {
    const cells = row.querySelectorAll("td");
    cells[0].textContent = clock(average(run => run.seconds * (1 - run.per_appliance[APPLIANCES[i]] / 100)));
    cells[1].firstChild.textContent = `${pct(reductions[i])} `;
    cells[1].querySelector("meter").value = reductions[i];
  });
}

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
  const get = async path => {
    const response = await fetch(base + path, { cache: "no-store", signal: AbortSignal.timeout(4000) });
    if (!response.ok) throw new Error(response.status);
    return response.json();
  };
  try {
    const [state, trials, scenario] = await Promise.all(["/state", "/trials", "/scenario"].map(get));
    showRoom(state);
    showTrials(trials);
    showScenario(scenario);
    text("[data-live=status]", `Updating from the Awaero server on this Mac. Last read ${new Date().toLocaleTimeString("en-GB")}.`);
  } catch {
    document.querySelector("[data-live=room]").hidden = true;
    text("[data-live=status]", "Cannot reach the Awaero server. Showing the last figures loaded.");
  }
  setTimeout(refresh, 3000);
}

if (base !== null) refresh();
