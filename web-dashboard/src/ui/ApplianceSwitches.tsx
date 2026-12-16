import { useEffect, useState } from "react";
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

export default function ApplianceSwitches({ state, theme }: { state: SystemState | null; theme: Theme }) {
  const online = state?.online ?? false;
  // /state keeps the last decision after a stop. It is history then, never the state of the room.
  const cur = online ? (state?.current ?? null) : null;
  const replay = state?.source === "replay";
  const canUse = !replay && !!cur;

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
    <div>
      <div className="muted" style={{ fontSize: 13, marginBottom: 10 }}>{hint}</div>
      <div className="grid-4 tiles">
        {KEYS.map((k) => {
          const pendingOn = pending?.key === k ? pending.on : undefined;
          const value = pendingOn ?? !!cur?.appliances[k];
          return (
            <SwitchTile
              key={k}
              name={LABELS[k]}
              value={value}
              known={!!cur}
              forced={forced?.includes(k)}
              forcedKnown={forced !== null}
              disabled={off}
              theme={theme}
              onToggle={() => send(k, !value)}
            />
          );
        })}
      </div>
      <button
        className="pill ghost"
        onClick={() => send("auto")}
        disabled={off}
        style={{ marginTop: 12 }}
      >
        Back to automatic
      </button>
      {error && (
        <div role="alert" style={{ color: "var(--red)", fontSize: 13, marginTop: 8 }}>{error}</div>
      )}
    </div>
  );
}

function SwitchTile({
  name, value, known, forced, forcedKnown, disabled, theme, onToggle,
}: {
  name: string;
  value: boolean;
  known: boolean; // false = no live decision, shown as "-" and never as Off
  forced: boolean | undefined;
  forcedKnown: boolean;
  disabled: boolean;
  theme: Theme;
  onToggle: () => void;
}) {
  // Same visual as the read-only tile in Home.tsx (keep the shared look).
  return (
    <button
      type="button"
      className="card"
      onClick={onToggle}
      disabled={disabled}
      aria-pressed={value}
      aria-label={name}
      style={{
        padding: 20,
        opacity: disabled ? 0.6 : 1,
        background: value ? theme.tint : undefined,
        textAlign: "left",
        font: "inherit",
        cursor: disabled ? "not-allowed" : "pointer",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span className="name">{name}</span>
        <span
          style={{
            width: 38,
            height: 22,
            borderRadius: 999,
            background: value ? theme.text : "var(--off)",
            position: "relative",
            flexShrink: 0,
            transition: "background 160ms var(--ease-out)",
          }}
        >
          <span
            style={{
              position: "absolute",
              top: 2,
              left: value ? 18 : 2,
              width: 18,
              height: 18,
              borderRadius: "50%",
              background: "#fff",
              transition: "left 160ms cubic-bezier(0.23, 1, 0.32, 1)",
            }}
          />
        </span>
      </div>
      <div style={{ fontSize: 13, color: value ? theme.text : "var(--slate)", marginTop: 10, fontWeight: 600 }}>
        {!known ? "-" : value ? "On" : "Off"}
      </div>
      {forcedKnown && (
        <div
          style={{
            fontSize: 12,
            color: forced ? "#b45309" : "var(--slate)",
            marginTop: 2,
            fontWeight: forced ? 600 : 400,
          }}
        >
          {forced ? "Set by you" : "Automatic"}
        </div>
      )}
    </button>
  );
}
