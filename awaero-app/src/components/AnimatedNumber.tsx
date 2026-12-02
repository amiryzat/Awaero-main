import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo } from "react-native";

// Same effect as the web dashboard: flicker random values for LOAD_MS on mount,
// then land on the exact number. Live refreshes after that update it directly.
const LOAD_MS = 950;

export default function AnimatedNumber({ value, suffix = "", decimals = 1 }: { value: number; suffix?: string; decimals?: number }) {
  const [display, setDisplay] = useState(() => Math.random() * 100);
  const settled = useRef(false);
  const valueRef = useRef(value);

  useEffect(() => {
    let id: ReturnType<typeof setInterval> | undefined;
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (!alive) return;
      if (reduce) {
        settled.current = true;
        setDisplay(valueRef.current);
        return;
      }
      const start = Date.now();
      id = setInterval(() => {
        if (Date.now() - start >= LOAD_MS) {
          clearInterval(id);
          settled.current = true;
          setDisplay(valueRef.current); // the exact, correct number
        } else setDisplay(Math.random() * 100);
      }, 55);
    });
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  useEffect(() => {
    valueRef.current = value;
    if (settled.current) setDisplay(value);
  }, [value]);

  return <>{display.toFixed(decimals)}{suffix}</>;
}
