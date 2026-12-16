import { useEffect, useState } from "react";
import { decisionMeta } from "../lib/profiles";
import type { Appliances, SystemState } from "../lib/types";

// Web version of awaero-app/src/components/ApplianceControls.tsx.
// Each tile is a button that sends POST /override (PIN-guarded, cookie-authed).
// GET /override every 1.5 s tells us which outputs are set by hand so each tile
// can label itself "Set by you" or "Automatic", same as the phone.

const PIN_KEY = "awaero_pin"; // shared with LiveSwitch.tsx so the PIN is typed once per browser

const LABELS: Record<keyof Appliances, string> = {
  light: "Light", fan: "Fan", tv: "TV", lamp: "Desk lamp", ac: "AC",
};
const KEYS: (keyof Appliances)[] = ["light", "fan", "tv", "lamp", "ac"];

type Theme = { text: string; tint: string };

type Pending = { key: keyof Appliances | "auto"; on?: boolean };

// POST /override. Returns null on success, an error message otherwise.
async function sendOverride(appliance: keyof Appliances | "auto", on?: boolean): Promise<string | null> {
  const stored = localStorage.getItem(PIN_KEY);
  const pin = stored ?? window.prompt("Enter the Mac's PIN")?.trim();
  if (!pin) return null;
  try {
    const r = await fetch("/override", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ appliance, on, pin }),
    });
    const body = await r.json();
    if (r.ok) {
      localStorage.setItem(PIN_KEY, pin);
      return null;
    }
    if (r.status === 403) localStorage.removeItem(PIN_KEY);
    return body.error ?? "Not done.";
  } catch {
    return "The Mac did not answer.";
  }
}

export default function ApplianceSwitches({ state }: { state: SystemState | null }) {
  const online = state?.online ?? false;
  // /state keeps the last decision after a stop. It is history then, never the state of the room.
  const cur = online ? (state?.current ?? null) : null;
  const replay = state?.source === "replay";
  const canUse = !replay && !!cur;
  const theme: Theme = decisionMeta(cur) ?? { text: "var(--navy)", tint: "var(--bg)" };

  // Which appliances are set by hand. null = unknown, so no label (never guess).
  const [forced, setForced] = useState<string[] | null>(null);
  // The tapped position shows until the next poll returns the committed state.
  const [pending, setPending] = useState<Pending | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    const check = () =>
      fetch("/override", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : { forced: null }))
        .then((b) => alive && setForced(b.forced ?? null))
        .catch(() => alive && setForced(null));
    check();
    const id = setInterval(check, 1500);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  async function send(key: keyof Appliances | "auto", on?: boolean) {
    setPending({ key, on });
    setError("");
    const err = await sendOverride(key, on);
    if (err) setError(err);
    else await new Promise((r) => setTimeout(r, 1200)); // let /state and /override catch up
    setPending(null);
  }

  const off = !canUse || pending !== null;
  const hint = replay
    ? "Replay data. Switches work on the live system only."
    : !canUse
      ? "Start the live system to use the switches."
      : "A switch you set stays until you change it or the room empties.";

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
      <div className="section-title" style={{ margin: "4px 0 12px", minHeight: 28, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        <span>Appliances</span>
        {/* Only when something is set by hand: otherwise there is nothing to undo. */}
        {canUse && !!forced?.length && (
          <button type="button" className="pill ghost" style={{ padding: "3px 10px", fontSize: 14 }} onClick={() => void send("auto")} disabled={off}>Back to automatic</button>
        )}
      </div>
      <div className="switch-tiles">
        {KEYS.map((k) => {
          const value = (pending?.key === k ? pending.on : undefined) ?? !!cur?.appliances[k];
          return (
            <button
              key={k} type="button" className="card switch-tile" role="switch" aria-checked={value} aria-label={LABELS[k]}
              onClick={() => void send(k, !value)} disabled={off} style={{ background: value ? theme.tint : undefined }}
            >
              <span style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <span className="name">{LABELS[k]}</span>
                <span className="knob" style={{ background: value ? theme.text : undefined }}><span style={{ transform: value ? "translateX(14px)" : undefined }} /></span>
              </span>
              {/* "-" with no live decision: never Off, because nobody knows. */}
              <span className="muted" style={{ display: "block", fontSize: 13, marginTop: 6 }}>
                {!cur ? "-" : value ? "On" : "Off"}
                {cur && forced?.includes(k) && <span style={{ color: "#b45309", fontWeight: 600 }}> · Set by you</span>}
              </span>
            </button>
          );
        })}
      </div>
      <p className="muted" style={{ fontSize: 12, lineHeight: 1.45, margin: "10px 0 0" }}>{hint}</p>
      {error && <div role="alert" style={{ color: "var(--red)", fontSize: 13, marginTop: 6 }}>{error}</div>}
    </div>
  );
}
