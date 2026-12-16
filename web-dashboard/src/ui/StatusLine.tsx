import { useState, type ReactNode } from "react";
import type { Decision, SystemState } from "../lib/types";
import { decisionLabel, decisionMeta, MODES } from "../lib/profiles";

// What the system reads now, or why nothing can be recorded (the phone app's
// RoomStatus). The icon and the profile ring share one circle, so starting the
// system turns one into the other and stopping it plays back.
export default function StatusLine({ state, idleTitle, idleText, icon }: {
  state: SystemState | null;
  idleTitle: string;
  idleText?: string; // default: where to start it, for the pages without a Start button
  icon: ReactNode;
}) {
  // /state keeps the last decision after a stop, so only an online one counts.
  const cur: Decision | null = state?.online ? state.current : null;
  const [last, setLast] = useState(cur); // kept only so it can fade out
  if (cur && cur !== last) setLast(cur);
  const meta = decisionMeta(last);
  const label = last ? decisionLabel(last) : "";
  return (
    <div className="status" data-live={!!cur}>
      <div className="status-circle">
        <span className="status-ring" style={{ borderColor: meta?.accent ?? "var(--navy)" }} />
        <span className="status-idle">{icon}</span>
        <span className="status-live display" style={{ color: meta?.text, fontSize: 26 }}>{meta ? last!.profile : "•"}</span>
      </div>
      <div className="status-text">
        <div className="status-idle" aria-hidden={!!cur}>
          <div className="name">{idleTitle}</div>
          <div className="muted" style={{ fontSize: 14, marginTop: 4 }}>
            {idleText ?? (state ? "System not running. Press Start on Home." : "Cannot reach the Mac.")}
          </div>
        </div>
        <div className="status-live" aria-hidden={!cur}>
          <h2 style={{ lineHeight: 1.1, color: meta?.text }}>{label}</h2>
          {last && <div className="muted" style={{ fontSize: 14, marginTop: 4 }}>{MODES[last.mode]} · updated {state?.stale_seconds ?? 0}s ago</div>}
        </div>
      </div>
    </div>
  );
}
