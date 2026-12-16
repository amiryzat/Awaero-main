import { useCallback, useEffect, useState } from "react";
import RingTile from "./RingTile";
import RubberSegment from "./RubberSegment";
import StatusLine from "./StatusLine";
import type { SystemState } from "../lib/types";

// Trials: the RO3 live-accuracy recorder. You declare the GROUND TRUTH (what the
// system SHOULD read right now); the server snapshots its own live decision and
// scores it. RO3 wants >=10 trials per response path. The server owns the
// measurement (trials.csv); this screen only sends the label and shows progress.
//
// The capture COUNTDOWN (arm -> move into position -> fire at zero) lives in App,
// not here, so it survives switching to the Live tab mid-count. This screen just
// arms it (onArm) and reflects the pending state.

export const TARGET = 10; // RO3: >=10 trials per response path
const DELAY_OPTS = ["3", "10", "15", "20"] as const; // RubberSegment takes strings

const POSTURES = [
  { id: "A", label: "Active", sub: "sitting", accent: "var(--a)" },
  { id: "T", label: "Transitional", sub: "standing", accent: "var(--t)" },
  { id: "B", label: "Resting", sub: "lying", accent: "var(--b)" },
  { id: "C", label: "Unoccupied", sub: "out of frame", accent: "var(--c)" },
] as const;

const GESTURES = [
  { id: "open_palm", label: "Open palm", sub: "TV", accent: "#e46a46" },
  { id: "peace", label: "Peace", sub: "lights", accent: "#b79af0" },
  { id: "point", label: "Point", sub: "desk lamp", accent: "#5fc4b8" },
  { id: "rock", label: "Rock", sub: "AC", accent: "#f08fb0" },
  { id: "fist", label: "Fist", sub: "all off", accent: "#f2994a" },
] as const;

