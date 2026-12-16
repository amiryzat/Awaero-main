import { useCallback, useEffect, useState } from "react";
import Login from "./ui/Login";
import Logo from "./ui/Logo";
import Home from "./ui/Home";
import Live from "./ui/Live";
import Stats from "./ui/Stats";
import Trials, { LABELS } from "./ui/Trials";
import Capture from "./ui/Capture";
import RubberSegment from "./ui/RubberSegment";
import TechText from "./ui/TechText";
import { isSignedIn, signOut } from "./lib/session";
import { useSystem, type MetricsWindow } from "./lib/useSystem";
import type { SystemState } from "./lib/types";

export default function App() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  useEffect(() => {
    const expired = () => setSignedIn(false);
    window.addEventListener("session-expired", expired);
    isSignedIn().then(setSignedIn).catch(expired);
    return () => window.removeEventListener("session-expired", expired);
  }, []);
  if (signedIn === null) return null;
  if (!signedIn) return <Login onSignIn={() => setSignedIn(true)} />;
  return <Dashboard onSignOut={() => {
    signOut().then(() => setSignedIn(false)).catch(() => window.alert("Could not sign out. Reconnect to the Mac and retry."));
  }} />;
}

type Tab = "home" | "live" | "stats" | "trials" | "capture";

// Line icons for the web sidebar. Inline SVG, no icon dependency.
const svg = {
  width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
  strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const,
  "aria-hidden": true, focusable: false,
};
const HomeIcon = () => (<svg {...svg}><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /></svg>);
const LiveIcon = () => (<svg {...svg}><rect x="3" y="6" width="13" height="12" rx="2" /><path d="M16 10l5-3v10l-5-3" /></svg>);
const StatsIcon = () => (<svg {...svg}><path d="M5 21V10" /><path d="M12 21V4" /><path d="M19 21v-7" /></svg>);
const TrialsIcon = () => (<svg {...svg}><path d="M9 11l3 3 8-8" /><path d="M21 12a9 9 0 1 1-6.2-8.6" /></svg>);
const CaptureIcon = () => (<svg {...svg}><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" /><circle cx="12" cy="13" r="4" /></svg>);

const NAV: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: "home", label: "Home", icon: <HomeIcon /> },
  { id: "live", label: "Live", icon: <LiveIcon /> },
  { id: "stats", label: "Stats", icon: <StatsIcon /> },
  { id: "trials", label: "Trials", icon: <TrialsIcon /> },
  { id: "capture", label: "Capture", icon: <CaptureIcon /> },
];

