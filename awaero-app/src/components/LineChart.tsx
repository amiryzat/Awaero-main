import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Animated, View } from "react-native";
import Svg, { Defs, G, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from "react-native-svg";
import { EASE_OUT } from "@/components/Reveal";
import { COLORS } from "@/lib/theme";

// Line chart for a few series: hairline grid, muted tick labels, a soft fade
// under each line, and a square marker where each line ends. Lines draw in left
// to right over LOAD_MS (same ease as the bars), replayed when the tab opens.
// Mirrors the web dashboard's LineChart.
const LOAD_MS = 950;
const H = 150, L = 30, R = 12, T = 10, B = 22;

export type Series = { label: string; color: string; values: number[] };

const APath = Animated.createAnimatedComponent(Path);
const ARect = Animated.createAnimatedComponent(Rect);

function niceStep(max: number) {
  return [1, 2, 5, 10, 20, 50].find((s) => max / s <= 5) ?? 100;
}

export default function LineChart({ series }: { series: Series[] }) {
  const [w, setW] = useState(0);
  const [p] = useState(() => new Animated.Value(0));
  useFocusEffect(
    useCallback(() => {
      p.setValue(0);
      Animated.timing(p, { toValue: 1, duration: LOAD_MS, easing: EASE_OUT, useNativeDriver: false }).start();
    }, [p]),
  );
  const n = Math.max(...series.map((s) => s.values.length));
  const max = Math.max(...series.flatMap((s) => s.values), 1);
  const step = niceStep(max);
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);
  const x = (i: number) => L + (n > 1 ? (i * (w - L - R)) / (n - 1) : 0);
  const y = (v: number) => T + (1 - v / top) * (H - T - B);
  const xTicks = [0, Math.round((n - 1) / 3), Math.round(((n - 1) * 2) / 3), n - 1].filter((v, i, a) => a.indexOf(v) === i);
  const fade = p.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });
  const markerFade = p.interpolate({ inputRange: [0, 0.9, 1], outputRange: [0, 0, 1] });

  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 && (
        <Svg width={w} height={H}>
          <Defs>
            {series.map((s, k) => (
              <LinearGradient key={k} id={`g${k}`} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={s.color} stopOpacity="0.28" />
                <Stop offset="1" stopColor={s.color} stopOpacity="0" />
              </LinearGradient>
            ))}
          </Defs>
          {ticks.map((t) => (
            <G key={t}>
              <Line x1={L} x2={w - R} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#d8dce4" : "#eef0f4"} strokeWidth={1} />
              <SvgText x={L - 6} y={y(t) + 4} textAnchor="end" fontSize="10" fill={COLORS.subtle}>{t}</SvgText>
            </G>
          ))}
          {xTicks.map((i) => (
            <SvgText key={i} x={x(i)} y={H - 6} textAnchor="middle" fontSize="10" fill={COLORS.subtle}>{i + 1}</SvgText>
          ))}
          {series.map((s, k) => {
            const pts = s.values.map((v, i) => [x(i), y(v)] as const);
            const line = `M${pts.map(([a, b]) => `${a},${b}`).join(" L")}`;
            const area = `${line} L${x(s.values.length - 1)},${y(0)} L${x(0)},${y(0)} Z`;
            const len = pts.reduce((acc, [a, b], i) => (i ? acc + Math.hypot(a - pts[i - 1][0], b - pts[i - 1][1]) : 0), 0);
            const [lx, ly] = pts[pts.length - 1];
            return (
              <G key={k}>
                <APath d={area} fill={`url(#g${k})`} opacity={fade} />
                <APath
                  d={line} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round"
                  strokeDasharray={[len, len]} strokeDashoffset={p.interpolate({ inputRange: [0, 1], outputRange: [len, 0] })}
                />
                <ARect x={lx - 5} y={ly - 5} width={10} height={10} rx={2} fill={s.color} opacity={markerFade} />
              </G>
            );
          })}
        </Svg>
      )}
    </View>
  );
}

