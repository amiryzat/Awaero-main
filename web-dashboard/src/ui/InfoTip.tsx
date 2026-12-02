import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { INFO, type InfoId } from "../lib/info";

// A small "i" button that opens a plain-language explanation of its card.
// Text lives in lib/info.ts. `extra` is optional content shown under the text.
export default function InfoTip({ id, extra }: { id: InfoId; extra?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const info = INFO[id];

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); setOpen(true); }}
        aria-label={`About: ${info.title}`}
        style={{
          width: 24, height: 24, padding: 0, borderRadius: "50%", border: "1px solid var(--hairline)",
          background: "var(--card)", color: "var(--slate)", cursor: "pointer", display: "inline-grid",
          placeItems: "center", flexShrink: 0, verticalAlign: "middle",
        }}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <circle cx="12" cy="12" r="9.5" /><path d="M12 11v5.5" /><path d="M12 7.6v.01" />
        </svg>
      </button>
      {open && createPortal(
        <div
          onClick={() => setOpen(false)}
          style={{
            position: "fixed", inset: 0, zIndex: 100, background: "rgba(10,10,10,0.18)",
            backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)",
            display: "flex", alignItems: "center", justifyContent: "center", padding: 16,
          }}
        >
          <div
            role="dialog"
            aria-label={info.title}
            className="card fade-in"
            onClick={(e) => e.stopPropagation()}
            style={{ width: "100%", maxWidth: 460, maxHeight: "82vh", overflow: "auto", padding: 24, boxShadow: "0 16px 48px rgba(18,28,48,0.20)" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 12 }}>
              <h3 style={{ fontSize: 18 }}>{info.title}</h3>
              <button className="pill" onClick={() => setOpen(false)} aria-label="Close" style={{ padding: "4px 12px", fontSize: 16, lineHeight: 1 }}>×</button>
            </div>
            {info.text.map((p, i) => (
              <p key={i} style={{ fontSize: 15, lineHeight: 1.6, margin: "0 0 10px", color: "var(--ink-soft)" }}>{p}</p>
            ))}
            {extra}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}

// Card heading with its info button on the right.
export function CardTitle({ title, id, extra }: { title: string; id: InfoId; extra?: ReactNode }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
      <h3 style={{ fontSize: 16 }}>{title}</h3>
      <InfoTip id={id} extra={extra} />
    </div>
  );
}

// Small uppercase section label with its info button beside it.
export function Label({ children, id }: { children: ReactNode; id: InfoId }) {
  return (
    <div className="section-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <span>{children}</span>
      <InfoTip id={id} />
    </div>
  );
}
