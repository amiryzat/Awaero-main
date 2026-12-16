import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { SystemState } from "./types";

// Is live_system.py running, and the Start / Stop press (state_server.py /live, PIN
// protected). One copy for Home, so the button, the status line, the camera and the
// switches change together the moment Stop is pressed. The phone app's useLive, for the web.
const PIN_KEY = "awaero_pin";
const STARTUP_MS = 10000;
const SHUTDOWN_MS = 6000; // after Stop the process can still show as running while it closes

export function useLive(state: SystemState | null) {
  const [running, setRunning] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [stoppedAt, setStoppedAt] = useState(0);
  const commands = useRef(0);      // an answer asked for before the last press is out of date
  const closingUntil = useRef(0);

  // Stopped from the phone or the Mac: /state says offline before the next /live check.
  // Online then offline is a stop, never a start. Unless Start was just pressed: then it
  // is the previous run going offline late.
  const online = state ? state.online : null;
  const wasOnline = useRef(online);
  const startedAt = useRef(0);
  useLayoutEffect(() => {
    if (online === null) return;
    if (wasOnline.current && !online && Date.now() - startedAt.current > STARTUP_MS) setRunning(false);
    wasOnline.current = online;
  }, [online]);

  useEffect(() => {
    let alive = true;
    const check = () => {
      const asked = commands.current;
      fetch("/live", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((b) => {
          if (!alive || asked !== commands.current) return;
          if (b.running && Date.now() < closingUntil.current) return;
          setRunning(!!b.running);
        })
        .catch(() => alive && setRunning(null));
    };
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
    const action = running ? "stop" : "start";
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/live", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, pin }),
      });
      const body = await r.json();
      if (r.ok) {
        commands.current++;
        if (action === "stop") setStoppedAt(Date.now());
        else startedAt.current = Date.now();
        closingUntil.current = action === "stop" ? Date.now() + SHUTDOWN_MS : 0;
        setRunning(body.running);
        localStorage.setItem(PIN_KEY, pin);
      } else {
        if (r.status === 403) localStorage.removeItem(PIN_KEY);
        setError(body.error);
      }
    } catch {
      setError("The Mac did not answer.");
    }
    setBusy(false);
  }

  return { running, busy, error, press, stoppedAt };
}
