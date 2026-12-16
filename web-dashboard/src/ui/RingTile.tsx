import { useEffect, useState } from "react";

// One thing to record: a ring with the name beside it (the phone app's ProgressTile).
// The ring is the colour key and the progress: it fills to the target with the count
// inside, and the count becomes a tick when the target is met.
const SIZE = 44;
const STROKE = 4;

export default function RingTile({ name, sub, count, target, color, disabled, action, onClick }: {
  name: string;
  sub: string;
  count: number | null; // null = not loaded, shown as "-", never as 0
  target: number;
  color: string;
  disabled: boolean;
  action: string; // what a click does, for screen readers
  onClick: () => void;
}) {
  const [drawn, setDrawn] = useState(false);
  // Next frame, so the empty ring paints before it fills.
  useEffect(() => {
    const id = requestAnimationFrame(() => setDrawn(true));
    return () => cancelAnimationFrame(id);
  }, []);
  const share = Math.min(1, (count ?? 0) / target);
  return (
    <button
      type="button" className="card ring-tile" onClick={onClick} disabled={disabled}
      aria-label={`${action}. ${count === null ? "Count not loaded" : `${count} of ${target} recorded`}`}
    >
      <span className="ring">
        <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden>
          <circle cx={SIZE / 2} cy={SIZE / 2} r={(SIZE - STROKE) / 2} fill="none" stroke="var(--hairline)" strokeWidth={STROKE} />
          {share > 0 && (
            <circle
              className="ring-fill" cx={SIZE / 2} cy={SIZE / 2} r={(SIZE - STROKE) / 2} pathLength={100} fill="none" stroke={color}
              strokeWidth={STROKE} strokeLinecap="round" strokeDasharray="100 100"
              style={{ strokeDashoffset: drawn ? 100 - share * 100 : 100 }}
            />
          )}
        </svg>
        {share === 1 ? (
          <svg className="ring-tick" width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        ) : (
          <span className="ring-count">{count ?? "-"}</span>
        )}
      </span>
      <span style={{ minWidth: 0 }}>
        <span className="name" style={{ display: "block" }}>{name}</span>
        <span className="muted" style={{ display: "block", fontSize: 13, marginTop: 1 }}>{sub}</span>
      </span>
    </button>
  );
}
