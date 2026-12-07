import { useEffect, useState } from "react";

// Start / Stop for live_system.py on the Mac (state_server.py /live, PIN protected).
const PIN_KEY = "awaero_pin";

export default function LiveSwitch({ online }: { online: boolean }) {
  const [running, setRunning] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    const check = () =>
      fetch("/live", { cache: "no-store" })
        .then((r) => r.json())
        .then((b) => alive && setRunning(!!b.running))
        .catch(() => alive && setRunning(null));
    check();
    const id = setInterval(check, 2000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  async function press() {
    const pin = localStorage.getItem(PIN_KEY) ?? window.prompt("Enter the Mac's PIN")?.trim();
    if (!pin) return;
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/live", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: running ? "stop" : "start", pin }),
      });
      const body = await r.json();
      if (r.ok) {
        localStorage.setItem(PIN_KEY, pin);
        setRunning(body.running);
      } else {
        if (r.status === 403) localStorage.removeItem(PIN_KEY);
        setError(body.error);
      }
    } catch {
      setError("The Mac did not answer.");
    }
    setBusy(false);
  }

  const status =
    running === null ? "Cannot reach the Mac" : !running ? "Stopped" : online ? "Running" : "Starting, wait a few seconds";

  return (
    <section className="card" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: 16 }}>
      <div>
        <div style={{ fontWeight: 700 }}>Live system</div>
        <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>{status}</div>
        {error && <div role="alert" style={{ fontSize: 13, color: "var(--red)", marginTop: 2 }}>{error}</div>}
      </div>
      <button
        className="pill"
        onClick={press}
        disabled={busy || running === null}
        style={{
          background: running ? "var(--red)" : "var(--primary)",
          color: "#fafafa",
          padding: "10px 24px",
          fontWeight: 700,
          opacity: busy || running === null ? 0.5 : 1,
        }}
      >
        {running ? "Stop" : "Start"}
      </button>
    </section>
  );
}
