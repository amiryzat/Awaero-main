import { useEffect, useState } from "react";
import { APPLIANCE_LABELS } from "../lib/types";
import type { Appliances, Metrics, Profile, Stat } from "../lib/types";
import type { MetricsWindow } from "../lib/useSystem";
import RubberSegment from "./RubberSegment";
import AnimatedNumber from "./AnimatedNumber";
import VerticalBars from "./VerticalBars";
import LineChart from "./LineChart";
import InfoTip, { CardTitle } from "./InfoTip";

// How long the meters take to fill, and the scrambling numbers to settle.
const LOAD_MS = 950;

function reduceMotion(): boolean {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

// Stats: the RO3 report (PRD 7.3). Ordered to mirror RO3's clauses: accuracy,
// response latency, Simulated Appliance Activation Reduction, profile
// distribution. Every number carries its source and sample size. Where a figure
// is not computable the card says "not yet measured", never a zero or a guess.

const PROFILE_META: Record<Profile, { label: string; accent: string }> = {
  A: { label: "Active", accent: "var(--a)" },
  T: { label: "Transitional", accent: "var(--t)" },
  B: { label: "Resting", accent: "var(--b)" },
  C: { label: "Unoccupied", accent: "var(--c)" },
};

const WINDOWS: MetricsWindow[] = ["session", "today", "all"];

export default function Stats({
  metrics,
  window: win,
  onWindow,
}: {
  metrics: Metrics | null;
  window: MetricsWindow;
  onWindow: (w: MetricsWindow) => void;
}) {
  const trials = useTrials();
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
        <h1 style={{ fontSize: 26 }}>Evaluation</h1>
        <RubberSegment
          options={WINDOWS}
          value={win}
          onChange={onWindow}
          containerStyle={{ position: "relative", background: "#e9e9ec", borderRadius: 11, padding: 3 }}
        />
      </div>

      <AccuracyByPathCard data={trials} />
      <ModelsCard />
      <ScenarioCard />
      <LogsCard />
      {metrics ? (
        <>
          <div className="muted" style={{ fontSize: 13 }}>
            Window: {secs(metrics.window.seconds)} of data.
          </div>
          <div className="stats-grid">
            <TimelineCard metrics={metrics} />
            <ResponseTimeCard data={trials} />
            <LatencyCard metrics={metrics} />
            <ActivationCard metrics={metrics} />
            <DistributionCard metrics={metrics} />
          </div>
        </>
      ) : (
        <div className="card">
          <h3 style={{ fontSize: 16 }}>Not yet measured</h3>
          <p className="muted" style={{ fontSize: 14, marginTop: 6 }}>
            No decisions in this window yet. Run the system, or pick a wider window.
          </p>
        </div>
      )}
    </div>
  );
}

