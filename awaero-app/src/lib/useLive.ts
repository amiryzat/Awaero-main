import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState } from "react";
import { Alert } from "react-native";
import { authHeaders, baseUrl, getJson, useSystem } from "@/lib/useSystem";

// Is live_system.py running, and the Start / Stop press (state_server.py /live, PIN
// protected). One copy for Home, so the button, the status line and the camera
// change together the moment Stop is pressed.
const PIN_KEY = "live_pin";
const SHUTDOWN_MS = 6000; // after Stop the process can still show as running while it closes

export function useLive() {
  const { host, state } = useSystem();
  const [seen, setRunning] = useState<boolean | null>(null);
  // Stopped from the Mac or the web: /state says offline before the next /live check.
  // Online then offline is a stop, never a start.
  const online = state ? state.online : null;
  const [wasOnline, setWasOnline] = useState(online);
  if (online !== null && online !== wasOnline) {
    setWasOnline(online);
    if (!online) setRunning(false);
  }
  const running = host ? seen : null; // no path to the Mac: unknown, never the old value
  const [busy, setBusy] = useState(false);
  const [stoppedAt, setStoppedAt] = useState(0);
  const commands = useRef(0);      // an answer asked for before the last press is out of date
  const closingUntil = useRef(0);

  useEffect(() => {
    if (!host) return;
    let alive = true;
    const check = () => {
      const asked = commands.current;
      getJson<{ running: boolean }>("/live", host)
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
  }, [host]);

  async function send(pin: string) {
    setBusy(true);
    const action = running ? "stop" : "start";
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 5000); // a pulled cable must not leave the button dead
    try {
      // not sendJson: the server's own error text ("wrong PIN") is needed here
      const r = await fetch(baseUrl() + "/live", {
        method: "POST",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ action, pin }),
        signal: ctl.signal,
      });
      const body = await r.json();
      if (r.ok) {
        commands.current++;
        if (action === "stop") setStoppedAt(Date.now());
        closingUntil.current = action === "stop" ? Date.now() + SHUTDOWN_MS : 0;
        setRunning(body.running);
        await AsyncStorage.setItem(PIN_KEY, pin);
      } else {
        if (r.status === 403) await AsyncStorage.removeItem(PIN_KEY);
        Alert.alert("Not done", body.error);
      }
    } catch {
      Alert.alert("Not done", "The Mac did not answer.");
    }
    clearTimeout(timer);
    setBusy(false);
  }

  async function press() {
    const saved = await AsyncStorage.getItem(PIN_KEY);
    if (saved) return send(saved);
    // ponytail: Alert.prompt is iOS only; this app only ships to the iPhone
    Alert.prompt("Enter the Mac's PIN", undefined, (pin) => pin && send(pin.trim()), "secure-text", "", "number-pad");
  }

  return { running, busy, press, stoppedAt };
}
