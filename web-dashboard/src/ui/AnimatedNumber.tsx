import { useEffect, useRef, useState } from "react";
import { useSeen } from "../lib/useSeen";

// Shared number scramble: the first time it is scrolled into view it flickers random
// values for LOAD_MS, then lands on the real number. Before that, and for live refreshes
// after it, it simply shows the real one. Used by the Stats headlines and the ring chart.
// Respects reduced motion (never scrambles).
const LOAD_MS = 950;

function reduceMotion(): boolean {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

export default function AnimatedNumber({
  value,
  suffix = "",
  decimals = 1,
}: {
  value: number;
  suffix?: string;
  decimals?: number;
}) {
  const [seenRef, seen] = useSeen<HTMLSpanElement>(0);
  const [display, setDisplay] = useState(value);
  const settled = useRef(true);
  const valueRef = useRef(value);
  valueRef.current = value;

  useEffect(() => {
    if (!seen || reduceMotion()) return;
    settled.current = false;
    setDisplay(Math.random() * 100);
    const start = performance.now();
    const id = setInterval(() => {
      if (performance.now() - start >= LOAD_MS) {
        clearInterval(id);
        settled.current = true;
        setDisplay(valueRef.current); // the exact, correct number
      } else {
        setDisplay(Math.random() * 100);
      }
    }, 55);
    return () => clearInterval(id);
  }, [seen]); // the scramble plays once per tab open

  useEffect(() => {
    if (settled.current) setDisplay(value); // live refreshes after settle, no re-scramble
  }, [value]);

  return (
    <span ref={seenRef}>
      {display.toFixed(decimals)}
      {suffix}
    </span>
  );
}
