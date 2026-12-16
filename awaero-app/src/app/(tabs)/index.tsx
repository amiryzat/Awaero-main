import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import ApplianceControls from "@/components/ApplianceControls";
import CameraFeed from "@/components/CameraFeed";
import Pipeline from "@/components/Pipeline";
import LiveSwitch from "@/components/LiveSwitch";
import Reveal from "@/components/Reveal";
import ReplayBanner from "@/components/ReplayBanner";
import RoomStatus from "@/components/RoomStatus";
import { ago, decisionLabel } from "@/lib/state";
import { CARD_SHADOW, COLORS, themeFor } from "@/lib/theme";
import { useLive } from "@/lib/useLive";
import { useSystem } from "@/lib/useSystem";

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export default function Home() {
  const insets = useSafeAreaInsets();
  const { state, history, status, problem, current: cur } = useSystem();
  const live = useLive();
  // The button hears about a start or stop before the next status does, so the room
  // card follows the button. Replay has no live system to stop.
  const stopped = status === "ok" && live.running === false && state?.source !== "replay";
  const starting = status === "ok" && live.running === true && !cur;

  return (
    <Reveal>
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}
    >
      <Text style={styles.title}>Room</Text>

      <ReplayBanner state={state} />

      <LiveSwitch live={live} />

      {/* What the system reads, and the picture it reads it from. */}
      <View style={styles.room}>
        <RoomStatus current={stopped ? null : cur} problem={starting ? "Starting" : stopped ? "System not running" : problem} />
        {cur && state?.override?.active && (
          <Text style={styles.override}>
            Manual override active. Automatic control resumes in {mmss(state.override.expires_in_s)}.
          </Text>
        )}
        <CameraFeed on={status === "ok" && (live.running ?? !!state?.online)} stoppedAt={live.stoppedAt} />
      </View>

      <ApplianceControls />

      <Text style={styles.sectionTitle}>Pipeline</Text>
      <Pipeline />

      <Text style={styles.sectionTitle}>Recent decisions</Text>
      <View style={styles.card}>
        {history.length === 0 && <Text style={[styles.muted, { paddingVertical: 14 }]}>No decisions logged yet</Text>}
        {history.slice(0, 5).map((d, i) => (
          <View key={`${d.at}-${i}`} style={[styles.historyRow, i > 0 && styles.divider]}>
            <View style={[styles.historyDot, { backgroundColor: themeFor(d).dot }]} />
            <View style={{ flex: 1 }}>
              <Text style={styles.historyLabel}>{decisionLabel(d)}</Text>
              <Text style={styles.subtle}>
                {d.mode === "PASSIVE" ? `Profile ${d.profile}` : d.mode === "ACTIVE" ? "Gesture" : "Phone"}
              </Text>
            </View>
            <Text style={styles.muted}>{ago(d.at)}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
    </Reveal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, paddingBottom: 110, gap: 14, width: "100%", maxWidth: 520, alignSelf: "center" },

  title: { fontSize: 28, fontWeight: "800", color: COLORS.ink },

  room: { backgroundColor: COLORS.card, borderRadius: 20, padding: 16, gap: 14, ...CARD_SHADOW },
  override: { fontSize: 13, color: "#b45309", fontWeight: "600" },

  sectionTitle: { fontSize: 16, fontWeight: "700", color: "#334155", marginTop: 2, marginLeft: 4 },
  card: { backgroundColor: COLORS.card, borderRadius: 18, paddingHorizontal: 18, ...CARD_SHADOW },
  historyRow: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14 },
  divider: { borderTopWidth: 1, borderTopColor: COLORS.hairline },
  historyDot: { width: 14, height: 14, borderRadius: 7 },
  historyLabel: { fontSize: 16, fontWeight: "600", color: COLORS.ink },

  muted: { fontSize: 15, color: COLORS.muted },
  subtle: { fontSize: 13, color: COLORS.subtle, marginTop: 1 },
});