function Dashboard({ onSignOut }: { onSignOut: () => void }) {
  const [tab, setTab] = useState<Tab>(() => {
    const tabParam = new URLSearchParams(window.location.search).get("tab");
    return NAV.find(item => item.id === tabParam)?.id ?? "home";
  });
  const [win, setWin] = useState<MetricsWindow>("session");
  const { state, history, metrics } = useSystem(win);
  const canRecord = state?.online && state.source === "live" && !!state.current;

  // Trial capture countdown lives HERE, not in Trials, so it survives switching
  // to the Live tab mid-count (you arm it, then watch the profile change live).
  const [delay, setDelay] = useState(10);
  const [pending, setPending] = useState<{ expected: string; left: number } | null>(null);
  const [flash, setFlash] = useState<
    { expected: string; got: string; ok: boolean; vlm: string; decide: string } | null
  >(null);

  const fire = useCallback(async (expected: string) => {
    try {
      const r = await fetch("/trials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expected }),
      });
      const row = await r.json();
      if (r.ok) setFlash({
        expected: row.expected, got: row.got || "-", ok: row.correct === "True",
        vlm: row.vlm_latency_s || "", decide: row.decide_latency_ms || "",
      });
    } catch {
      /* ignore: the Trials tab re-polls /trials every 3s */
    }
  }, []);

  // One tick per second; fires at zero.
  useEffect(() => {
    if (!pending) return;
    if (!canRecord) {
      setPending(null);
      return;
    }
    if (pending.left <= 0) {
      void fire(pending.expected);
      setPending(null);
      return;
    }
    const id = setTimeout(() => setPending((p) => (p ? { ...p, left: p.left - 1 } : null)), 1000);
    return () => clearTimeout(id);
  }, [pending, fire, canRecord]);

  // Clear the result flash after a few seconds.
  useEffect(() => {
    if (!flash) return;
    const id = setTimeout(() => setFlash(null), 4000);
    return () => clearTimeout(id);
  }, [flash]);

  const arm = useCallback((expected: string) => {
    setFlash(null);
    setPending({ expected, left: delay });
  }, [delay]);

  const content = (
    <>
      {state?.source === "replay" && (
        <div className="banner">Replay data, not a live system</div>
      )}

      <div key={tab} className="fade-in">
        {tab === "home" && <Home state={state} history={history} metrics={metrics} />}
        {tab === "live" && <Live state={state} />}
        {tab === "stats" && <Stats metrics={metrics} window={win} onWindow={setWin} />}
        {tab === "trials" && (
          <Trials state={state} delay={delay} setDelay={setDelay} pending={pending} onArm={arm} />
        )}
        {tab === "capture" && <Capture state={state} />}
      </div>
    </>
  );

  return (
    <>
      {/* Web: a left sidebar. Hidden under 900px (CSS), where the topbar + bottom
          tab bar take over. Resizing the window flips between the two. */}
      <aside className="sidebar">
        {/* Compact TechText logo: hover reveals the dashed outline. Labels, letter
            dragging, click-kick and the idle sweep are off: too busy, and a
            permanent animation loop, for a small nav logo on every screen. */}
        <div
          role="img"
          aria-label="Awaero"
          // The mark sits over the nav icons and the word over their labels.
          style={{ display: "flex", alignItems: "center", gap: 2, height: 40, padding: "0 0 0 15px", color: "var(--navy)", marginBottom: 18 }}
        >
          <Logo width={26} />
          <div style={{ flex: 1, minWidth: 0, height: "100%", position: "relative" }}>
          <TechText
            text="AWAERO"
            fontWeight={700}
            fontSize={22}
            letterSpacing={0.02}
            align="left"
            reveal="letter"
            reach={70}
            dashLength={3}
            dashGap={2}
            strokeWidth={1.2}
            specks={6}
            labels={false}
            selection={false}
            draggable={false}
            clickKick={false}
            sweep={false}
            accentColor="#8fc63f"
            intro="none"
          />
          </div>
        </div>
        {/* The dark active pill is the sliding RubberSegment thumb: it stretches
            down or up to the next item and settles, like the mobile tab bar. */}
        <nav>
          <RubberSegment
            vertical
            options={NAV.map((n) => n.id)}
            value={tab}
            onChange={setTab}
            label={(id) => {
              const n = NAV.find((x) => x.id === id)!;
              return (
                <>
                  {n.icon}
                  <span>{n.label}</span>
                </>
              );
            }}
            thumb="rgba(22,163,74,0.14)"
            activeText="var(--green)"
            itemClassName="sidebar-item"
            itemStyle={{ padding: "11px 18px", fontSize: 16, textTransform: "none" }}
            containerStyle={{ display: "flex", gap: 4, width: "100%" }}
          />
        </nav>
        <button className="pill ghost" style={{ marginTop: "auto" }} onClick={onSignOut}>Sign out</button>
      </aside>

      {/* Phone: topbar + bottom tab bar (unchanged). */}
      <div className="topbar">
        <span className="brand"><Logo width={24} />AWAERO</span>
        <button className="pill ghost" onClick={onSignOut}>Sign out</button>
      </div>

      <div className="main">
        <div className="container">{content}</div>
      </div>

      <CaptureBanner pending={pending} flash={flash} state={state} onCancel={() => setPending(null)} />

      <nav className="tabbar">
        <RubberSegment
          options={NAV.map((n) => n.id)}
          value={tab}
          onChange={setTab}
          label={(id) => NAV.find((n) => n.id === id)?.label ?? id}
          thumb="rgba(22,163,74,0.14)"
          activeText="var(--green)"
          itemStyle={{ padding: "10px clamp(7px, 2vw, 18px)", fontSize: 14 }}
          containerStyle={{ position: "relative", display: "flex", gap: 4 }}
        />
      </nav>
    </>
  );
}
// Floating countdown / result, pinned above the tab bar so it shows on EVERY tab
// (the whole point: arm on Trials, switch to Live, still see the count and result).
function CaptureBanner({ pending, flash, state, onCancel }: {
  pending: { expected: string; left: number } | null;
  flash: { expected: string; got: string; ok: boolean; vlm: string; decide: string } | null;
  state: SystemState | null;
  onCancel: () => void;
}) {
  if (!pending && !flash) return null;
  const online = state?.online ?? false;
  const liveProfile = online && state?.current ? state.current.profile : null;
  const wrap: React.CSSProperties = {
    position: "fixed", left: 12, right: 12, bottom: 74, zIndex: 50,
    maxWidth: 560, margin: "0 auto",
  };

  if (pending) {
    return (
      <div style={wrap}>
        <div className="card" style={{
          display: "flex", alignItems: "center", gap: 14, padding: "12px 16px",
          border: "1px solid var(--navy)",
        }}>
          <div className="display" style={{ fontSize: 40, color: "var(--navy)", lineHeight: 1, minWidth: 54 }}>
            {pending.left}s
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 500 }}>Recording {LABELS[pending.expected] ?? pending.expected}</div>
            <div className="muted" style={{ fontSize: 13 }}>
              get into position · reads <b>{liveProfile ? (LABELS[liveProfile] ?? liveProfile) : "..."}</b>
            </div>
          </div>
          <button className="pill ghost" style={{ padding: "6px 16px", fontSize: 14 }} onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={wrap}>
      <div className="card" style={{
        padding: "12px 16px", fontWeight: 500,
        color: flash!.ok ? "var(--green)" : "var(--red)",
        border: "1px solid var(--navy)",
        borderLeft: `6px solid ${flash!.ok ? "var(--green)" : "var(--red)"}`,
        borderRadius: "6px 0 0",
      }}>
        <div>
          {flash!.ok ? "✓ Correct" : "✗ Miss"} · expected {LABELS[flash!.expected] ?? flash!.expected},
          system read {LABELS[flash!.got] ?? flash!.got}
        </div>
        {(flash!.vlm || flash!.decide) && (
          <div className="muted" style={{ fontSize: 12, fontWeight: 500, marginTop: 4 }}>
            latency · VLM detect {flash!.vlm ? `${flash!.vlm}s` : "-"} · decide {flash!.decide ? `${flash!.decide}ms` : "-"}
          </div>
        )}
      </div>
    </div>
  );
}