// Session timeline: one block per decision, width proportional to how long that
// profile held, colored by the locked profile palette. Reveals left-to-right on
// mount (every tab open), like a playback of the session. All from real rows.
function TimelineCard({ metrics }: { metrics: Metrics }) {
  const items = metrics.timeline.filter((t) => t.seconds > 0);
  const total = items.reduce((s, t) => s + t.seconds, 0);
  const [revealed, setRevealed] = useState(reduceMotion());

  useEffect(() => {
    const id = requestAnimationFrame(() => setRevealed(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const color = (p: string) => (p in PROFILE_META ? PROFILE_META[p as Profile].accent : "var(--a)");
  const name = (p: string) => (p in PROFILE_META ? PROFILE_META[p as Profile].label : p);

  return (
    <section className="card" style={{ gridColumn: "1 / -1" }}>
      <CardTitle title="Session timeline" id="stats-timeline" />
      <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
        Each block is one decision; its width is how long that state held. {secs(total)} total.
      </p>

      {items.length === 0 || total === 0 ? (
        <div className="muted" style={{ fontSize: 14, marginTop: 10 }}>Not yet measured.</div>
      ) : (
        <>
          <div
            style={{
              marginTop: 14,
              height: 34,
              borderRadius: 10,
              overflow: "hidden",
              display: "flex",
              clipPath: revealed ? "inset(0 0 0 0)" : "inset(0 100% 0 0)",
              transition: "clip-path 1100ms var(--ease-out)",
            }}
          >
            {items.map((t, i) => (
              <div
                key={i}
                title={`${name(t.profile)} · ${secs(t.seconds)} · ${t.at.slice(11, 16)}`}
                style={{ width: `${(t.seconds / total) * 100}%`, background: color(t.profile), minWidth: 1 }}
              />
            ))}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6 }}>
            <span className="muted" style={{ fontSize: 11 }}>{items[0].at.slice(11, 16)}</span>
            <span className="muted" style={{ fontSize: 11 }}>{items[items.length - 1].at.slice(11, 16)}</span>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 14, marginTop: 10 }}>
            {(["A", "T", "B", "C"] as Profile[]).map((p) => (
              <span key={p} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12 }}>
                <span style={{ width: 10, height: 10, borderRadius: 3, background: PROFILE_META[p].accent }} />
                <span className="muted">{PROFILE_META[p].label}</span>
              </span>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

// Accuracy by response path: live trial accuracy for each detected state and
// gesture, with its sample size. This is the RO3 evaluation view that an
// examiner asks for. Real data from /trials; bars fill in on load. A path with
// no trials reads "not yet measured", never a misleading 0%.
const ACC_PATHS = [
  { id: "A", label: "Active", accent: "var(--a)" },
  { id: "T", label: "Transitional", accent: "var(--t)" },
  { id: "B", label: "Resting", accent: "var(--b)" },
  { id: "C", label: "Unoccupied", accent: "var(--c)" },
  { id: "open_palm", label: "Open palm", accent: "#e46a46" },
  { id: "peace", label: "Peace", accent: "#b79af0" },
  { id: "point", label: "Point", accent: "#5fc4b8" },
  { id: "rock", label: "Rock", accent: "#f08fb0" },
  { id: "fist", label: "Fist", accent: "#f2994a" },
] as const;

type PathSumm = { n: number; correct: number; pct: number; ci?: [number, number] };
type MS = { n: number; mean: number; sd: number | null } | null;
type ModeLat = { decide_ms: MS; actuate_ms: MS; vlm_s: MS; total_ms: MS };
type TrialsData = { overall: PathSumm | null; per_path: Record<string, PathSumm>; latency: { PASSIVE: ModeLat; ACTIVE: ModeLat } | null };

// One /trials fetch shared by the accuracy and response-time cards.
function useTrials(): TrialsData | null {
  const [data, setData] = useState<TrialsData | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/trials", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => alive && setData({ overall: d.overall ?? null, per_path: d.per_path ?? {}, latency: d.latency ?? null }))
      .catch(() => alive && setData({ overall: null, per_path: {}, latency: null }));
    return () => { alive = false; };
  }, []);
  return data;
}

function AccuracyByPathCard({ data }: { data: TrialsData | null }) {
  return (
    <section className="card" style={{ gridColumn: "1 / -1" }}>
      <CardTitle title="Accuracy by response path" id="stats-path" />
      <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
        Live trial accuracy for each detected state and gesture. RO3 targets at least 10 trials per path.
      </p>

      {data === null ? (
        <div className="muted" style={{ fontSize: 14, marginTop: 10 }}>Loading...</div>
      ) : !data.overall || data.overall.n === 0 ? (
        <div className="muted" style={{ fontSize: 14, marginTop: 10 }}>
          Not yet measured. Record trials on the Trials tab.
        </div>
      ) : (
        <>
          <div style={{ ...big, marginTop: 6 }}>
            <AnimatedNumber value={data.overall.pct} suffix="%" />
            <span className="muted" style={{ fontSize: 14, fontWeight: 600, marginLeft: 8 }}>
              overall · n={data.overall.n}{data.overall.ci ? ` · 95% CI ${data.overall.ci[0]} to ${data.overall.ci[1]}` : ""}
            </span>
          </div>
          <VerticalBars
            bars={ACC_PATHS.map((p) => {
              const sm = data.per_path[p.id];
              const has = !!sm && sm.n > 0;
              return { id: p.id, label: p.label, pct: has ? sm.pct : null, note: has ? `${sm.correct}/${sm.n}` : "none", color: p.accent };
            })}
          />
        </>
      )}
    </section>
  );
}

// Model line colours: profile green and blue, a touch deeper than the bars so thin lines read on white.
const MODEL_COLORS = ["#8fc63f", "#6a9ef0"];

const msTxt = (m: MS, unit: string, digits = 2) =>
  m ? `${m.mean.toFixed(digits)} ${unit}, SD ${m.sd === null ? "-" : m.sd.toFixed(digits)}, n=${m.n}` : "Not yet measured";

// Thesis 3.2.5 response time: mean and SD for each mode, trigger to hardware, from the
// live trials. It starts at the first correct VLM read, not at the operator's movement,
// and leaves out the 2-read debounce and the unoccupied delay.
function ResponseTimeCard({ data }: { data: TrialsData | null }) {
  const lat = data?.latency;
  const modes: [string, ModeLat | undefined][] = [["Passive", lat?.PASSIVE], ["Active", lat?.ACTIVE]];
  return (
    <section className="card">
      <CardTitle title="Response time (trials)" id="stats-time" />
      <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
        Trigger to hardware, mean and SD per mode. Starts at the first correct VLM read.
      </p>
      {data === null ? (
        <div className="muted" style={{ fontSize: 14, marginTop: 10 }}>Loading...</div>
      ) : (
        <div className="grid" style={{ marginTop: 12 }}>
          {modes.map(([name, m]) => (
            <div key={name} style={{ padding: "12px 14px", background: "var(--bg)", borderRadius: 14 }}>
              <div className="muted" style={{ fontSize: 13 }}>{name}</div>
              {m?.total_ms ? (
                <>
                  <div style={{ fontSize: 28, fontWeight: 800, color: "var(--navy)", marginTop: 2 }}>
                    {m.total_ms.mean.toFixed(1)}<span className="muted" style={{ fontSize: 13, fontWeight: 600 }}> ms</span>
                  </div>
                  <div className="muted" style={{ fontSize: 12, marginTop: 4, fontVariantNumeric: "tabular-nums" }}>
                    SD {m.total_ms.sd === null ? "-" : m.total_ms.sd.toFixed(1)} ms · n={m.total_ms.n}
                  </div>
                  <div className="muted" style={{ fontSize: 12, marginTop: 8, lineHeight: 1.6 }}>
                    Decide {msTxt(m.decide_ms, "ms")}<br />
                    Actuate {msTxt(m.actuate_ms, "ms")}
                    {m.vlm_s && <><br />VLM {msTxt(m.vlm_s, "s")}</>}
                  </div>
                </>
              ) : (
                <div className="muted" style={{ fontSize: 14, marginTop: 6 }}>Not yet measured</div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

type ScenarioData = { runs: { file: string; seconds: number; reduction_pct: number }[]; mean: number; sd: number | null } | null;

// Scripted test session (docs/SCENARIO.md): the equivalent session the thesis compares
// against a fixed-on baseline. Reads archive/scenario_run*.csv through /scenario.
function ScenarioCard() {
  const [d, setD] = useState<ScenarioData | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    fetch("/scenario", { cache: "no-store" })
      .then((r) => r.json())
      .then((x) => alive && setD(x))
      .catch(() => alive && setD(null));
    return () => { alive = false; };
  }, []);
  return (
    <section className="card" style={{ gridColumn: "1 / -1" }}>
      <CardTitle title="Scripted session" id="stats-scenario" />
      <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
        Simulated Appliance Activation Reduction over the fixed script, against an always-on baseline.
      </p>
      {d === undefined ? (
        <div className="muted" style={{ fontSize: 14, marginTop: 10 }}>Loading...</div>
      ) : !d ? (
        <div className="muted" style={{ fontSize: 14, marginTop: 10 }}>Not yet measured. Run the scripted session in docs/SCENARIO.md.</div>
      ) : (
        <>
          <div style={{ ...big, marginTop: 6 }}>
            <AnimatedNumber value={d.mean} suffix="%" />
            <span className="muted" style={{ fontSize: 14, fontWeight: 600, marginLeft: 8 }}>
              mean of {d.runs.length} run{d.runs.length === 1 ? "" : "s"}{d.sd === null ? "" : ` · SD ${d.sd}`}
            </span>
          </div>
          {d.runs.map((r) => (
            <div key={r.file} className="muted" style={{ fontSize: 13, marginTop: 6, fontVariantNumeric: "tabular-nums" }}>
              {r.file}: {r.reduction_pct}% over {Math.round(r.seconds)} s
            </div>
          ))}
        </>
      )}
    </section>
  );
}

type LogFile = { name: string; bytes: number; modified: string };
const kb = (n: number) => (n < 1024 ? `${n} B` : n < 1_048_576 ? `${Math.round(n / 1024)} KB` : `${(n / 1_048_576).toFixed(1)} MB`);

// Every CSV the Mac keeps, downloadable from any browser that can reach this page.
function LogsCard() {
  const [files, setFiles] = useState<LogFile[] | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    fetch("/logs", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => alive && setFiles(d))
      .catch(() => alive && setFiles(null));
    return () => { alive = false; };
  }, []);
  return (
    <section className="card" style={{ gridColumn: "1 / -1" }}>
      <CardTitle title="Logs" id="stats-logs" />
      <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>Every record the system saves. Download a file to keep a copy.</p>
      {files === undefined ? (
        <div className="muted" style={{ fontSize: 14, marginTop: 10 }}>Loading...</div>
      ) : !files ? (
        <div className="muted" style={{ fontSize: 14, marginTop: 10 }}>Not yet measured.</div>
      ) : (
        <div style={{ marginTop: 8 }}>
          {files.slice(0, 8).map((f, i) => (
            <div key={f.name} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "10px 0", borderTop: i ? "1px solid var(--hairline)" : "none" }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.name}</div>
                <div className="muted" style={{ fontSize: 12 }}>{kb(f.bytes)} · {new Date(f.modified).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</div>
              </div>
              <a className="pill" href={`/logs/${encodeURI(f.name)}`} download={f.name.split("/").pop()} style={{ padding: "6px 14px", fontSize: 13, textDecoration: "none", whiteSpace: "nowrap" }}>Download</a>
            </div>
          ))}
          {files.length > 8 && <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>Showing the newest 8 of {files.length}. The rest are in the phone app and in the archive folder.</div>}
        </div>
      )}
    </section>
  );
}

type ModelRow = { engine: string; n: number; correct: number; pct: number; series: number[]; latency_s: { mean: number; sd: number | null; p95: number } | null };

// Offline VLM comparison (eval_two_models.py): the same labelled frames through each
// engine. Mean latency is the headline; accuracy sits beside it. Real data from /models.
function ModelsCard() {
  const [rows, setRows] = useState<ModelRow[] | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    fetch("/models", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => alive && setRows(d?.engines ?? null))
      .catch(() => alive && setRows(null));
    return () => { alive = false; };
  }, []);
  return (
    <section className="card" style={{ gridColumn: "1 / -1" }}>
      <CardTitle title="Model latency" id="stats-models" />
      <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
        Offline comparison: the same labelled frames through each vision model.
      </p>
      {rows === undefined ? (
        <div className="muted" style={{ fontSize: 14, marginTop: 10 }}>Loading...</div>
      ) : !rows ? (
        <div className="muted" style={{ fontSize: 14, marginTop: 10 }}>Not yet measured.</div>
      ) : (
        <div className="grid" style={{ marginTop: 12 }}>
          {rows.map((m) => (
            <div key={m.engine} style={{ padding: "12px 14px", background: "var(--bg)", borderRadius: 14 }}>
              <div className="muted" style={{ fontSize: 13 }}>{m.engine}</div>
              <div style={{ fontSize: 28, fontWeight: 800, color: "var(--navy)", marginTop: 2 }}>
                {m.latency_s ? <>{m.latency_s.mean.toFixed(2)}<span className="muted" style={{ fontSize: 13, fontWeight: 600 }}> s</span></> : "-"}
              </div>
              <div className="muted" style={{ fontSize: 12, marginTop: 6, fontVariantNumeric: "tabular-nums" }}>
                {m.latency_s && <>SD {m.latency_s.sd === null ? "-" : m.latency_s.sd.toFixed(2)} s · p95 {m.latency_s.p95.toFixed(2)} s · </>}n={m.n}
              </div>
              <div style={{ fontSize: 13, fontWeight: 600, marginTop: 6 }}>
                Accuracy {m.pct}% <span className="muted" style={{ fontWeight: 400 }}>({m.correct}/{m.n})</span>
              </div>
            </div>
          ))}
        </div>
      )}
      {rows && rows.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <div className="muted" style={{ fontSize: 12, marginBottom: 6 }}>Latency per frame, in the order the frames were run</div>
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginBottom: 4 }}>
            {rows.map((m, k) => (
              <span key={m.engine} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12 }}>
                <span style={{ width: 10, height: 10, borderRadius: 3, background: MODEL_COLORS[k % MODEL_COLORS.length] }} />
                <span className="muted">{m.engine}</span>
              </span>
            ))}
          </div>
          <LineChart
            unit="s"
            xLabel="frame"
            series={rows.map((m, k) => ({ label: m.engine, color: MODEL_COLORS[k % MODEL_COLORS.length], values: m.series }))}
          />
        </div>
      )}
    </section>
  );
}

