import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Text, View, type StyleProp, type TextStyle } from "react-native";
import { useSeen } from "@/lib/useSeen";

// Same effect as the web dashboard: when it is scrolled into view it flickers random
// values for LOAD_MS, then lands on the exact number. Before that, and for live refreshes
// after it, it simply shows the real one.
const LOAD_MS = 950;

export default function AnimatedNumber({ value, suffix = "", decimals = 1, style }: { value: number; suffix?: string; decimals?: number; style?: StyleProp<TextStyle> }) {
  const [ref, seen] = useSeen(0.5);
  const [random, setRandom] = useState<number | null>(null); // null = show the real value
  const played = useRef(false);

  useEffect(() => {
    if (!seen) {
      played.current = false;
      return;
    }
    if (played.current) return;
    played.current = true;
    let id: ReturnType<typeof setInterval> | undefined;
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (!alive || reduce) return;
      const start = Date.now();
      id = setInterval(() => {
        if (Date.now() - start < LOAD_MS) return setRandom(Math.random() * 100);
        clearInterval(id);
        setRandom(null);
      }, 55);
    });
    return () => {
      alive = false;
      clearInterval(id);
      setRandom(null);
    };
  }, [seen]);

  return (
    <View ref={ref} collapsable={false}>
      <Text style={style}>{(random ?? value).toFixed(decimals)}{suffix}</Text>
    </View>
  );
}
