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
    <div style={{ display: "grid", gap: 16 }}>
    <div className="card" style={{ padding: "8px 20px 12px" }}>
      <div className="steps" data-off={!cur}>
        {passive ? (
          <>
            <Step name="People" note={(cur?.people ?? 0) > 1 ? "in view, one is read" : "in view"}>{show(cur?.people)}</Step>
            <Step name="Pose" note="presence only">{show(cur?.pose)}</Step>
            <Step name="VLM" note={gate ? "overridden, pose decides" : "posture"}>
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
    </div>

    <div className="facts">
      <Fact name="VLM latency" note="the vision model's answer behind this decision">{cur?.vlm_latency_s != null ? `${cur.vlm_latency_s.toFixed(1)} s` : "-"}</Fact>
      {/* The log holds "yes" or a blank, and a blank means the model did not mention one, not "no". */}
      <Fact name="Phone flag" note="noted only, never changes an appliance">
        {cur?.phone ? (cur.phone === "yes" ? "Phone seen" : cur.phone) : cur?.vlm_latency_s != null ? "Not mentioned" : "-"}
      </Fact>
    </div>
    </div>
  );
}

function Fact({ name, note, children }: { name: string; note: string; children: ReactNode }) {
  return (
    <div className="card" style={{ padding: "18px 20px" }}>
      <div className="name">{name}</div>
      <div className="display" style={{ fontSize: 32, lineHeight: 1.2, marginTop: 8 }}>{children}</div>
      <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>{note}</div>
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