type LatencyRow = { label: string; stat: Stat | null; unit: string; why: string };

function LatencyCard({ metrics }: { metrics: Metrics }) {
  const { decide_ms, actuate_ms, vlm_s } = metrics.latency;
  const rows: LatencyRow[] = [
    { label: "Decide, PASSIVE", stat: decide_ms.PASSIVE, unit: "ms",
      why: "How long the system takes to work out what you are doing from one camera picture." },
    { label: "Decide, ACTIVE", stat: decide_ms.ACTIVE, unit: "ms",
      why: "The same step, but for a hand sign." },
    { label: "Actuate", stat: actuate_ms, unit: "ms",
      why: "How long it takes to send the on or off command. It is almost instant." },
    { label: "VLM call", stat: vlm_s, unit: "s",
      why: "How long the picture-reading program takes to say if you are sitting, standing or lying. This is the slowest step, so a change takes a moment to show." },
  ];
  return (
    <section className="card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
        <div>
          <h3 style={{ fontSize: 16 }}>Response latency</h3>
          <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
            Machine time. End-to-end camera-to-LED timing is measured separately.
          </p>
        </div>
        <InfoTip
          id="stats-latency"
          extra={rows.map((r) => (
            <div key={r.label} style={{ padding: "12px 0", borderTop: "1px solid var(--hairline)" }}>
              <div style={{ fontWeight: 600, fontSize: 15 }}>{r.label}</div>
              <p style={{ fontSize: 14, lineHeight: 1.55, margin: "4px 0 0", color: "var(--slate)" }}>{r.why}</p>
            </div>
          ))}
        />
      </div>

      <div className="grid" style={{ marginTop: 12 }}>
        {rows.map((r) => <StatBlock key={r.label} title={r.label} stat={r.stat} unit={r.unit} />)}
      </div>
    </section>
  );
}

