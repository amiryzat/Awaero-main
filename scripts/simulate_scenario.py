"""SIMULATED Appliance Activation Reduction for the scripted session in docs/SCENARIO.md.

This is a model, not a live run. It replays the 10-minute script through the real policy
(`live_system.drive_vector`) and compares appliance on-time with a fixed-on baseline.
  ideal: every posture detected instantly.
  lag:   each change takes effect LAG_S[...] seconds late, using the measured medians in
         docs/PROGRESS.md (occupied transitions 5 s, leaving the room 13 s).
Run: venv/bin/python scripts/simulate_scenario.py
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import live_system as L

SCRIPT = [("A", 120), ("T", 60), ("B", 120), ("C", 120), ("A", 120), ("T", 60)]  # profile, seconds
LAG_OCCUPIED, LAG_LEAVE = 5, 13   # measured medians (PROGRESS.md, response time per transition)


def on_seconds(lag):
    """Seconds each appliance is on. The previous profile persists for `lag` seconds."""
    none = [None] * L.NAPP
    on, prev = [0] * L.NAPP, "C"
    for prof, sec in SCRIPT:
        delay = min(sec, (LAG_LEAVE if prof == "C" else LAG_OCCUPIED) if lag else 0)
        for p, s in ((prev, delay), (prof, sec - delay)):
            v = L.drive_vector(p, none, p == "A")      # lamp follows at_desk, true while sitting
            for i in range(L.NAPP):
                on[i] += v[i] * s
        prev = prof
    return on


def report(title, on):
    total = sum(s for _, s in SCRIPT)
    red = [100 * (1 - o / total) for o in on]
    print(f"\n{title}  (SIMULATED, {total} s, baseline = all 5 on)")
    for n, o, r in zip(L.APPLIANCES, on, red):
        print(f"  {n:6s} on {o:3d} s  reduction {r:5.1f}%")
    print(f"  mean of 5: {sum(red)/5:.1f}%   light+fan+lamp only: {(red[0]+red[1]+red[3])/3:.1f}%")
    return red


if __name__ == "__main__":
    ideal = report("IDEAL TIMING", on_seconds(False))
    lagged = report("WITH MEASURED LAG", on_seconds(True))
    assert round(sum(ideal) / 5, 1) == 64.0          # matches the hand calculation
    assert abs(sum(lagged) - sum(ideal)) / 5 < 2     # lag shifts the mean by under 2 points
    print("\nLag cuts both ways: late turn-OFF costs savings, late turn-ON counts as saved on-time\n(the person waits without the appliance). So the lagged mean is not a better result.")
    print("TV and AC are never on in the automatic policy, so they score 100% by construction.")
