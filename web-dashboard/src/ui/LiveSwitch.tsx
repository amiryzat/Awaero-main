import type { useLive } from "../lib/useLive";

// Start / Stop for live_system.py on the Mac. The state and the press come from useLive.
export default function LiveSwitch({ live: { running, busy, error, press }, online }: { live: ReturnType<typeof useLive>; online: boolean }) {
  const status =
    running === null ? "Cannot reach the Mac" : !running ? "Stopped" : online ? "Running" : "Starting, wait a few seconds";
  return (
    <section className="card" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "18px 20px" }}>
      <div>
        <div className="name">Live system</div>
        <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>{status}</div>
        {error && <div role="alert" style={{ fontSize: 13, color: "var(--red)", marginTop: 2 }}>{error}</div>}
      </div>
      <button className={running ? "pill stop" : "pill"} onClick={() => void press()} disabled={busy || running === null} style={{ padding: "10px 28px" }}>
        {running ? "Stop" : "Start"}
      </button>
    </section>
  );
}