const icon = { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const Check = () => (<svg {...icon} aria-label="correct"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>);
const Cross = () => (<svg {...icon} aria-label="missed"><path d="M6 6l12 12M18 6L6 18" /></svg>);

const ScanIcon = () => (<svg {...icon} width={24} height={24} aria-hidden><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" /></svg>);

export const LABELS: Record<string, string> = {
  A: "Active", T: "Transitional", B: "Resting", C: "Unoccupied",
  open_palm: "Open palm", peace: "Peace", point: "Point", rock: "Rock", fist: "Fist",
};

type TrialRow = { time: string; expected: string; got: string; correct: string; mode: string };
type Report = { rows: TrialRow[]; per_path: Record<string, { n: number }> };

export default function Trials({ state, delay, setDelay, pending, onArm }: {
  state: SystemState | null;
  delay: number;
  setDelay: (n: number) => void;
  pending: { expected: string; left: number } | null;
  onArm: (id: string) => void;
}) {
  const [report, setReport] = useState<Report | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setReport(await (await fetch("/trials", { cache: "no-store" })).json());
    } catch {
      /* server down: the connection line in the shell already says so */
    }
  }, []);

  useEffect(() => {
    void refresh();
    const id = setInterval(() => void refresh(), 3000);
    return () => clearInterval(id);
  }, [refresh]);

  const last = report?.rows[0];
  const undo = useCallback(async () => {
    // This deletes a row of the RO3 dataset, so it has to be asked for twice.
    if (!last || !window.confirm(`Remove the last trial? Expected ${LABELS[last.expected] ?? last.expected}, system read ${LABELS[last.got] ?? (last.got || "-")}. This deletes it from trials.csv on the Mac.`)) return;
    setBusy(true);
    try {
      await fetch("/trials/last", { method: "DELETE" });
      await refresh();
    } finally {
      setBusy(false);
    }
  }, [refresh, last]);

  const cur = state?.current ?? null;
  const online = state?.online ?? false;
  const liveProfile = online && cur ? cur.profile : null;
  const blocked = busy || !liveProfile || state?.source !== "live" || !!pending;

  return (
    <div className="page">
      <h1>Trials</h1>

      <div className="split">
        <section className="card featured" style={{ padding: "32px clamp(20px, 4vw, 40px)", display: "grid", alignItems: "center" }}>
          <StatusLine state={state} idleTitle="Not ready to record" icon={<ScanIcon />} />
          {state?.source === "replay" && (
            <p className="muted" style={{ fontSize: 13, margin: "14px 0 0" }}>Trials are only recorded against the live system.</p>
          )}
        </section>

        {/* C needs ~20s to clear EMPTY_SECONDS; A/T a few seconds */}
        <section className="card" style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 12 }}>
          <div className="name">Capture delay</div>
          <RubberSegment
            options={DELAY_OPTS}
            value={String(delay) as (typeof DELAY_OPTS)[number]}
            onChange={(v) => setDelay(Number(v))}
            label={(v) => `${v}s`}
            itemStyle={{ flex: 1, padding: "9px 0", fontSize: 15, textTransform: "none" }}
            containerStyle={{ display: "flex", width: "100%", background: "var(--chip)", borderRadius: 200, padding: 4 }}
          />
          <div className="muted" style={{ fontSize: 13 }}>Use 20s for Unoccupied.</div>
        </section>
      </div>

      {([["Record a posture", POSTURES], ["Record a gesture", GESTURES]] as const).map(([title, paths]) => (
        <div key={title}>
          <div className="section-title">{title}</div>
          <div className="ring-tiles">
            {paths.map((p) => (
              <RingTile
                key={p.id} name={p.label} sub={p.sub} color={p.accent} target={TARGET} disabled={blocked}
                count={report ? report.per_path[p.id]?.n ?? 0 : null}
                action={`Record a trial: ${p.label}`} onClick={() => onArm(p.id)}
              />
            ))}
          </div>
        </div>
      ))}

      <div className="split-even">
        {report && report.rows.length > 0 && (
          <div>
            <div className="section-title" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", minHeight: 34 }}>
              <span>Recent</span>
              <button className="pill ghost" style={{ padding: "4px 12px", fontSize: 14 }} onClick={undo} disabled={busy || !!pending}>
                Undo last
              </button>
            </div>
            <div className="card" style={{ padding: "4px 20px" }}>
              {report.rows.slice(0, 8).map((r, i) => {
                const ok = r.correct === "True";
                return (
                  <div key={i} className="list-row" style={{ borderTop: i ? undefined : "none" }}>
                    <span style={{ fontWeight: 600, fontSize: 14 }}>
                      {LABELS[r.expected] ?? r.expected}
                      <span className="muted" style={{ fontWeight: 400 }}> read as {LABELS[r.got] ?? (r.got || "-")}</span>
                    </span>
                    <span style={{ color: ok ? "var(--green)" : "var(--red)", display: "inline-flex" }}>
                      {ok ? <Check /> : <Cross />}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        <Logs />
      </div>
    </div>
  );
}

type LogFile = { name: string; bytes: number; modified: string };
const kb = (n: number) => (n < 1024 ? `${n} B` : n < 1_048_576 ? `${Math.round(n / 1024)} KB` : `${(n / 1_048_576).toFixed(1)} MB`);

// Every CSV the Mac keeps, downloadable from any browser that can reach this page.
function Logs() {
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
    <div>
      <div className="section-title" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", minHeight: 34 }}>
        <span>Logs</span>
        {files && files.length > 8 && <span className="muted" style={{ fontFamily: "var(--font-body)", fontSize: 13, letterSpacing: 0 }}>Newest 8 of {files.length}</span>}
      </div>
      <div className="card" style={{ padding: "4px 20px" }}>
        {!files ? (
          <div className="muted" style={{ fontSize: 14, padding: "12px 0" }}>{files === undefined ? "Loading..." : "Could not load the logs."}</div>
        ) : (
          files.slice(0, 8).map((f, i) => (
            <div key={f.name} className="list-row" style={{ borderTop: i ? undefined : "none" }}>
              <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={f.name}>
                <span style={{ fontWeight: 600, fontSize: 14 }}>{f.name.split("/").pop()}</span>
                <span className="muted" style={{ fontSize: 13 }}> {kb(f.bytes)}</span>
              </span>
              <a className="accent-link" href={`/logs/${encodeURI(f.name)}`} download={f.name.split("/").pop()} style={{ fontSize: 14, flexShrink: 0 }}>Download</a>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
