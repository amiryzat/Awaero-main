import { useEffect, useId, useRef, useState } from "react";
import { useSeen } from "../lib/useSeen";

// Line chart for a few series on one axis: hairline grid, muted tick labels, a
// soft fade under each line, and a square marker where each line ends. Lines
// draw in left to right over LOAD_MS when scrolled into view, with the same ease as the bars. Mirrors
// awaero-app's LineChart. A series may `start` part-way along, which leaves a gap
// between periods; `labels` names the x positions and dots each point.
const LOAD_MS = 950;
const H = 170, L = 32, R = 14, T = 10, B = 22; // fixed height; width follows the card

export type Series = { label: string; color: string; values: number[]; start?: number };

function niceStep(max: number) {
  return [1, 2, 5, 10, 20, 50].find((s) => max / s <= 5) ?? 100;
}

export default function LineChart({ series, unit, xLabel, labels }: { series: Series[]; unit: string; xLabel: string; labels?: string[] }) {
  const id = useId().replace(/:/g, "");
  const [seenRef, grown] = useSeen<HTMLDivElement>();
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  const n = Math.max(...series.map((s) => (s.start ?? 0) + s.values.length));
  const max = Math.max(...series.flatMap((s) => s.values), 1);
  const step = niceStep(max);
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);
  const x = (i: number) => L + (n > 1 ? (i * (W - L - R)) / (n - 1) : 0);
  const y = (v: number) => T + (1 - v / top) * (H - T - B);
  // With names, label where each period starts (and the last point), not every third.
  const xTicks = (labels ? [...series.map((s) => s.start ?? 0), n - 1] : [0, Math.round((n - 1) / 3), Math.round(((n - 1) * 2) / 3), n - 1]).filter((v, i, a) => a.indexOf(v) === i);
  const ease = `${LOAD_MS}ms var(--ease-out)`;

  return (
    <div ref={seenRef} style={{ minHeight: H }}>
    <div ref={box} style={{ width: "100%" }}>
    {W > 0 && <svg width={W} height={H} role="img" aria-label={`${series.map((s) => s.label).join(" and ")} ${unit} per ${xLabel}`}>
      <defs>
        {series.map((s, k) => (
          <linearGradient key={k} id={`${id}g${k}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={s.color} stopOpacity="0.28" />
            <stop offset="1" stopColor={s.color} stopOpacity="0" />
          </linearGradient>
        ))}
      </defs>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#d8dce4" : "#eef0f4"} />
          <text x={L - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--subtle)">{t}</text>
        </g>
      ))}
      {xTicks.map((i) => (
        <text key={i} x={x(i)} y={H - 6} textAnchor={labels && i === n - 1 ? "end" : labels && i === 0 ? "start" : "middle"} fontSize="11" fill="var(--subtle)">{labels?.[i] ?? i + 1}</text>
      ))}
      <text x={W - R} y={T - 2} textAnchor="end" fontSize="11" fill="var(--subtle)">{unit}</text>
      {series.map((s, k) => {
        const at = (i: number) => x((s.start ?? 0) + i);
        const pts = s.values.map((v, i) => `${at(i)},${y(v)}`);
        const line = `M${pts.join(" L")}`;
        const area = `${line} L${at(s.values.length - 1)},${y(0)} L${at(0)},${y(0)} Z`;
        const lastX = at(s.values.length - 1), lastY = y(s.values[s.values.length - 1]);
        return (
          <g key={k}>
            <path d={area} fill={`url(#${id}g${k})`} style={{ opacity: grown ? 1 : 0, transition: `opacity ${ease}` }} />
            <path
              d={line} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"
              pathLength={1} strokeDasharray={1} strokeDashoffset={grown ? 0 : 1}
              style={{ transition: `stroke-dashoffset ${ease}` }}
            />
            {labels && s.values.map((v, i) => (
              <circle key={i} cx={at(i)} cy={y(v)} r="3" fill={s.color}>
                <title>{`${labels[(s.start ?? 0) + i]}: ${v} ${unit}`}</title>
              </circle>
            ))}
            <rect x={lastX - 5} y={lastY - 5} width="10" height="10" rx="2" fill={s.color}
              style={{ opacity: grown ? 1 : 0, transition: `opacity 200ms var(--ease-out) ${LOAD_MS}ms` }} />
          </g>
        );
      })}
    </svg>}
    </div>
    </div>
  );
}
