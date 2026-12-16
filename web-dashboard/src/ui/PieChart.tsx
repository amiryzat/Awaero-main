import { useEffect, useRef, useState, type MouseEvent } from "react";
import AnimatedNumber from "./AnimatedNumber";

// Share of a whole as a ring. It sweeps in clockwise when first seen, then slices slide to new
// sizes when the data changes. Hover, focus or tap a slice or its row to single it
// out: it thickens, the rest fade, and the middle shows it. With nothing picked the
// middle shows the largest. Every value is also written in the list, because thin
// slices and pale colours are hard to judge by eye.
const LOAD_MS = 950; // same as the bars on this page
const SIZE = 200;
const R = 78;
const THICK = 26;
const GAP = (3 / (2 * Math.PI * R)) * 100; // 3 px between slices, in percent of the ring

export type Slice = { id: string; label: string; value: number; pct: number; note: string; color: string };

export default function PieChart({ slices, name }: { slices: Slice[]; name: string }) {
  const [swept, setSwept] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const ring = useRef<HTMLDivElement>(null);
  // The card is far down the page: play when it is scrolled into view, not on load.
  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      setSwept(true);
      seen.disconnect();
    }, { threshold: 0.5 });
    if (ring.current) seen.observe(ring.current);
    return () => seen.disconnect();
  }, []);

  // Sizes come from the raw values: the printed percentages are rounded and can miss 100.
  const total = slices.reduce((a, s) => a + s.value, 0) || 1;
  let end = 0;
  const arcs = slices.map((s) => {
    const start = end;
    end += (s.value / total) * 100;
    return { ...s, start, share: end - start };
  });
  const alone = arcs.filter((a) => a.share > 0).length < 2;
  const shown = arcs.find((a) => a.id === picked) ?? arcs.reduce((b, a) => (a.share > b.share ? a : b));

  // By angle, not by the drawn stroke: easier to hit, and the gaps are not dead spots.
  const hover = (e: MouseEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width - 0.5) * SIZE;
    const y = ((e.clientY - box.top) / box.height - 0.5) * SIZE;
    const far = Math.hypot(x, y);
    if (far < R - THICK || far > R + THICK) return setPicked(null);
    const at = ((Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1) * 100;
    setPicked(arcs.find((a) => a.share > 0 && at >= a.start && at < a.start + a.share)?.id ?? null);
  };

  return (
    <div className="pie" onMouseLeave={() => setPicked(null)}>
      <div className="pie-ring" ref={ring}>
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          role="img"
          aria-label={`${name}: ${slices.map((s) => `${s.label} ${s.pct} percent`).join(", ")}`}
          onMouseMove={hover}
          onClick={hover}
        >
          {/* Drawn in the rotated group's own space, so it starts at the top with the slices. The
              explicit box is needed: the default one ignores strokes and cut the thick slice. */}
          <mask id="pie-sweep" maskUnits="userSpaceOnUse" x={0} y={0} width={SIZE} height={SIZE}>
            <circle
              className="pie-sweep" cx={SIZE / 2} cy={SIZE / 2} r={R} pathLength={100} fill="none" stroke="#fff" strokeWidth={THICK + 16}
              style={{ strokeDasharray: "100 100", strokeDashoffset: swept ? 0 : 100, transition: `stroke-dashoffset ${LOAD_MS}ms var(--ease-in-out)` }}
            />
          </mask>
          <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke="var(--bg)" strokeWidth={THICK} />
          <g mask="url(#pie-sweep)" transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}>
            {arcs.map((a) => (
              <circle
                key={a.id} className="pie-slice" cx={SIZE / 2} cy={SIZE / 2} r={R} pathLength={100} fill="none" stroke={a.color}
                style={{
                  // A slice thinner than the gap still shows as a sliver; an empty one not at all.
                  strokeDasharray: `${a.share === 0 ? 0 : alone ? 100 : Math.max(a.share - GAP, 0.4)} 100`,
                  strokeDashoffset: -(a.start + (alone ? 0 : GAP / 2)),
                  strokeWidth: a.share === 0 ? 0 : picked === a.id ? THICK + 8 : THICK,
                  opacity: picked && picked !== a.id ? 0.35 : 1,
                }}
              />
            ))}
          </g>
        </svg>
        <div className="pie-middle" aria-hidden>
          {swept && (
            <>
              <span className="display" style={{ fontSize: 30, lineHeight: 1.1 }}><AnimatedNumber value={shown.pct} suffix="%" /></span>
              <span className="muted" style={{ fontSize: 13 }}>{shown.label}</span>
            </>
          )}
        </div>
      </div>

      <div className="pie-list">
        {arcs.map((a) => (
          <button
            key={a.id} type="button" className="pie-row"
            onMouseEnter={() => setPicked(a.id)} onFocus={() => setPicked(a.id)} onBlur={() => setPicked(null)} onClick={() => setPicked(a.id)}
            style={{ opacity: picked && picked !== a.id ? 0.45 : 1 }}
          >
            <span className="pie-key" style={{ background: a.color }} />
            <span>
              <span style={{ display: "block", fontWeight: 600, fontSize: 14 }}>{a.label}</span>
              <span className="muted" style={{ fontSize: 13, fontVariantNumeric: "tabular-nums" }}>{a.pct}% · {a.note}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
