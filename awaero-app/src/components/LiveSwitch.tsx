import { Pressable, StyleSheet, Text, View } from "react-native";
import { CARD_SHADOW, COLORS } from "@/lib/theme";
import type { useLive } from "@/lib/useLive";
import { useSystem } from "@/lib/useSystem";

// Start / Stop for live_system.py on the Mac. The state and the press come from useLive.
export default function LiveSwitch({ live: { running, busy, press } }: { live: ReturnType<typeof useLive> }) {
  const { state } = useSystem();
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
