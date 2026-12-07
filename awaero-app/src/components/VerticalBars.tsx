import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { EASE_OUT } from "@/components/Reveal";
import { COLORS } from "@/lib/theme";

// Vertical bar chart: faint grid, dashed 100% line, bars that fade toward the
// baseline, and a tooltip on the selected bar. Bars grow with scaleY from the
// bottom over LOAD_MS (same ease as the web's AnimatedBar), replayed when the tab
// is reopened. Tap a bar to select it. Percent by default; pass max and unit for
// anything else (`pct` then holds the raw value). The axis always starts at 0.
const LOAD_MS = 950;
const H = 150; // plot height
const TICKS = [1, 0.75, 0.5, 0.25, 0]; // fractions of max
const SLICES = 64; // stacked slices fake a vertical fade without a gradient library

export type Bar = { id: string; label: string; pct: number | null; note: string; color: string };

function Fade({ color, from }: { color: string; from: number }) {
  return (
    <View style={StyleSheet.absoluteFill}>
      {Array.from({ length: SLICES }, (_, i) => (
        <View key={i} style={{ flex: 1, backgroundColor: color, opacity: from * (1 - 0.94 * Math.pow(i / (SLICES - 1), 1.15)) }} />
      ))}
    </View>
  );
}

function Column({ bar, on, onPress, replay, shift, max, unit }: { bar: Bar; on: boolean; onPress: () => void; replay: number; shift: number; max: number; unit: string }) {
  const [grow] = useState(() => new Animated.Value(0));
  const frac = bar.pct === null ? 0 : Math.max(0, Math.min(1, bar.pct / max));
  useEffect(() => {
    grow.setValue(0);
    Animated.timing(grow, { toValue: frac, duration: LOAD_MS, easing: EASE_OUT, useNativeDriver: true }).start();
  }, [frac, replay, grow]);
  const rise = frac > 0 ? grow.interpolate({ inputRange: [0, frac], outputRange: [0, -frac * H] }) : 0;
  return (
    <Pressable style={styles.col} onPress={onPress} accessibilityLabel={`${bar.label} ${bar.pct ?? "no"}${unit} ${bar.note}`}>
      <View style={styles.plot}>
        {bar.pct === null ? (
          <View style={styles.stub} />
        ) : (
          <Animated.View style={[styles.bar, { transform: [{ scaleY: grow }], transformOrigin: "bottom" }]}>
            <Fade color={bar.color} from={on ? 1 : 0.62} />
          </Animated.View>
        )}
        {on && bar.pct !== null && (
          <Animated.View style={[styles.tipWrap, { transform: [{ translateY: rise }, { translateX: shift }] }]}>
            <View style={styles.tip}>
              <Text style={styles.tipText}>{bar.pct}{unit} · {bar.note}</Text>
            </View>
            <View style={styles.caret} />
          </Animated.View>
        )}
      </View>
      <Text style={[styles.label, on && styles.labelOn]} numberOfLines={1} adjustsFontSizeToFit>{bar.label}</Text>
    </Pressable>
  );
}

export default function VerticalBars({ bars, max = 100, unit = "%" }: { bars: Bar[]; max?: number; unit?: string }) {
  const [replay, setReplay] = useState(0);
  // Bump on every focus so the bars grow again when the tab is reopened.
  useFocusEffect(useCallback(() => setReplay((n) => n + 1), []));
  // Default selection: the tallest bar; tapping another moves it.
  const top = useMemo(() => bars.reduce((b, x, i) => ((x.pct ?? -1) > (bars[b].pct ?? -1) ? i : b), 0), [bars]);
  const [picked, setPicked] = useState<string | null>(null);
  const sel = bars.some((b) => b.id === picked) ? picked : bars[top]?.id;
  return (
    <View style={styles.wrap}>
      <View style={styles.axis}>
        {TICKS.map((t) => (
          <Text key={t} style={[styles.tick, { top: (1 - t) * H - 6 }]}>{t * max}</Text>
        ))}
      </View>
      <View style={styles.chart}>
        <View style={styles.grid} pointerEvents="none">
          {TICKS.map((t) => (
            <View key={t} style={[styles.line, t === 1 && styles.dashed, { top: (1 - t) * H }]} />
          ))}
          <View style={styles.vlines}>
            {bars.map((b) => <View key={b.id} style={styles.vline} />)}
          </View>
        </View>
        <View style={styles.row}>
          {bars.map((b, i) => (
            <Column key={b.id} bar={b} on={b.id === sel} onPress={() => setPicked(b.id)} replay={replay} max={max} unit={unit} shift={i === 0 ? 24 : i === bars.length - 1 ? -24 : 0} />
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: "row", marginTop: 34, paddingBottom: 2 },
  axis: { width: 28, height: H },
  tick: { position: "absolute", right: 6, fontSize: 10, color: COLORS.subtle },
  chart: { flex: 1 },
  grid: { position: "absolute", left: 0, right: 0, top: 0, height: H },
  line: { position: "absolute", left: 0, right: 0, height: 1, backgroundColor: "#eef0f4" },
  dashed: { backgroundColor: "transparent", borderTopWidth: 1, borderStyle: "dashed", borderColor: "#d8dce4", height: 0 },
  vlines: { flexDirection: "row", height: H },
  vline: { flex: 1, borderLeftWidth: 1, borderLeftColor: "#f3f4f7" },
  row: { flexDirection: "row" },
  col: { flex: 1, alignItems: "center" },
  plot: { height: H, width: "100%", alignItems: "center", justifyContent: "flex-end" },
  bar: { width: "68%", height: H, borderTopLeftRadius: 9, borderTopRightRadius: 9, overflow: "hidden" },
  stub: { width: "68%", height: 2, borderRadius: 1, backgroundColor: "#e3e6ec" },
  tipWrap: { position: "absolute", bottom: 0, alignItems: "center", width: 90 },
  tip: { backgroundColor: COLORS.ink, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4, marginBottom: -1 },
  tipText: { color: "#fff", fontSize: 11, fontWeight: "700" },
  caret: { width: 8, height: 8, backgroundColor: COLORS.ink, transform: [{ rotate: "45deg" }], marginTop: -5, marginBottom: 3 },
  label: { fontSize: 9, fontWeight: "600", color: COLORS.subtle, marginTop: 8, width: "100%", textAlign: "center" },
  labelOn: { color: COLORS.ink, fontWeight: "800" },
});
