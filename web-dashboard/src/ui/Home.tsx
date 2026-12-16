import { decisionLabel, decisionMeta, MODES, PROFILE_META } from "../lib/profiles";
import type { Decision, Metrics, Profile, SystemState } from "../lib/types";
import { useLive } from "../lib/useLive";
import { useSeen } from "../lib/useSeen";
import type { MetricsWindow } from "../lib/useSystem";
import ApplianceSwitches from "./ApplianceSwitches";
import CameraBox, { CameraIcon } from "./CameraBox";
import LiveSwitch from "./LiveSwitch";
import Pipeline from "./Pipeline";
import StatusLine from "./StatusLine";

// Home: the room on one page (PRD Section 17). What the system sees, what it decided and
// the switches sit together at the top; how it decided and what happened before follow.
export default function Home({ state, history, metrics, window: win }: {
  state: SystemState | null;
  history: Decision[];
  metrics: Metrics | null;
  window: MetricsWindow;
}) {
  const live = useLive(state);
  const replay = state?.source === "replay";
  // The button hears about a start or stop before the next status does, so the whole page
  // follows the button. Replay has no live system to stop.
  const stopped = live.running === false && !replay;
  const room = state && stopped ? { ...state, online: false } : state;
  const cur = room?.online ? room.current : null;
  const starting = live.running === true && !cur;

  return (
    <div className="page">
      <h1>Your room</h1>

      <div className="home-top">
        <section className="card featured home-camera" style={{ display: "grid", gap: 20, alignContent: "start" }}>
          <StatusLine state={room} idleTitle="Live video" idleText={!state ? "Cannot reach the Mac." : starting ? "Starting" : "System not running"} icon={<CameraIcon />} />
          <CameraBox on={!replay && (live.running ?? !!state?.online)} stoppedAt={live.stoppedAt} />
        </section>
        <LiveSwitch live={live} online={!!state?.online} />
        <ApplianceSwitches state={room} />
      </div>

      <div>
        <div className="section-title">How it decided</div>
        <Pipeline cur={cur} gate={!!cur && !!room?.gate_active} />
      </div>

      <div className="split-even">
        <TimeInEach metrics={metrics} win={win} />
        <Recent history={history} />
      </div>
    </div>
  );
}

const WINDOW_NAMES: Record<MetricsWindow, string> = { session: "Latest run", today: "Today", all: "All runs" };

function TimeInEach({ metrics, win }: { metrics: Metrics | null; win: MetricsWindow }) {
  const [seenRef, seen] = useSeen<HTMLDivElement>();
  return (
    <div ref={seenRef}>
      <div className="section-title" style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <span>Time in each state</span>
        <span className="muted" style={{ fontFamily: "var(--font-body)", fontSize: 13, letterSpacing: 0 }}>{WINDOW_NAMES[win]}</span>
      </div>
      <div className="card" style={{ padding: "4px 20px" }}>
        {(["A", "T", "B", "C"] as Profile[]).map((p, i) => {
          const pct = metrics?.profile_distribution[p].pct ?? null;
          return (
            <div key={p} className="list-row" style={{ minHeight: 57.5, borderTop: i ? undefined : "none" }}>
              <span style={{ width: 104, flexShrink: 0, fontWeight: 600, fontSize: 14 }}>{PROFILE_META[p].label}</span>
              <span className="meter"><span style={{ background: PROFILE_META[p].accent, transform: `scaleX(${seen && pct !== null ? pct / 100 : 0})` }} /></span>
              <span className="muted" style={{ width: 50, flexShrink: 0, textAlign: "right", fontSize: 13, fontVariantNumeric: "tabular-nums" }}>{pct === null ? "-" : `${pct}%`}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Recent({ history }: { history: Decision[] }) {
  return (
    <div>
      <div className="section-title">Recent activity</div>
      <div className="card" style={{ padding: "4px 20px" }}>
        {history.length === 0 && <div className="muted" style={{ fontSize: 14, padding: "12px 0" }}>No activity yet.</div>}
        {history.slice(0, 5).map((d, i) => (
          <div key={`${d.at}-${i}`} className="list-row" style={{ borderTop: i ? undefined : "none" }}>
            <span style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 14 }}>
              <span className="pie-key" style={{ height: 20, background: decisionMeta(d)?.accent ?? "var(--navy)" }} />
              <span><span style={{ fontWeight: 600 }}>{decisionLabel(d)}</span> <span className="muted" style={{ fontSize: 13 }}>{MODES[d.mode]}</span></span>
            </span>
            <span className="muted" style={{ fontSize: 13, fontVariantNumeric: "tabular-nums" }}>{d.at.slice(11, 19)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
