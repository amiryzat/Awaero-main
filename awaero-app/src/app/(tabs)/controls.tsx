import Ionicons from "@expo/vector-icons/Ionicons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Reveal from "@/components/Reveal";
import ReplayBanner from "@/components/ReplayBanner";
import { APPLIANCE_KEYS, type Appliances } from "@/lib/state";
import { shrinkOnScroll } from "@/lib/tabBarScroll";
import { CARD_SHADOW, COLORS } from "@/lib/theme";
import { authHeaders, baseUrl, getJson, useSystem } from "@/lib/useSystem";

const ROWS: Record<keyof Appliances, { label: string; icon: keyof typeof Ionicons.glyphMap }> = {
  light: { label: "Light", icon: "bulb-outline" },
  fan: { label: "Fan", icon: "aperture-outline" },
  tv: { label: "TV", icon: "tv-outline" },
  lamp: { label: "Desk lamp", icon: "flashlight-outline" },
  ac: { label: "AC", icon: "snow-outline" },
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

export default function Controls() {
  const insets = useSafeAreaInsets();
  const { host, state, current: cur } = useSystem();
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
    <Reveal>
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}
      {...shrinkOnScroll}
    >
      <Text style={styles.title}>Controls</Text>
      <ReplayBanner state={state} />
      <Text style={styles.subtitle}>
        {cur
          ? "A switch you set stays until you change it or the room empties."
          : "Start the live system to use the switches."}
      </Text>

      <View style={styles.card}>
        {APPLIANCE_KEYS.map((k, i) => (
          <View key={k} style={[styles.toggleRow, i > 0 && styles.divider]}>
            <Ionicons name={ROWS[k].icon} size={22} color={COLORS.muted} />
            <View style={{ flex: 1 }}>
              <Text style={styles.toggleLabel}>{ROWS[k].label}</Text>
              {cur && forced && (
                <Text style={[styles.source, forced.includes(k) && styles.byYou]}>
                  {forced.includes(k) ? "Set by you" : "Automatic"}
                </Text>
              )}
            </View>
            <Switch
              accessibilityLabel={ROWS[k].label}
              value={(pending?.key === k ? pending.on : cur?.appliances[k]) ?? false}
              onValueChange={(on) => send(k, on)}
              disabled={off}
              trackColor={{ true: "#86efac" }}
            />
          </View>
        ))}
      </View>

      <Pressable
        onPress={() => send("auto")}
        disabled={off}
        accessibilityRole="button"
        style={({ pressed }) => [styles.auto, (off || pressed) && { opacity: 0.5 }]}
      >
        <Text style={styles.autoText}>Back to automatic</Text>
      </Pressable>
    </ScrollView>
    </Reveal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, paddingBottom: 110, gap: 14, width: "100%", maxWidth: 520, alignSelf: "center" },
  title: { fontSize: 28, fontWeight: "800", color: COLORS.ink },
  subtitle: { fontSize: 15, color: COLORS.muted },

  card: { backgroundColor: COLORS.card, borderRadius: 18, paddingHorizontal: 18, ...CARD_SHADOW },
  toggleRow: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 16 },
  divider: { borderTopWidth: 1, borderTopColor: COLORS.hairline },
  toggleLabel: { fontSize: 17, fontWeight: "600", color: COLORS.ink },
  source: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  byYou: { color: "#b45309", fontWeight: "600" },
  auto: { backgroundColor: COLORS.ink, paddingVertical: 14, borderRadius: 999, alignItems: "center" },
  autoText: { color: "#fafafa", fontSize: 15, fontWeight: "700" },
});
