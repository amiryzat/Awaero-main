import { useCallback, useEffect, useState } from "react";
import InfoTip, { Label } from "./InfoTip";
import RubberSegment from "./RubberSegment";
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

  const undo = useCallback(async () => {
    setBusy(true);
    try {
      await fetch("/trials/last", { method: "DELETE" });
      await refresh();
    } finally {
      setBusy(false);
    }
  }, [refresh]);

  const cur = state?.current ?? null;
  const online = state?.online ?? false;
  const liveProfile = online && cur ? cur.profile : null;
  const blocked = busy || !liveProfile || state?.source !== "live" || !!pending;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={{ display: "flex", alignItems: "baseline", flexWrap: "wrap", gap: 10 }}>
        <h1 style={{ fontSize: 26 }}>Trials</h1>
        <span className="muted" style={{ fontSize: 14 }}>RO3 instrument</span>
      </div>

      {/* Live now: what the system reads this instant */}
      <section className="card" style={{ textAlign: "center", padding: 24 }}>
        <div className="muted" style={{ fontSize: 13, display: "inline-flex", alignItems: "center", gap: 8 }}>System reads now <InfoTip id="trials-now" /></div>
        <div style={{ fontSize: 32, fontWeight: 800, marginTop: 2, color: online ? "var(--navy)" : "var(--slate)" }}>
          {liveProfile ? (LABELS[liveProfile] ?? liveProfile) : online ? "..." : "offline"}
        </div>
        <div className="muted" style={{ fontSize: 13 }}>
          {state?.source === "replay" ? "Recording requires the live system." :
            online && cur ? `${cur.mode} mode` : "Start live_system.py to record trials."}
        </div>
        <p className="muted" style={{ fontSize: 13, marginTop: 10 }}>
          Tap what it should be, then move into that state before the countdown ends.
          The trial is scored at zero, not when you tap. You can switch tabs while it counts.
        </p>
      </section>

      {/* Capture delay: C needs ~20s to clear EMPTY_SECONDS; A/T a few seconds */}
      <div>
        <Label id="trials-delay">Capture delay</Label>
        <RubberSegment
          options={DELAY_OPTS}
          value={String(delay) as (typeof DELAY_OPTS)[number]}
          onChange={(v) => setDelay(Number(v))}
          label={(v) => `${v}s`}
          thumbRadius={12}
          itemStyle={{ flex: 1, padding: "10px 0", fontSize: 15, borderRadius: 12 }}
          containerStyle={{ display: "flex", width: "100%", background: "#e9e9ec", borderRadius: 16, padding: 4 }}
        />
        <p className="muted" style={{ fontSize: 12, margin: "8px 0 0" }}>
          Use 20s for Unoccupied: the room needs time to read empty.
        </p>
      </div>

      <div>
        <Label id="trials-posture">Record a posture trial</Label>
        <div className="grid-4" style={{ gap: 12 }}>
          {POSTURES.map((p) => (
            <RecordButton key={p.id} id={p.id} label={p.label} sub={p.sub} accent={p.accent}
              count={report ? report.per_path[p.id]?.n ?? 0 : null} disabled={blocked} onClick={onArm} />
          ))}
        </div>
      </div>

      <div>
        <Label id="trials-gesture">Record a gesture trial</Label>
        <div className="grid-4" style={{ gap: 12 }}>
          {GESTURES.map((g) => (
            <RecordButton key={g.id} id={g.id} label={g.label} sub={g.sub} accent={g.accent}
              count={report ? report.per_path[g.id]?.n ?? 0 : null} disabled={blocked} onClick={onArm} />
          ))}
        </div>
      </div>

      {report && report.rows.length > 0 && (
        <div>
          <div className="section-title" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>Recent <InfoTip id="trials-recent" /></span>
            <button className="pill" style={{ padding: "4px 12px", fontSize: 13 }} onClick={undo} disabled={busy}>
              Undo last
            </button>
          </div>
          <div className="card" style={{ padding: 0, overflow: "hidden" }}>
            {report.rows.slice(0, 8).map((r, i) => {
              const ok = r.correct === "True";
              return (
                <div key={i} style={{
                  display: "flex", justifyContent: "space-between", alignItems: "center",
                  padding: "12px 16px", borderTop: i === 0 ? "none" : "1px solid var(--hairline)",
                }}>
                  <span style={{ fontWeight: 600, fontSize: 14 }}>
                    {LABELS[r.expected] ?? r.expected}
                    <span className="muted" style={{ fontWeight: 400 }}> → {LABELS[r.got] ?? (r.got || "-")}</span>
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
    </div>
  );
}

function RecordButton({ id, label, sub, accent, count, disabled, onClick }: {
  id: string; label: string; sub: string; accent: string; count: number | null;
  disabled: boolean; onClick: (id: string) => void;
}) {
  const n = count ?? 0;
  const done = n >= TARGET;
  return (
    <button
      className="card"
      onClick={() => onClick(id)}
      disabled={disabled}
      style={{
        padding: 16, textAlign: "left", cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.5 : 1, font: "inherit",
      }}
    >
      <div style={{ fontWeight: 700, color: "var(--navy)" }}>{label}</div>
      <div className="muted" style={{ fontSize: 12 }}>{sub}</div>
      {/* The signature: ten ticks, one per trial RO3 asks for, filling in the path's colour. */}
      <div style={{ display: "flex", gap: 3, marginTop: 12 }} aria-hidden>
        {Array.from({ length: TARGET }, (_, k) => (
          <span
            key={k}
            style={{
              flex: 1, height: 12, borderRadius: 2,
              background: k < n ? accent : "var(--hairline)",
              transition: "background-color 200ms var(--ease-out)",
            }}
          />
        ))}
      </div>
      <div style={{
        display: "flex", alignItems: "center", gap: 4, marginTop: 8, fontSize: 12, fontWeight: 600,
        color: done ? "var(--green)" : "var(--slate)",
      }}>
        {done && <Check />}
        {count === null ? "-" : done ? `${n} trials` : `${n}/${TARGET}`}
      </div>
    </button>
  );
}
