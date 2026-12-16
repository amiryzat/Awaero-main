import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { EASE_OUT } from "@/components/Reveal";
import { CARD_SHADOW, COLORS } from "@/lib/theme";
import { useReduceMotion } from "@/lib/useReduceMotion";

// One thing to record: a ring with the name beside it. The ring is both the
// colour key and the progress: it fills to the target with the count inside,
// and the count becomes a tick when the target is met.

const SIZE = 40;
const STROKE = 4;
const R = (SIZE - STROKE) / 2;
const LENGTH = 2 * Math.PI * R;
const ARing = Animated.createAnimatedComponent(Circle);

function Ring({ count, target, color }: { count: number | null; target: number; color: string }) {
  const reduced = useReduceMotion();
  const part = Math.min(1, (count ?? 0) / target);
  const done = part === 1;
  const [p] = useState(() => new Animated.Value(0));
  useEffect(() => {
    // Not the native driver: it cannot draw an SVG stroke. It runs once per recorded trial.
    const run = Animated.timing(p, { toValue: part, duration: reduced ? 0 : 600, easing: EASE_OUT, useNativeDriver: false });
    run.start();
    return () => run.stop();
  }, [part, p, reduced]);
  const closing = { inputRange: [0, 0.9, 1], extrapolate: "clamp" as const };
  return (
    <View style={styles.ring}>
      <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
        <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={COLORS.hairline} strokeWidth={STROKE} fill="none" />
        {part > 0 && (
          <ARing
            cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={color} strokeWidth={STROKE} fill="none" strokeLinecap="round"
            strokeDasharray={[LENGTH, LENGTH]}
            strokeDashoffset={p.interpolate({ inputRange: [0, 1], outputRange: [LENGTH, 0] })}
            transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          />
        )}
      </Svg>
      {done ? (
        <Animated.View style={{ opacity: p.interpolate({ ...closing, outputRange: [0, 0, 1] }), transform: [{ scale: p.interpolate({ ...closing, outputRange: [0.7, 0.7, 1] }) }] }}>
          <Ionicons name="checkmark" size={20} color={COLORS.ink} />
        </Animated.View>
      ) : (
        <Text style={styles.count} allowFontScaling={false}>{count ?? "-"}</Text>
      )}
    </View>
  );
}

export default function ProgressTile({ name, sub, count, target, color, disabled, action, onPress }: {
  name: string;
  sub: string;
  count: number | null; // null = not loaded, shown as "-", never as 0
  target: number;
  color: string;
  disabled: boolean;
  action: string; // what a tap does, for VoiceOver
  onPress: () => void;
}) {
  return (
    <Pressable
      style={({ pressed }) => [styles.tile, disabled && { opacity: 0.5 }, pressed && { opacity: 0.6 }]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityLabel={`${action}. ${count === null ? "Count not loaded" : `${count} of ${target} recorded`}`}
    >
      <Ring count={count} target={target} color={color} />
      {/* One line each, shrinking a little on a narrow phone, so every tile has the same height. */}
      <View style={styles.words}>
        <Text style={styles.name} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{name}</Text>
        <Text style={styles.sub} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{sub}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flexGrow: 1, flexBasis: "45%", flexDirection: "row", alignItems: "center", gap: 10,
    backgroundColor: COLORS.card, borderRadius: 20, paddingVertical: 16, paddingHorizontal: 12, ...CARD_SHADOW,
  },
  words: { flex: 1 },
  ring: { width: SIZE, height: SIZE, alignItems: "center", justifyContent: "center" },
  count: { fontSize: 15, fontWeight: "700", color: COLORS.ink, fontVariant: ["tabular-nums"] },
  name: { fontSize: 16, fontWeight: "600", color: COLORS.ink },
  sub: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
});
