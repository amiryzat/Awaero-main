import { useEffect, useMemo, useState } from "react";

// Vertical bar chart for percentages (0 to 100): faint grid, dashed 100% line,
// bars that fade toward the baseline, and a tooltip on the selected bar. Bars
// grow with scaleY from the bottom, the same ease as AnimatedBar. Hover (or focus, or tap) a bar to
// select it; the tallest is selected when nothing is hovered. Mirrors awaero-app's VerticalBars.
const LOAD_MS = 950;
const H = 200;
const TICKS = [100, 75, 50, 25, 0];

export type Bar = { id: string; label: string; pct: number | null; note: string; color: string };

export default function VerticalBars({ bars }: { bars: Bar[] }) {
  const [grown, setGrown] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  // Defer to the next frame so the scaleY(0) start paints before it animates.
  useEffect(() => {
    const id = requestAnimationFrame(() => setGrown(true));
    return () => cancelAnimationFrame(id);
  }, []);
  const top = useMemo(() => bars.reduce((b, x, i) => ((x.pct ?? -1) > (bars[b].pct ?? -1) ? i : b), 0), [bars]);
  const sel = bars.some((b) => b.id === picked) ? picked : bars[top]?.id;

  return (
    <div style={{ display: "flex", marginTop: 44 }}>
      <div style={{ position: "relative", width: 34, height: H, flexShrink: 0 }}>
        {TICKS.map((t) => (
          <span key={t} className="muted" style={{ position: "absolute", right: 8, top: (1 - t / 100) * H - 8, fontSize: 12 }}>
            {t}
          </span>
        ))}
      </div>
      <div style={{ position: "relative", flex: 1, minWidth: 0 }}>
        <div aria-hidden style={{ position: "absolute", inset: `0 0 auto 0`, height: H, pointerEvents: "none" }}>
          {TICKS.map((t) => (
            <div
              key={t}
              style={{
                position: "absolute", left: 0, right: 0, top: (1 - t / 100) * H, height: 0,
                borderTop: t === 100 ? "1px dashed #d8dce4" : "1px solid #eef0f4",
              }}
            />
          ))}
          <div style={{ display: "flex", height: H }}>
            {bars.map((b) => (
              <div key={b.id} style={{ flex: 1, borderLeft: "1px solid #f3f4f7" }} />
            ))}
          </div>
        </div>

        <div style={{ position: "relative", display: "flex" }} onMouseLeave={() => setPicked(null)}>
          {bars.map((b) => {
            const on = b.id === sel;
            const frac = b.pct === null ? 0 : Math.max(0, Math.min(1, b.pct / 100));
            return (
              <button
                key={b.id}
                onMouseEnter={() => setPicked(b.id)}
                onFocus={() => setPicked(b.id)}
                onClick={() => setPicked(b.id)}
                aria-label={`${b.label}: ${b.pct === null ? "not yet measured" : `${b.pct} percent, ${b.note}`}`}
                style={{
                  flex: 1, minWidth: 0, border: "none", background: "none", padding: 0, font: "inherit",
                  cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center",
                }}
              >
                <div style={{ position: "relative", width: "100%", height: H, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
                  {b.pct === null ? (
                    <div style={{ width: "68%", height: 2, borderRadius: 1, background: "#e3e6ec" }} />
                  ) : (
                    <div
                      style={{
                        width: "68%", height: H, borderRadius: "12px 12px 0 0",
                        background: `linear-gradient(180deg, ${b.color} 0%, color-mix(in srgb, ${b.color} 6%, transparent) 100%)`,
                        opacity: on ? 1 : 0.62,
                        transformOrigin: "bottom",
                        transform: `scaleY(${grown ? frac : 0})`,
                        transition: `transform ${LOAD_MS}ms var(--ease-out), opacity 200ms var(--ease-out)`,
                      }}
                    />
                  )}
                  {on && b.pct !== null && (
                    <div
                      style={{
                        position: "absolute", left: "50%", bottom: (grown ? frac : 0) * H + 10,
                        transform: "translateX(-50%)", whiteSpace: "nowrap",
                        transition: `bottom ${LOAD_MS}ms var(--ease-out)`, pointerEvents: "none",
                      }}
                    >
                      <div style={{ background: "var(--navy)", color: "#fff", borderRadius: 10, padding: "4px 10px", fontSize: 12, fontWeight: 700 }}>
                        {b.pct}% · {b.note}
                      </div>
                      <div style={{ width: 8, height: 8, background: "var(--navy)", transform: "rotate(45deg)", margin: "-4px auto 0" }} />
                    </div>
                  )}
                </div>
                <span
                  title={b.label}
                  style={{
                    marginTop: 10, fontSize: 12, width: "100%", textAlign: "center", overflow: "hidden",
                    textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: on ? 800 : 600,
                    color: on ? "var(--navy)" : "var(--subtle)",
                  }}
                >
                  {b.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
