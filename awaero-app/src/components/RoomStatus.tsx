import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import { ago, decisionLabel, type Decision, type Mode } from "@/lib/state";
import { COLORS, themeFor } from "@/lib/theme";
import { useReduceMotion } from "@/lib/useReduceMotion";

// Top line of the room card, and of Trials. With no decision it is an icon and the reason;
// with one it is the profile ring and the state. Both sit on the same circle, so
// starting the system morphs one into the other and stopping it plays back.

const MODE_LABELS: Record<Mode, string> = { PASSIVE: "Passive mode", ACTIVE: "Gesture mode", MANUAL: "Manual mode" };
// Away from Home there is no Start button, so say where it is.
export const startHint = (problem: string | null) => (problem === "System not running" ? "System not running. Press Start on Home." : problem);

const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);
const SIZE = 48;

export default function RoomStatus({ current, problem, idleIcon = "videocam-outline", idleName = "Live video" }: {
  current: Decision | null;
  problem: string | null;
  idleIcon?: keyof typeof Ionicons.glyphMap;
  idleName?: string;
}) {
  const live = !!current;
  // The last decision and the last reason stay just long enough to fade out.
  const [shown, setShown] = useState(current);
  if (current && current !== shown) setShown(current);
  const [reason, setReason] = useState(problem);
  if (problem && problem !== reason) setReason(problem);

  const reduced = useReduceMotion();

  // 0 = video icon, 1 = detection status. Transform and opacity only, on the native driver.
  const [p] = useState(() => new Animated.Value(live ? 1 : 0));
  useEffect(() => {
    const run = Animated.timing(p, { toValue: live ? 1 : 0, duration: 380, easing: EASE_IN_OUT, useNativeDriver: true });
    run.start();
    return () => run.stop(); // a quick stop after a start turns around from where it is
  }, [live, p]);

  const at = (from: number, to: number, a: number, b: number) =>
    p.interpolate({ inputRange: [from, to], outputRange: [a, b], extrapolate: "clamp" });
  // With Reduce Motion the movement goes flat but stays attached: taking a native
  // transform away leaves the view frozen at its last value.
  const scale = (from: number, to: number, a: number, b: number) => ({ transform: [{ scale: reduced ? at(from, to, 1, 1) : at(from, to, a, b) }] });
  const slide = (from: number, to: number, a: number, b: number) => ({ transform: [{ translateY: reduced ? at(from, to, 0, 0) : at(from, to, a, b) }] });
  const idleFade = at(0, 0.5, 1, 0);
  const liveFade = at(0.5, 1, 0, 1);

  const theme = themeFor(shown);
  const hidden = (off: boolean) => ({ accessibilityElementsHidden: off, importantForAccessibility: off ? "no-hide-descendants" as const : "auto" as const });

  return (
    <View style={styles.row}>
      <View style={styles.circle}>
        <Animated.View style={[styles.layer, styles.fill, { opacity: at(0.2, 0.9, 1, 0) }]} />
        <Animated.View style={[styles.layer, styles.ring, { borderColor: theme.dot, opacity: at(0.2, 0.9, 0, 1) }]} />
        <Animated.View style={[styles.layer, { opacity: idleFade }, scale(0, 0.5, 1, 0.7)]} {...hidden(true)}>
          <Ionicons name={idleIcon} size={22} color={COLORS.muted} />
        </Animated.View>
        <Animated.View style={[styles.layer, { opacity: liveFade }, scale(0.5, 1, 0.7, 1)]} {...hidden(!live)}>
          <Text allowFontScaling={false} style={[styles.letter, { color: theme.text }]}>{shown?.mode === "PASSIVE" ? shown.profile : "•"}</Text>
        </Animated.View>
      </View>

      {/* The visible text takes the space; the other lies over it while it fades. */}
      <View style={styles.texts}>
        <Animated.View style={[live && styles.over, { opacity: idleFade }, slide(0, 0.5, 0, -6)]} {...hidden(live)}>
          <Text style={styles.name}>{idleName}</Text>
          <Text style={styles.sub}>{reason}</Text>
        </Animated.View>
        <Animated.View style={[!live && styles.over, { opacity: liveFade }, slide(0.5, 1, 6, 0)]} {...hidden(!live)}>
          {shown && (
            <>
              <Text style={[styles.state, { color: theme.text }]}>{decisionLabel(shown)}</Text>
              <Text style={styles.sub}>{MODE_LABELS[shown.mode]} · updated {ago(shown.at)}</Text>
            </>
          )}
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 14 },
  circle: { width: SIZE, height: SIZE },
  layer: { position: "absolute", width: SIZE, height: SIZE, borderRadius: SIZE / 2, alignItems: "center", justifyContent: "center" },
  fill: { backgroundColor: COLORS.bg },
  ring: { borderWidth: 3 },
  letter: { fontSize: 20, fontWeight: "800" },
  texts: { flex: 1, minHeight: SIZE, justifyContent: "center" },
  over: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, justifyContent: "center" },
  name: { fontSize: 16, fontWeight: "600", color: COLORS.ink },
  state: { fontSize: 22, fontWeight: "800" },
  sub: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
});
