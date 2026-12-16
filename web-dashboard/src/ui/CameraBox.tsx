import { useEffect, useState } from "react";

// The live camera with the phone app's three faces: no picture, loading, picture.
// Each fades out before the next fades in. `on` is whether the system runs; the server
// still serves the last frame for 5 s after a stop, so the picture must not decide alone.
const OLD_FRAME_MS = 7000; // a quick restart waits until the last run's frame is gone
const LOST_AFTER = 3;     // misses before a picture that stopped coming is taken away
const GIVE_UP_AFTER = 60; // misses (30 s) before "Loading video" becomes "No camera picture"

const camera = { width: 22, height: 22, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
export const CameraIcon = ({ off }: { off?: boolean }) => (
  <svg {...camera}><rect x="3" y="6" width="13" height="12" rx="2.5" /><path d="M16 10.5l5-3v9l-5-3" />{off && <path d="M4 3l16 18" />}</svg>
);

export default function CameraBox({ on, stoppedAt = 0 }: { on: boolean; stoppedAt?: number }) {
  const [tick, setTick] = useState(0);
  const [misses, setMisses] = useState(0);
  const [seen, setSeen] = useState(false); // a picture arrived since the last start
  useEffect(() => {
    if (!on) {
      setMisses(0);
      setSeen(false);
      setTick(0); // or the next start would first load the last run's picture again
      return;
    }
    const run = () => { if (!document.hidden && Date.now() - stoppedAt > OLD_FRAME_MS) setTick(Date.now()); };
    const id = setInterval(run, 500);
    document.addEventListener("visibilitychange", run);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", run); };
  }, [on, stoppedAt]);

  const face = !on || misses >= GIVE_UP_AFTER ? "none" : seen && misses < LOST_AFTER ? "picture" : "loading";
  return (
    <div className="camera">
      <div className="camera-face muted" data-show={face === "none"}><span className="camera-icon"><CameraIcon off /></span>No camera picture</div>
      <div className="camera-face muted" data-show={face === "loading"}><span className="camera-icon camera-turn"><CameraIcon /></span>Loading video</div>
      <div className="camera-face" data-show={face === "picture"}>
        {on && tick > 0 && (
          <img
            src={`/frame.jpg?t=${tick}`} alt="Live camera view of the room"
            onLoad={() => { setMisses(0); setSeen(true); }}
            onError={() => setMisses((m) => m + 1)}
          />
        )}
      </div>
    </div>
  );
}
