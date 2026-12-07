// The Evaluation chapter's cards. Shows the saved copy (data.json), or the Mac's server when
// base.js says it can be read.
import saved from "./data.json";
import { found } from "./base.js";

let base = null;

const APPLIANCES = { light: "Main light", fan: "Fan", tv: "TV", lamp: "Desk lamp", ac: "Air conditioner" };
const ACTIVITIES = { A: ["Sitting", "var(--accent)"], T: ["Standing", "#a49c90"], B: ["Lying down or resting", "#585858"], C: ["Room empty", "#d6d0c4"] };
const OTHER = ["Hand sign or app switch", "#d74e4a"];
const TESTS = { T: "Standing", A: "Sitting", B: "Resting", C: "Room empty", open_palm: "Open palm", peace: "Peace sign", point: "Pointing", rock: "Rock sign", fist: "Fist" };

const $ = id => document.getElementById(`r-${id}`);
const date = iso => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const time = iso => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const num = (v, d = 1) => Number(v).toLocaleString("en-GB", { maximumFractionDigits: d });
const long = s => s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.round(s % 3600 / 60)} min` : s >= 60 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} s` : `${Math.round(s)} s`;
const none = "<p class='fine'>Nothing was recorded for this choice yet.</p>";
const bar = (label, pct, value) => `<li><span>${label}</span><i aria-hidden="true"><span class="chart-fill" style="--score:${pct}%"></span></i><b>${value}</b></li>`;
const big = (value, caption) => `<div class="big"><strong>${value}</strong><span>${caption}</span></div>`;

function showTests({ trials, scenario, models }) {
  const o = trials.overall;
  $("accuracy").innerHTML = big(`${o.pct}%`, `Right ${o.correct} times out of ${o.n}`) +
    `<p class="fine">With only ${o.n} tries, luck plays a part. The true score is likely between ${num(o.ci[0])}% and ${num(o.ci[1])}% (95% interval).</p>` +
    `<ul class="chart">${Object.entries(TESTS).filter(([k]) => trials.per_path[k]).map(([k, name]) => {
      const p = trials.per_path[k];
      return bar(name, p.pct, `${p.correct} of ${p.n}`);
    }).join("")}</ul>`;

  const { PASSIVE: watch, ACTIVE: hand } = trials.latency;
  $("reaction").innerHTML = [[watch.total_ms, "When it watches what you are doing"], [hand.total_ms, "When you show a hand sign"]]
    .filter(([s]) => s)
    .map(([s, when]) => big(s.mean >= 1000 ? `${num(s.mean / 1000, 2)} s` : `${num(s.mean, 0)} ms`,
      `${when}.<br>Usually varies by ${s.mean >= 1000 ? `${num(s.sd / 1000, 2)} s` : `${num(s.sd, 0)} ms`}, measured ${s.n} times.`)).join("") +
    `<table class="data-table"><thead><tr><th scope="col">Average of each step</th><th scope="col">Watching</th><th scope="col">Hand sign</th></tr></thead><tbody>${[["Reading the picture", "vlm_s", "s"], ["Deciding", "decide_ms", "ms"], ["Sending the command", "actuate_ms", "ms"]]
      .map(([name, key, unit]) => `<tr><th scope="row">${name}</th>${[watch, hand].map(mode => `<td>${mode[key] ? `${num(mode[key].mean, 2)} ${unit}` : "not used"}</td>`).join("")}</tr>`).join("")}</tbody></table>` +
    "<p class='fine'>A hand sign is much faster because it skips the vision model. The time from your movement to the light actually changing has not been measured.</p>";

  const runs = scenario.runs;
  const per = Object.keys(APPLIANCES).map(k => [k, runs.reduce((a, r) => a + r.per_appliance[k], 0) / runs.length]);
  const core = per.filter(([k]) => ["light", "fan", "lamp"].includes(k)).reduce((a, [, v]) => a + v, 0) / 3;
  $("scenario").innerHTML = big(`${scenario.mean}%`, `less on-time than leaving everything on (${runs.length === 1 ? "one run" : `average of ${runs.length} runs`})`) +
    `<ul class="chart">${per.map(([k, v]) => bar(APPLIANCES[k], v, `${num(v)}%`)).join("")}</ul>` +
    `<p class="fine">The TV and air conditioner never switch on by themselves, so they count as 100%. For the main light, fan and desk lamp alone it is ${num(core)}%.</p>` +
    "<p class='fine'>In the 7 Dec run: sitting 41.5% of the time, resting 21.2%, standing 19.2%, room empty 18.0%. Three earlier attempts that evening were not scored: one incomplete, one with a gesture used, one stopped because of other people in the room.</p>";

  $("models").innerHTML = models ? models.engines.map(m =>
    big(`${num(m.latency_s.mean, 1)} s`, `<b>${m.engine}</b>: right on ${m.correct} of ${m.n} photos (${m.pct}%).<br>Average time per photo. 19 in 20 were faster than ${num(m.latency_s.p95, 1)} s.`)).join("") +
    "<p class='fine'>Moondream was chosen mainly because it answers much sooner. This was a test on saved photos, not the live score above.</p>" : none;
}

