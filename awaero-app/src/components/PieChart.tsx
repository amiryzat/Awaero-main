import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View, type GestureResponderEvent } from "react-native";
import Svg, { Circle } from "react-native-svg";
import AnimatedNumber from "@/components/AnimatedNumber";
import { COLORS } from "@/lib/theme";
import { useReduceMotion } from "@/lib/useReduceMotion";
import { useSeen } from "@/lib/useSeen";

// Share of a whole as a ring, the web dashboard's PieChart. It sweeps in clockwise when
// scrolled into view, and slices slide to new sizes when the data changes. Tap a slice or
// its row to single it out, tap again to let go. With nothing picked the middle shows the
// largest. Every value is also written in the list: thin slices are hard to judge by eye.
const SIZE = 160;
const THICK = 21;
const GROW = 6;
const R = (SIZE - THICK - GROW) / 2;
const ROUND = 2 * Math.PI * R;
const GAP = 2.5;
const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);

export type Slice = { id: string; label: string; value: number; pct: number; note: string; color: string };

// The numbers on their way to `target`, starting from wherever they are now. It re-renders
// per frame, which is fine for four circles: SVG strokes cannot use the native driver.
function useTween(target: number[], ms: number) {
  const key = target.join(",");
  const [now, setNow] = useState(target);
  const last = useRef(target);
  useEffect(() => {
    const from = last.current, to = key.split(",").map(Number);
    const p = new Animated.Value(0);
    p.addListener(({ value }) => {
      last.current = to.map((x, i) => from[i] + (x - from[i]) * value);
      setNow(last.current);
    });
    Animated.timing(p, { toValue: 1, duration: ms, easing: EASE_IN_OUT, useNativeDriver: false }).start();
    return () => {
      p.stopAnimation();
      p.removeAllListeners();
    };
  }, [key, ms]);
  return now;
}

export default function PieChart({ slices, name }: { slices: Slice[]; name: string }) {
  const reduced = useReduceMotion();
  const [ref, seen] = useSeen(0.5);
  const [picked, setPicked] = useState<string | null>(null);

  // Sizes come from the raw values: the printed percentages are rounded and can miss 100.
  const total = slices.reduce((a, s) => a + s.value, 0) || 1;
  const shares = useTween(slices.map((s) => s.value / total), reduced ? 0 : 600);
  const [sweep] = useTween([seen ? 1 : 0], seen && !reduced ? 950 : 0);
  const picks = useTween(slices.map((s) => (picked === s.id ? 1 : 0)), reduced ? 0 : 200);
  const [fade] = useTween([picked ? 1 : 0], reduced ? 0 : 200);

  const alone = slices.filter((s) => s.value > 0).length < 2;
  const shown = slices.find((s) => s.id === picked) ?? slices.reduce((b, s) => (s.value > b.value ? s : b));
  const toggle = (id: string | null) => setPicked((p) => (p === id ? null : id));

  // By angle, not by the drawn stroke: thin slices are easier to hit.
  const tap = (e: GestureResponderEvent) => {
    const x = e.nativeEvent.locationX - SIZE / 2, y = e.nativeEvent.locationY - SIZE / 2;
    const far = Math.hypot(x, y);
    if (far < R - THICK || far > R + THICK) return setPicked(null);
    const at = (Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1;
    let end = 0;
    toggle(slices.find((s) => (end += s.value / total) > at)?.id ?? null);
  };

  return (
    <View ref={ref} collapsable={false} style={styles.wrap}>
      <Pressable onPress={tap} style={styles.ring} accessibilityRole="image" accessibilityLabel={`${name}: ${slices.map((s) => `${s.label} ${s.pct} percent`).join(", ")}`}>
        <View pointerEvents="none">
          <Svg width={SIZE} height={SIZE}>
            <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke={COLORS.bg} strokeWidth={THICK} />
            {slices.map((s, i) => {
              const start = shares.slice(0, i).reduce((a, b) => a + b, 0);
              // The sweep uncovers the ring clockwise: show only the part it has passed.
              const part = Math.max(0, Math.min(shares[i], sweep - start));
              if (part <= 0.0005) return null;
              const gap = alone ? 0 : GAP;
              return (
                <Circle
                  key={s.id} cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke={s.color}
                  strokeWidth={THICK + GROW * picks[i]} opacity={1 - 0.65 * Math.max(0, fade - picks[i])}
                  strokeDasharray={[Math.max(part * ROUND - gap, 1), ROUND]} strokeDashoffset={-(start * ROUND + gap / 2)}
                  transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
                />
              );
            })}
          </Svg>
          {seen && (
            <View style={styles.middle}>
              <AnimatedNumber value={shown.pct} suffix="%" style={styles.big} />
              <Text style={styles.small} allowFontScaling={false}>{shown.label}</Text>
            </View>
          )}
        </View>
      </Pressable>
      <View style={styles.list}>
        {slices.map((s, i) => (
          <Pressable key={s.id} onPress={() => toggle(s.id)} accessibilityRole="button" accessibilityState={{ selected: picked === s.id }} style={[styles.row, { opacity: 1 - 0.55 * Math.max(0, fade - picks[i]) }]}>
            <View style={[styles.key, { backgroundColor: s.color }]} />
            <View style={{ flex: 1 }}>
              <Text style={styles.label} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{s.label}</Text>
              <Text style={styles.note}>{s.pct}% · {s.note}</Text>
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: "row", alignItems: "center", gap: 18, marginTop: 8 },
  ring: { width: SIZE, height: SIZE },
  middle: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  big: { fontSize: 24, fontWeight: "800", color: COLORS.ink, letterSpacing: -0.5 },
  small: { fontSize: 12, color: COLORS.muted, marginTop: 1 },
  list: { flex: 1, gap: 4 },
  row: { flexDirection: "row", gap: 10, paddingVertical: 5 },
  key: { width: 4, borderRadius: 2 },
  label: { fontSize: 14, fontWeight: "600", color: COLORS.ink },
  note: { fontSize: 12, color: COLORS.muted, marginTop: 1, fontVariant: ["tabular-nums"] },
});