function StatBlock({ title, stat, unit }: { title: string; stat: Stat | null; unit: string }) {
  return (
    <div style={{ padding: "12px 14px", background: "var(--bg)", borderRadius: 14 }}>
      <div className="section-title" style={{ marginTop: 0 }}>{title}</div>
      {stat ? (
        <>
          <div style={{ fontSize: 22, fontWeight: 800 }}>
            {stat.mean}
            <span style={{ fontSize: 13, fontWeight: 600 }}> {unit}</span>
            <span className="muted" style={{ fontSize: 12, fontWeight: 600 }}> mean</span>
          </div>
          <div className="muted" style={{ fontSize: 12, marginTop: 4, fontVariantNumeric: "tabular-nums" }}>
            SD {stat.sd == null ? "-" : stat.sd} · p95 {stat.p95} · n={stat.n}
          </div>
        </>
      ) : (
        <div className="muted" style={{ fontSize: 14 }}>Not yet measured</div>
      )}
    </div>
  );
}

function ActivationCard({ metrics }: { metrics: Metrics }) {
  const a = metrics.activation;
  return (
    <section className="card">
      <CardTitle title="Simulated Appliance Activation Reduction" id="stats-activation" />
      <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
        Simulated over LED proxies, across {secs(metrics.window.seconds)}. Not a watt or energy claim.
      </p>
      {a ? (
        <>
          <div style={{ ...big, marginTop: 8 }}>
            <AnimatedNumber value={a.reduction_pct} suffix="%" />
          </div>
          <div style={{ marginTop: 14 }}>
            {/* Only the appliances this log recorded: a run from before the
                desk lamp existed must not show an empty lamp bar. */}
            {Object.entries(a.per_appliance).map(([k, v]) => (
              <AnimatedBar
                key={k}
                label={APPLIANCE_LABELS[k as keyof Appliances] ?? k}
                pct={v!.reduction_pct}
                suffix={`off · on ${secs(v!.on_seconds)}`}
                color="var(--ink-soft)"
              />
            ))}
          </div>
        </>
      ) : (
        <div className="muted" style={{ fontSize: 14, marginTop: 8 }}>
          Not yet measured. A single decision has no elapsed duration yet.
        </div>
      )}
    </section>
  );
}

