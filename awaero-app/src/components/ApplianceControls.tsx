import Ionicons from "@expo/vector-icons/Ionicons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { Alert, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { APPLIANCE_KEYS, type Appliances } from "@/lib/state";
import { CARD_SHADOW, COLORS, themeFor } from "@/lib/theme";
import { authHeaders, baseUrl, getJson, useSystem } from "@/lib/useSystem";

const APPLIANCE_UI: Record<keyof Appliances, { label: string; icon: keyof typeof Ionicons.glyphMap }> = {
  light: { label: "Light", icon: "bulb" },
  fan: { label: "Fan", icon: "aperture" },
  tv: { label: "TV", icon: "tv" },
  lamp: { label: "Desk lamp", icon: "flashlight" },
  ac: { label: "AC", icon: "snow" },
};

// Same saved PIN as the Start / Stop button (LiveSwitch).
const PIN_KEY = "live_pin";

// ponytail: Alert.prompt is iOS only; this app only ships to the iPhone
const askPin = () =>
  new Promise<string | null>((resolve) =>
    Alert.prompt(
      "Enter the Mac's PIN",
      undefined,
      [
        { text: "Cancel", style: "cancel", onPress: () => resolve(null) },
        { text: "OK", onPress: (pin?: string) => resolve(pin?.trim() || null) },
      ],
      "secure-text",
      "",
      "number-pad",
    ),
  );

// POST /override. True when the live system confirmed it applied the command.
async function sendOverride(appliance: keyof Appliances | "auto", on?: boolean) {
  const pin = (await AsyncStorage.getItem(PIN_KEY)) ?? (await askPin());
  if (!pin) return false;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 5000);
  try {
    // not sendJson: the server's own error text ("The room is empty") is needed here
    const r = await fetch(baseUrl() + "/override", {
      method: "POST",
      headers: { ...authHeaders(), "Content-Type": "application/json" },
      body: JSON.stringify({ appliance, on, pin }),
      signal: ctl.signal,
    });
    const body = await r.json();
    if (r.ok) {
      await AsyncStorage.setItem(PIN_KEY, pin);
      return true;
    }
    if (r.status === 403) await AsyncStorage.removeItem(PIN_KEY);
    Alert.alert("Not done", body.error);
  } catch {
    Alert.alert("Not done", "The Mac did not answer.");
  } finally {
    clearTimeout(timer);
  }
  return false;
}

export default function ApplianceControls() {
  const { host, current: cur } = useSystem();
  const theme = themeFor(cur);
  // Which appliances are set by hand (GET /override). null = unknown, so no label.
  const [forced, setForced] = useState<string[] | null>(null);
  useEffect(() => {
    if (!host) return;
    let alive = true;
    const check = () =>
      getJson<{ forced: string[] | null }>("/override", host)
        .then((b) => alive && setForced(b.forced))
        .catch(() => alive && setForced(null));
    check();
    const id = setInterval(check, 1500);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [host]);
  // The tapped position is shown until the next poll brings the real state back.
  const [pending, setPending] = useState<{ key: keyof Appliances | "auto"; on?: boolean } | null>(null);

  async function send(key: keyof Appliances | "auto", on?: boolean) {
    setPending({ key, on });
    if (await sendOverride(key, on)) await new Promise((r) => setTimeout(r, 1200));
    setPending(null);
  }
  const off = !cur || pending !== null;

  return (
    <>
      <Text style={styles.subtitle}>
        {cur
          ? "A switch you set stays until you change it or the room empties."
          : "Start the live system to use the switches."}
      </Text>

      <View style={[styles.tiles, !cur && styles.dim]}>
        {APPLIANCE_KEYS.map((k) => {
          // Every decision row logs the full appliance vector (gesture rows
          // too, since the fused live_system.py), so the value shown is the
          // logged one. Unknown only when there is no trustworthy decision.
          const unknown = !cur;
          const on = !unknown && !!cur.appliances[k];
          return (
            <View key={k} style={[styles.tile, on && { backgroundColor: theme.tint }]}>
              <View style={styles.tileControls}>
                <Ionicons
                  name={on ? APPLIANCE_UI[k].icon : (`${APPLIANCE_UI[k].icon}-outline` as keyof typeof Ionicons.glyphMap)}
                  size={26}
                  color={on ? theme.text : COLORS.subtle}
                />
                <Switch
                  accessibilityLabel={APPLIANCE_UI[k].label}
                  value={(pending?.key === k ? pending.on : cur?.appliances[k]) ?? false}
                  onValueChange={(on) => send(k, on)}
                  disabled={off}
                  trackColor={{ true: "#86efac" }}
                />
              </View>
              <Text style={styles.tileLabel}>{APPLIANCE_UI[k].label}</Text>
              <Text style={[styles.tileState, on && { color: theme.text }]}>
                {unknown ? "-" : on ? "On" : "Off"}
              </Text>
              {cur && forced && (
                <Text style={[styles.source, forced.includes(k) && styles.byYou]}>
                  {forced.includes(k) ? "Set by you" : "Automatic"}
                </Text>
              )}
            </View>
          );
        })}
      </View>

      <Pressable
        onPress={() => send("auto")}
        disabled={off}
        accessibilityRole="button"
        style={({ pressed }) => [styles.auto, (off || pressed) && { opacity: 0.5 }]}
      >
        <Text style={styles.autoText}>Back to automatic</Text>
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  subtitle: { fontSize: 15, color: COLORS.muted },
  dim: { opacity: 0.5 },
  tileControls: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  // Five tiles: a row of three, then a row of two.
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  tile: {
    flexGrow: 1,
    flexBasis: "28%",
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 10,
    gap: 4,
    ...CARD_SHADOW,
  },
  tileLabel: { fontSize: 15, fontWeight: "600", color: COLORS.ink, marginTop: 6 },
  tileState: { fontSize: 13, color: COLORS.subtle },

  source: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  byYou: { color: "#b45309", fontWeight: "600" },
  auto: { backgroundColor: COLORS.ink, paddingVertical: 14, borderRadius: 999, alignItems: "center" },
  autoText: { color: "#fafafa", fontSize: 15, fontWeight: "700" },
});
