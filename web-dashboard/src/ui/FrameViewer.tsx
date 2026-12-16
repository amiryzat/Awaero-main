import { useEffect, useRef, useState } from "react";

// One label's captured frames, large. Removing lives here, behind a question: the Mac
// deletes the file for good. `files` is the row as it was when opened, so Remove always
// means the picture on screen even if the row changes meanwhile.
export default function FrameViewer({ label, files, start, onRemove, onClose }: {
  label: string;
  files: string[];
  start: number;
  onRemove: (file: string) => Promise<boolean>;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [at, setAt] = useState(start);
  const [error, setError] = useState("");
  useEffect(() => ref.current?.showModal(), []);
  const go = (by: number) => setAt((i) => Math.min(files.length - 1, Math.max(0, i + by)));

  async function remove() {
    if (!window.confirm(`Remove this frame from ${label}? It is deleted from the Mac for good.`)) return;
    if (await onRemove(files[at])) ref.current?.close();
    else setError("Not removed. The Mac did not answer.");
  }

  return (
    <dialog
      ref={ref} className="viewer" aria-label={`${label} frames`} onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) ref.current.close(); }}
      onKeyDown={(e) => { if (e.key === "ArrowLeft") go(-1); if (e.key === "ArrowRight") go(1); }}
    >
      <div className="viewer-in">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
          <div>
            <h2 style={{ lineHeight: 1.1 }}>{label}</h2>
            <div className="muted" style={{ fontSize: 14, marginTop: 4 }}>{at + 1} of {files.length}</div>
          </div>
          <button type="button" className="pill" onClick={() => ref.current?.close()}>Done</button>
        </div>
        <img src={`/eval/${encodeURIComponent(files[at])}`} alt={`${label} frame ${at + 1}`} />
        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
          <div style={{ display: "flex", gap: 10 }}>
            <button type="button" className="pill ghost" onClick={() => go(-1)} disabled={at === 0}>Previous</button>
            <button type="button" className="pill ghost" onClick={() => go(1)} disabled={at === files.length - 1}>Next</button>
          </div>
          <button type="button" className="pill ghost" style={{ color: "var(--stop)", borderColor: "var(--stop)" }} onClick={() => void remove()}>Remove frame</button>
        </div>
        {error && <div role="alert" style={{ color: "var(--red)", fontSize: 14 }}>{error}</div>}
      </div>
    </dialog>
  );
}
