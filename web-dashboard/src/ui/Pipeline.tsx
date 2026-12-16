import type { ReactNode } from "react";
import { decisionLabel, decisionMeta, MODES } from "../lib/profiles";
import { APPLIANCE_LABELS, type Appliances, type Decision } from "../lib/types";

// How the last decision was made, step by step (PRD 7.2, for RO2). Every value is from
// the logged row. With no live decision the steps stay, as dashes, so the page holds still.
const show = (v: string | number | null | undefined) => (v === null || v === undefined || v === "" ? "-" : String(v));

export default function Pipeline({ cur, gate }: { cur: Decision | null; gate: boolean }) {
  const passive = !cur || cur.mode === "PASSIVE";
  const on = cur ? (Object.keys(APPLIANCE_LABELS) as (keyof Appliances)[]).filter((k) => cur.appliances[k]).map((k) => APPLIANCE_LABELS[k]) : [];
  const meta = decisionMeta(cur);
  return (
    <div className="card" style={{ padding: "8px 20px 16px" }}>
      <div className="steps" data-off={!cur}>
        {passive ? (
          <>
            <Step name="People" note="in view">{show(cur?.people)}</Step>
            <Step name="Pose" note="presence only">{show(cur?.pose)}</Step>
            <Step name="VLM" note={gate ? "overridden, pose decides" : cur?.vlm_latency_s != null ? `posture, ${cur.vlm_latency_s.toFixed(1)} s` : "posture"}>
              <span style={gate ? { textDecoration: "line-through", opacity: 0.5 } : undefined}>{show(cur?.vlm)}</span>
            </Step>
          </>
        ) : (
          <Step name={cur.mode === "ACTIVE" ? "Hand sign" : "Switch"} note={cur.mode === "ACTIVE" ? "seen by the camera" : "set by a person"}>{decisionLabel(cur)}</Step>
        )}
        <Step name="Decision" note={cur ? MODES[cur.mode] : "fused"}>
          <span style={{ color: meta?.text }}>{!cur ? "-" : meta ? `${cur.profile}, ${meta.label}` : decisionLabel(cur)}</span>
        </Step>
        <Step name="Turned on" note={cur ? `${on.length} of 5 appliances` : "appliances"}>{!cur ? "-" : on.length ? on.join(", ") : "Nothing"}</Step>
      </div>
      <p className="muted" style={{ fontSize: 13, lineHeight: 1.5, margin: "12px 0 0", paddingTop: 12, borderTop: "1px solid var(--hairline)" }}>
        Everything runs on this Mac. No cloud, and the video stays on this network.
        {cur && passive && ` Phone in view: ${cur.phone ?? "not read"}. It is noted only and never changes an appliance.`}
        {cur && (cur.people ?? 0) > 1 && ` ${cur.people} people in view: the system is made for one person, so the decision describes one of them.`}
      </p>
    </div>
  );
}

function Step({ name, note, children }: { name: string; note: string; children: ReactNode }) {
  return (
    <div className="step">
      <div className="muted" style={{ fontSize: 13 }}>{name}</div>
      <div className="display step-value">{children}</div>
      <div className="muted" style={{ fontSize: 12 }}>{note}</div>
    </div>
  );
}
