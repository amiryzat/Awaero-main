import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { CARD_SHADOW, COLORS } from "@/lib/theme";
import { authHeaders, baseUrl, getJson, useSystem } from "@/lib/useSystem";

// Start / Stop for live_system.py on the Mac (state_server.py /live, PIN protected).
const PIN_KEY = "live_pin";

export default function LiveSwitch() {
  const { host, state } = useSystem();
  const [seen, setRunning] = useState<boolean | null>(null);
  const running = host ? seen : null; // no path to the Mac: unknown, never the old value
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!host) return;
    let alive = true;
    const check = () =>
      getJson<{ running: boolean }>("/live", host)
        .then((b) => alive && setRunning(!!b.running))
        .catch(() => alive && setRunning(null));
    check();
    const id = setInterval(check, 2000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [host]);

  async function send(pin: string) {
    setBusy(true);
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 5000); // a pulled cable must not leave the button dead
    try {
      // not sendJson: the server's own error text ("wrong PIN") is needed here
      const r = await fetch(baseUrl() + "/live", {
        method: "POST",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ action: running ? "stop" : "start", pin }),
        signal: ctl.signal,
      });
      const body = await r.json();
      if (r.ok) {
        await AsyncStorage.setItem(PIN_KEY, pin);
        setRunning(body.running);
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

  const off = busy || running === null;
  const status =
    running === null ? "Cannot reach the Mac" : !running ? "Stopped" : state?.online ? "Running" : "Starting, wait a few seconds";

  return (
    <View style={styles.card}>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>Live system</Text>
        <Text style={styles.status}>{status}</Text>
      </View>
      <Pressable
        onPress={press}
        disabled={off}
        accessibilityRole="button"
        style={({ pressed }) => [styles.button, running && styles.stop, (off || pressed) && { opacity: 0.5 }]}
      >
        <Text style={styles.buttonText}>{running ? "Stop" : "Start"}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: COLORS.card, borderRadius: 18, padding: 16, flexDirection: "row", alignItems: "center", gap: 12, ...CARD_SHADOW },
  title: { fontSize: 16, fontWeight: "700", color: COLORS.ink },
  status: { fontSize: 13, color: COLORS.subtle, marginTop: 2 },
  button: { backgroundColor: COLORS.ink, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 999 },
  stop: { backgroundColor: "#dc2626" },
  buttonText: { color: "#fafafa", fontSize: 15, fontWeight: "700" },
});