function timeline(m) {
  const blocks = [];
  for (const t of m?.timeline ?? []) {
    if (t.seconds <= 0) continue;
    const [name, color] = t.mode === "PASSIVE" ? ACTIVITIES[t.profile] ?? OTHER : OTHER;
    const last = blocks.at(-1);
    if (last?.name === name) last.seconds += t.seconds;
    else blocks.push({ name, color, seconds: t.seconds, at: t.at });
  }
  if (!blocks.length) return none;
  const used = new Map(blocks.map(b => [b.name, b.color]));
  return `<div class="distribution-bar tall">${blocks.map(b => `<span style="flex-grow:${b.seconds};--swatch:${b.color}" title="${b.name}, ${long(b.seconds)}, from ${time(b.at)}"></span>`).join("")}</div>` +
    `<div class="ends fine"><span>${date(m.window.from)}, ${time(m.window.from)}</span><span>${date(m.window.to)}, ${time(m.window.to)}</span></div>` +
    `<ul class="distribution-legend">${[...used].map(([name, color]) => `<li style="--swatch:${color}">${name}</li>`).join("")}</ul>`;
}

function distribution(m) {
  const d = m?.profile_distribution;
  if (!d || !Object.values(d).some(p => p.seconds)) return none;
  return `<ul class="chart wide-labels">${Object.entries(ACTIVITIES).map(([k, [name]]) => bar(name, d[k].pct, `${d[k].pct}%<small>${long(d[k].seconds)}</small>`)).join("")}</ul>`;
}

function activation(m) {
  const a = m?.activation;
  if (!a) return none;
  return big(`${a.reduction_pct}%`, `less on-time over ${long(m.window.seconds)}`) +
    `<ul class="chart">${Object.entries(a.per_appliance).map(([k, v]) => bar(APPLIANCES[k], v.reduction_pct, `${v.reduction_pct}%`)).join("")}</ul>` +
    "<p class='fine'>These runs include testing, so this is not the official result. The official one is the 10-minute routine above.</p>";
}

function steps(m) {
  if (!m) return none;
  const l = m.latency;
  const rows = [
    ["Reading the picture", "The vision model says whether you are sitting, standing or lying. The slowest step.", l.vlm_s, "s"],
    ["Deciding, while watching", "From a camera picture to a choice of what should be on.", l.decide_ms.PASSIVE, "ms"],
    ["Deciding, for a hand sign", "The same, when you show a hand sign.", l.decide_ms.ACTIVE, "ms"],
    ["Sending the command", "Handing the on or off message to the circuit board.", l.actuate_ms, "ms"],
  ];
  return `<div class="steps">${rows.map(([name, what, s, u]) => `<div><h5>${name}</h5><p class="fine">${what}</p>${s
    ? big(`${num(s.mean, 2)} ${u}`, "on average") + `<p class="fine">Usually varies by ${s.sd == null ? "(too few to say)" : `${num(s.sd, 2)} ${u}`}<br>19 in 20 were faster than ${num(s.p95, 2)} ${u}<br>Measured ${num(s.n, 0)} times</p>`
    : "<p class='fine'>Not measured in this choice.</p>"}</div>`).join("")}</div>`;
}

function lines(runs, key, unit, width) {
  const H = 170, L = 34, R = 10, T = 10, B = 24;
  const values = runs.map(r => r[key].p50);
  const step = [1, 2, 5, 10, 20, 50, 100].find(s => Math.max(...values) / s <= 4) ?? 200;
  const top = Math.ceil(Math.max(...values) / step) * step;
  const x = i => L + i * (width - L - R) / (runs.length - 1);
  const y = v => T + (1 - v / top) * (H - T - B);
  const months = [...new Set(runs.map(r => r.at.slice(0, 7)))];
  const grid = Array.from({ length: top / step + 1 }, (_, i) => i * step)
    .map(t => `<line x1="${L}" x2="${width - R}" y1="${y(t)}" y2="${y(t)}" stroke="var(--line)"/><text x="${L - 6}" y="${y(t) + 4}" text-anchor="end">${t}</text>`).join("");
  const series = months.map((month, k) => {
    const color = k === months.length - 1 ? "var(--accent)" : "#a49c90";
    const points = runs.map((r, i) => [r, i]).filter(([r]) => r.at.startsWith(month));
    return `<polyline pathLength="1" fill="none" stroke="${color}" stroke-width="2" points="${points.map(([r, i]) => `${x(i)},${y(r[key].p50)}`).join(" ")}"/>` +
      points.map(([r, i]) => `<circle cx="${x(i)}" cy="${y(r[key].p50)}" r="4" fill="${color}"><title>${date(r.at)} ${time(r.at)}: ${r[key].p50} ${unit}</title></circle>`).join("") +
      `<text x="${x(points[0][1])}" y="${H - 6}">${date(points[0][0].at)}</text>`;
  }).join("");
  return `<svg width="${width}" height="${H}" role="img" aria-label="${unit} for each run">${grid}${series}<text x="${width - R}" y="${H - 6}" text-anchor="end">${date(runs.at(-1).at)}</text></svg>`;
}

