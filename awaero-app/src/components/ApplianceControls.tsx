import Ionicons from "@expo/vector-icons/Ionicons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { Alert, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { APPLIANCE_KEYS, type Appliances } from "@/lib/state";
import DeviceCard from "@/components/DeviceCard";
import { COLORS, themeFor } from "@/lib/theme";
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

  // "Back to automatic" only does something when a switch is set by hand.
  const anyForced = !!cur && !!forced?.length;

  return (
    <>
      <View style={styles.titleRow}>
        <Text style={styles.title}>Appliances</Text>
        {anyForced && (
          <Pressable
            onPress={() => send("auto")}
            disabled={off}
            accessibilityRole="button"
            hitSlop={14}
            style={({ pressed }) => (off || pressed) && { opacity: 0.5 }}
          >
            <Text style={styles.auto}>Back to automatic</Text>
          </Pressable>
        )}
      </View>

      <View style={[styles.tiles, !cur && styles.dim]}>
        {APPLIANCE_KEYS.map((k) => {
          // Every decision row logs the full appliance vector (gesture rows
          // too, since the fused live_system.py), so the value shown is the
          // logged one. Unknown only when there is no trustworthy decision.
          const on = !!cur?.appliances[k];
          return (
            <DeviceCard
              key={k}
              style={styles.tile}
              icon={on ? APPLIANCE_UI[k].icon : (`${APPLIANCE_UI[k].icon}-outline` as keyof typeof Ionicons.glyphMap)}
              tint={on ? theme : undefined}
              name={APPLIANCE_UI[k].label}
              status={
                <>
                  {!cur ? "-" : on ? "On" : "Off"}
                  {cur && forced?.includes(k) && <Text style={styles.byYou}> · Set by you</Text>}
                </>
              }
              right={
                <Switch
                  accessibilityLabel={APPLIANCE_UI[k].label}
                  value={(pending?.key === k ? pending.on : cur?.appliances[k]) ?? false}
                  onValueChange={(on) => send(k, on)}
                  disabled={off}
                  trackColor={{ true: theme.dot }}
                  style={styles.switch}
                />
              }
            />
          );
        })}
      </View>

      <Text style={styles.hint}>
        {cur
          ? "A switch you set stays until you change it or the room empties."
          : "Start the live system to use the switches."}
      </Text>
    </>
  );
}

const styles = StyleSheet.create({
  dim: { opacity: 0.5 },
  titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 2, marginHorizontal: 4 },
  title: { fontSize: 16, fontWeight: "700", color: "#334155" },
  auto: { fontSize: 14, fontWeight: "600", color: "#15803d" },
  // Two columns. The fifth tile grows to fill the last row.
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: 14 },
  tile: { flexGrow: 1, flexBasis: "45%" },
  byYou: { fontWeight: "600", color: "#b45309" },
  // The native switch has no size prop. Scaling keeps its layout box, so pull it back to the edge.
  switch: { alignSelf: "center", transform: [{ scale: 0.8 }], marginRight: -6 },
  hint: { fontSize: 12, lineHeight: 17, color: COLORS.muted, marginHorizontal: 4, marginTop: -6 },
});