function DistributionCard({ metrics }: { metrics: Metrics }) {
  const d = metrics.profile_distribution;
  const empty = (["A", "T", "B", "C"] as Profile[]).every((p) => d[p].seconds === 0);
  return (
    <section className="card">
      <CardTitle title="Profile distribution" id="stats-distribution" />
      <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>Dwell time in each passive profile.</p>
      {empty ? (
        <div className="muted" style={{ fontSize: 14, marginTop: 8 }}>Not yet measured</div>
      ) : (
        <div style={{ marginTop: 14 }}>
          {(["A", "T", "B", "C"] as Profile[]).map((p) => (
            <AnimatedBar
              key={p}
              label={PROFILE_META[p].label}
              pct={d[p].pct}
              suffix={`· ${secs(d[p].seconds)}`}
              color={PROFILE_META[p].accent}
            />
          ))}
        </div>
      )}
    </section>
  );
}

// A meter that fills from zero on mount (every tab open). The percentage shows
// its real value straight away; only the headline number scrambles, so the page
// is not a wall of flickering digits.
function AnimatedBar({ label, pct, suffix, color }: { label: string; pct: number; suffix: string; color: string }) {
  const [frac, setFrac] = useState(0);
  // Defer the target to the next frame so the scaleX(0) start actually paints
  // before it animates. Bars that mount from an async fetch (Accuracy by response
  // path loads /trials after Stats) would otherwise jump straight to full.
  useEffect(() => {
    const id = requestAnimationFrame(() => setFrac(Math.max(0, Math.min(1, pct / 100))));
    return () => cancelAnimationFrame(id);
  }, [pct]);
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
        <span style={{ fontWeight: 600, textTransform: "capitalize" }}>{label}</span>
        <span className="muted" style={{ fontVariantNumeric: "tabular-nums" }}>
          {pct}% {suffix}
        </span>
      </div>
      <div style={{ height: 9, background: "#eef1f4", borderRadius: 999, marginTop: 5, overflow: "hidden" }}>
        <div
          style={{
            width: "100%",
            height: "100%",
            background: color,
            borderRadius: 999,
            transformOrigin: "left",
            transform: `scaleX(${frac})`,
            transition: `transform ${LOAD_MS}ms var(--ease-out)`,
          }}
        />
      </div>
    </div>
  );
}

const big: React.CSSProperties = { fontSize: 32, fontWeight: 800, color: "var(--navy)" };

// Seconds to a readable span, no invented precision.
function secs(s: number): string {
  if (s < 60) return `${Math.round(s)}s`;
  if (s < 3600) return `${Math.round(s / 60)}m`;
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  return m ? `${h}h ${m}m` : `${h}h`;
}