function sessions(m) {
  const runs = (m?.sessions ?? []).filter(r => r.vlm_s);
  if (runs.length < 2) return "<p class='fine'>This needs at least two runs. Choose All.</p>";
  const width = Math.max(260, $("sessions").clientWidth);
  const range = key => `${Math.min(...runs.map(r => r[key].p50))} and ${Math.max(...runs.map(r => r[key].p50))}`;
  return `<h5>Deciding (milliseconds)</h5>${lines(runs, "decide_ms", "ms", width)}<p class="fine">Across ${runs.length} runs the middle value stayed between ${range("decide_ms")} ms.</p>` +
    `<h5>Reading the picture (seconds)</h5>${lines(runs, "vlm_s", "s", width)}<p class="fine">It stayed between ${range("vlm_s")} s. Runs with very few measurements are left out.</p>`;
}

let choice = "all";
let data = saved;
let isLive = false;

function render() {
  showTests(data);
  const m = data.windows[choice];
  const today = document.querySelector("[data-window=today]");
  today.textContent = isLive ? "Today" : "Latest day";
  const meaning = {
    session: "Session: only the most recent run of the system.",
    today: isLive ? "Today: everything since midnight." : `Latest day: everything on ${date(data.taken)}.`,
    all: "All: every run in the current diary.",
  }[choice];
  $("window-note").textContent = m ? `${meaning} ${date(m.window.from)} ${time(m.window.from)} to ${date(m.window.to)} ${time(m.window.to)}.` : `${meaning} Nothing recorded yet.`;
  $("timeline").innerHTML = timeline(m);
  $("distribution").innerHTML = distribution(m);
  $("activation").innerHTML = activation(m);
  $("steps").innerHTML = steps(m);
  $("sessions").innerHTML = sessions(m);
  $("status").textContent = isLive
    ? "Live: reading the Awaero server on the Mac."
    : `A saved copy. Data up to ${date(data.taken)} ${new Date(data.taken).getFullYear()}, ${time(data.taken)}.`;
  if (!isLive) $("status").insertAdjacentHTML("beforeend", base === null
    ? ' <a class="text-link" href="?live#evaluation">On the Mac that runs Awaero? Show live numbers</a>'
    : " The Mac could not be reached.");
}

async function load() {
  if (base === null) return;
  const get = async path => {
    const response = await fetch(base + path, { cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error(response.status);
    return response.json();
  };
  try {
    const [session, today, all, trials, scenario, models] = await Promise.all(
      ["/metrics?window=session", "/metrics?window=today", "/metrics?window=all", "/trials", "/scenario", "/models"].map(get));
    data = { taken: new Date().toISOString(), windows: { session, today, all }, trials, scenario, models };
    isLive = true;
  } catch {
    data = saved;
    isLive = false;
  }
  render();
}

$("windows").addEventListener("click", event => {
  const button = event.target.closest("button[data-window]");
  if (!button) return;
  choice = button.dataset.window;
  document.querySelectorAll("#r-windows button").forEach(b => b.setAttribute("aria-pressed", String(b === button)));
  const shown = [...$("everyday").querySelectorAll(".reveal.in")];
  shown.forEach(card => card.classList.remove("in"));
  render();
  requestAnimationFrame(() => requestAnimationFrame(() => shown.forEach(card => card.classList.add("in"))));
});
// The line chart is drawn to the card's width, which is 0 while the chapter is hidden.
let drawn = 0;
new ResizeObserver(([entry]) => {
  const width = Math.round(entry.contentRect.width);
  if (!width || width === drawn) return;
  drawn = width;
  $("sessions").innerHTML = sessions(data.windows[choice]);
}).observe($("sessions"));

// Bars and lines grow when their card scrolls into view (see .reveal in the CSS).
const watcher = new IntersectionObserver(entries => entries.forEach(({ target, isIntersecting, intersectionRatio }) => {
  if (intersectionRatio >= 0.2) target.classList.add("in");
  else if (!isIntersecting) target.classList.remove("in");
}), { threshold: [0, 0.2] });
document.querySelectorAll(".reveal").forEach(card => watcher.observe(card));

render();
found.then(value => {
  base = value;
  if (base === null) return;
  load();
  setInterval(load, 15000);
});
