import { useCallback, useEffect, useState } from "react";
import type { SystemState } from "../lib/types";
import CameraBox, { CameraIcon } from "./CameraBox";
import FrameViewer from "./FrameViewer";
import RingTile from "./RingTile";
import StatusLine from "./StatusLine";

// Capture: build the VLM A/B evaluation set from the phone. The mounted camera
// (what production sees) streams here; you get into a position, tap the matching
// activity, and the server saves the CURRENT CLEAN frame (live_raw.jpg, no
// overlays) under that label into eval_frames/. Later, eval_two_models.py runs
// Moondream and Qwen over this same set and scores which reads the scene better.

const TARGET = 10; // frames per activity for a usable eval set

const ACTIVITIES = [
  { id: "studying", label: "Studying", sub: "sitting at the desk", accent: "var(--a)" },
  { id: "resting", label: "Resting", sub: "lying on the bed", accent: "var(--b)" },
  { id: "standing", label: "Standing", sub: "moving around", accent: "var(--t)" },
  { id: "empty", label: "Empty", sub: "no one in frame", accent: "var(--c)" },
] as const;

type Info = {
  counts: Record<string, number>;
  files: Record<string, string[]>;
  live: boolean;
  labels: string[];
};

export default function Capture({ state }: { state: SystemState | null }) {
  const [info, setInfo] = useState<Info | null>(null);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null);
  const [open, setOpen] = useState<{ label: string; files: string[]; at: number } | null>(null);

  const refresh = useCallback(async () => {
    try {
      setInfo(await (await fetch("/capture", { cache: "no-store" })).json());
    } catch {
      setInfo(null);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const id = setInterval(() => void refresh(), 3000);
    return () => clearInterval(id);
  }, [refresh]);

  const online = !!state?.online && state.source === "live";
  // Not only info.live: the last frame stays fresh on the Mac for 5 s after a stop.
  const live = online && (info?.live ?? false);

  const capture = useCallback(async (label: string) => {
    setBusy(true);
    try {
      const r = await fetch("/capture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label }),
      });
      const res = await r.json();
      if (r.ok) {
        setFlash({ ok: true, text: "Saved" });
        setInfo((i) => (i ? { ...i, counts: res.counts } : i));
        void refresh(); // bring the new picture into its row now, not at the next poll
      } else {
        setFlash({ ok: false, text: "Not saved. Try again." });
      }
    } catch {
      setFlash({ ok: false, text: "Not saved. The Mac did not answer." });
    } finally {
      setBusy(false);
    }
  }, [refresh]);

  // True when the Mac removed it. The question is asked in FrameViewer.
  const del = useCallback(async (file: string) => {
    try {
      const r = await fetch(`/capture?file=${encodeURIComponent(file)}`, { method: "DELETE" });
      if (r.ok) await refresh();
      return r.ok;
    } catch {
      return false;
    }
  }, [refresh]);

  useEffect(() => {
    if (!flash) return;
    const id = setTimeout(() => setFlash(null), 2500);
    return () => clearTimeout(id);
  }, [flash]);

  const total = info ? Object.values(info.counts).reduce((a, b) => a + b, 0) : 0;

  return (
    <div className="page">
      <h1>Capture</h1>

      <div className="split">
        <section className="card featured" style={{ display: "grid", gap: 20 }}>
          <StatusLine state={state} idleTitle="Not ready to capture" icon={<CameraIcon />} />
          <CameraBox on={online} />
        </section>

        {/* The tiles share the camera panel's height on a wide screen. */}
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div className="section-title" style={{ marginTop: 0, display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
            <span>Capture a frame</span>
            {flash && <span role="alert" style={{ fontSize: 14, color: flash.ok ? "var(--green)" : "var(--red)" }}>{flash.text}</span>}
          </div>
          <div className="ring-tiles" style={{ flex: 1, gridAutoRows: "1fr" }}>
            {ACTIVITIES.map((a) => (
              <RingTile
                key={a.id} name={a.label} sub={a.sub} color={a.accent} target={TARGET} disabled={busy || !live}
                count={info ? info.counts[a.id] ?? 0 : null}
                action={`Capture a frame: ${a.label}`} onClick={() => void capture(a.id)}
              />
            ))}
          </div>
        </div>
      </div>

      {total > 0 && (
        <div>
          <div className="section-title">Captured frames</div>
          <div className="card" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 22 }}>
            {ACTIVITIES.map((a) => {
              const files = info?.files[a.id] ?? [];
              if (files.length === 0) return null;
              return (
                <div key={a.id}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                    <span className="name">{a.label}</span>
                    <span className="muted" style={{ fontSize: 13 }}>{files.length}</span>
                  </div>
                  <div className="strip">
                    {files.map((file, i) => (
                      <button key={file} type="button" aria-label={`${a.label} frame ${i + 1}. Open to check or remove it`} onClick={() => setOpen({ label: a.label, files, at: i })}>
                        <img src={`/eval/${encodeURIComponent(file)}`} alt="" loading="lazy" />
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="muted" style={{ fontSize: 13, margin: "10px 0 0" }}>Click a picture to check it or remove it.</p>
        </div>
      )}

      {open && <FrameViewer label={open.label} files={open.files} start={open.at} onRemove={del} onClose={() => setOpen(null)} />}
    </div>
  );
}
