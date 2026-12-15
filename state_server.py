"""
state_server - LAN bridge between the FYP decision log and the phone app.

Reads live_log.csv (written by live_system.py), classify_results.csv, and the
latest camera frame, and serves them as JSON over the local network. Stdlib only.

Rules (app-monitor/PRD.md Section 3):
  - Never imports serial_actuator. Only live_system.py owns the serial port.
  - Never writes live_log.csv. That file is FYP evidence.
  - LAN only. No cloud, no account, no telemetry.

Usage:
    python state_server.py                               serve the real log
    python state_server.py --replay fixtures/replay_log.csv   serve a fixture
    python state_server.py --selftest                    check the math
"""

import argparse
import csv
import io
import json
import math
import mimetypes
import os
import re
import subprocess
import socket
import threading
import time
from datetime import date, datetime, time as dtime, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlparse

import manual_override
from http.cookies import SimpleCookie, CookieError
from scripts.local_access import Access, LIFETIME

HERE = os.path.dirname(os.path.abspath(__file__))
LOG_PATH = os.path.join(HERE, "live_log.csv")
EVAL_PATH = os.path.join(HERE, "classify_results.csv")
FRAME_PATH = os.path.join(HERE, "live_frame.jpg")   # written by live_system.py
DIST = os.path.join(HERE, "web-dashboard", "dist")  # the built web dashboard (PRD 6.2)
TRIALS_PATH = os.path.join(HERE, "trials.csv")      # written by the Trials recorder (RO3)
MODELS_PATH = os.path.join(HERE, "eval_two_models_results.csv")  # offline Moondream vs Qwen run
RAW_PATH = os.path.join(HERE, "live_raw.jpg")       # CLEAN frame, written by live_system.py
EVAL_DIR = os.path.join(HERE, "eval_frames")        # captured labelled frames for the VLM A/B
EVAL_LABELS = os.path.join(EVAL_DIR, "labels.csv")  # manifest: file,label,time
CAPTURE_LABELS = ("studying", "resting", "standing", "empty")

STALE_SECONDS = 30            # newest row older than this -> not online
SESSION_GAP_SECONDS = 30 * 60  # a gap this long, or time going backwards, splits sessions
FRAME_FRESH_SECONDS = 5       # a frame older than this is not "live"
# Pin order in arduino/room_node.ino. Rows logged before the desk lamp and
# aircond existed simply have no such column, which reads as off.
APPLIANCES = ("light", "fan", "tv", "lamp", "ac")
PROFILES = ("T", "A", "B", "C")

# live_log.csv holds three kinds of row and only the first kind is a DECISION
# (a committed profile or gesture that drove the appliances):
#   PASSIVE / ACTIVE / MANUAL -> a decision, carries light/fan/tv
#   VLM                       -> one per VLM inference: a latency sample + heartbeat
#   ACTIVE_ENTER              -> gesture mode was entered, diagnostic only
# Treating every row as a decision made the app show "mode VLM, appliances all
# off" while someone sat in a lit room, and inflated the activation reduction.
DECISION_MODES = ("PASSIVE", "ACTIVE", "MANUAL")


def is_decision(r):
    return r.get("mode") in DECISION_MODES


# ---- parsing ----------------------------------------------------------------

def parse_log(text, anchor_date):
    """CSV text -> rows with ts (epoch), session index and dur (seconds).

    The log has no date column, so dates are inferred: time going backwards
    means a new day, and the LAST row is pinned to anchor_date (the file's mtime
    date). A new day is NOT by itself a new session: a run that crosses midnight
    is one session, so the split is decided by the real elapsed gap once the day
    has rolled. The log is change-triggered, so a
    decision's duration is the gap to the NEXT DECISION, skipping the VLM and
    ACTIVE_ENTER rows logged in between. The last decision of a session gets 0:
    the log does not say when that session stopped.
    """
    rows, day, prev, session = [], 0, None, 0
    for r in csv.DictReader(io.StringIO(text)):
        try:
            h, m, s = (int(x) for x in r["time"].split(":"))
        except (KeyError, ValueError, AttributeError, TypeError):
            continue                      # half-written or malformed line
        secs = h * 3600 + m * 60 + s
        if prev is not None:
            gap = secs - prev
            if gap < 0:                   # past midnight: roll the day, then judge the gap
                day, gap = day + 1, gap + 86400
            if gap > SESSION_GAP_SECONDS:
                session += 1
        prev = secs
        rows.append({**r, "_day": day, "_secs": secs, "session": session})
    base = datetime.combine(anchor_date, dtime.min) - timedelta(days=day)
    for r in rows:
        r["ts"] = (base + timedelta(days=r.pop("_day"), seconds=r.pop("_secs"))).timestamp()
    dec = [r for r in rows if is_decision(r)]
    for a, b in zip(dec, dec[1:]):
        a["dur"] = b["ts"] - a["ts"] if a["session"] == b["session"] else 0.0
    if dec:
        dec[-1]["dur"] = 0.0
    for r in rows:
        r.setdefault("dur", 0.0)      # VLM / ACTIVE_ENTER rows hold no time
    return rows


def _num(v, cast=float):
    try:
        return cast(v)
    except (TypeError, ValueError):
        return None


def gate_active(r):
    """Pose and VLM disagreed and pose won: the VLM said something, and the
    committed profile is not what it said."""
    return r["mode"] == "PASSIVE" and bool(r.get("vlm")) and r["vlm"] != r["profile"]


def decision(r):
    return {
        "at": datetime.fromtimestamp(r["ts"]).astimezone().isoformat(timespec="seconds"),
        "date_inferred": True,
        "mode": r["mode"],
        "profile": r["profile"],
        "people": _num(r.get("people"), int),
        "pose": r.get("pose") or None,
        "vlm": r.get("vlm") or None,
        "phone": r.get("phone") or None,
        "vlm_latency_s": _num(r.get("vlm_latency_s")),
        "decide_latency_ms": _num(r.get("decide_latency_ms")),
        "actuate_latency_ms": _num(r.get("actuate_latency_ms")),
        "appliances": {k: r.get(k) == "1" for k in APPLIANCES},
    }


# ---- metrics ----------------------------------------------------------------

def stat(vals):
    """n / mean / sd (sample) / p50 / p95, nearest-rank percentiles. None when there is no data."""
    if not vals:
        return None
    v = sorted(vals)
    pick = lambda q: v[max(0, math.ceil(q * len(v)) - 1)]
    return {"n": len(v), "mean": round(sum(v) / len(v), 2), "sd": _msd(v)["sd"], "p50": pick(0.5), "p95": pick(0.95)}


def _iso(ts):
    return datetime.fromtimestamp(ts).astimezone().isoformat(timespec="seconds")


def by_session(rows):
    """Latency per run. Median, so one slow first inference does not set the point.
    Runs with fewer than 5 timed decisions are left out: too few to compare."""
    out = []
    for sid in dict.fromkeys(r["session"] for r in rows):
        run = [r for r in rows if r["session"] == sid]
        decide = [x for x in (_num(r.get("decide_latency_ms")) for r in run) if x is not None]
        vlm = [x for x in (_num(r.get("vlm_latency_s")) for r in run if r.get("mode") == "VLM")
               if x is not None]
        if len(decide) >= 5:
            out.append({"at": _iso(run[0]["ts"]), "decide_ms": stat(decide), "vlm_s": stat(vlm)})
    return out


def older_sessions(path=None):
    """The November log, for the by-session chart only. It has no date column: 16 Nov
    as its last day puts the first rows on 14 Nov, which matches the git commits of
    15 Nov that already contain them."""
    try:
        with open(path or os.path.join(HERE, "live_log_20261117_131614.csv"), newline="") as f:
            return by_session(parse_log(f.read(), date(2026, 11, 16)))
    except OSError:
        return []


def metrics(rows, window="session", tail=0.0, now=None):
    """tail = seconds the newest row has been running (only while live)."""
    if window == "session":
        win = [r for r in rows if r["session"] == rows[-1]["session"]] if rows else []
    elif window == "today":
        midnight = datetime.combine(date.fromtimestamp(now or time.time()), dtime.min).timestamp()
        win = [r for r in rows if r["ts"] >= midnight]
    else:
        win = rows
    sel = [r for r in win if is_decision(r)]      # only decisions hold time
    if not sel:
        return None
    durs = [r["dur"] for r in sel]
    all_dec = [r for r in rows if is_decision(r)]
    if sel[-1] is all_dec[-1]:                    # newest decision is still running
        durs[-1] += tail
    total = sum(durs)

    activation = None            # one row has no measurable duration yet
    if total > 0:
        # Only appliances this log ACTUALLY RECORDED may count. A run logged
        # before the desk lamp and aircond existed has no such column, and
        # scoring a missing column as "off the whole time" would award a 100%
        # saving for an appliance that was never wired - which would silently
        # inflate the headline reduction figure. Absent column = not measured.
        tracked = [k for k in APPLIANCES if any(k in r for r in sel)]
        per = {}
        for k in tracked:
            on = sum(d for r, d in zip(sel, durs) if r.get(k) == "1")
            per[k] = {"on_seconds": round(on, 1), "baseline_seconds": round(total, 1),
                      "reduction_pct": round(100 * (1 - on / total), 1)}
        if per:
            activation = {
                "reduction_pct": round(sum(p["reduction_pct"] for p in per.values()) / len(per), 1),
                "per_appliance": per,
            }

    passive_total = sum(d for r, d in zip(sel, durs) if r["mode"] == "PASSIVE")
    dist = {}
    for p in PROFILES:
        s = sum(d for r, d in zip(sel, durs) if r["mode"] == "PASSIVE" and r["profile"] == p)
        dist[p] = {"seconds": round(s, 1),
                   "pct": round(100 * s / passive_total, 1) if passive_total else 0.0}

    def col(name, mode=None, src=None):
        return [x for x in (_num(r.get(name)) for r in (sel if src is None else src)
                            if mode in (None, r["mode"])) if x is not None]

    # One VLM latency sample per inference. A PASSIVE row repeats the latency of
    # whichever answer was current, so counting those too would double-count.
    # Older logs (before per-inference VLM rows) only have it on PASSIVE rows.
    vlm_rows = [r for r in win if r.get("mode") == "VLM"]
    vlm_s = stat(col("vlm_latency_s", src=vlm_rows) if vlm_rows else col("vlm_latency_s"))

    return {
        "sessions": by_session(win),
        "window": {"from": _iso(sel[0]["ts"]), "to": _iso(sel[-1]["ts"] + durs[-1]),
                   "seconds": round(total, 1)},
        "activation": activation,
        "latency": {
            "decide_ms": {m: stat(col("decide_latency_ms", m)) for m in ("PASSIVE", "ACTIVE")},
            "actuate_ms": stat(col("actuate_latency_ms")),
            "vlm_s": vlm_s,
        },
        "profile_distribution": dist,
        # One entry per row in the window, oldest first, for the timeline chart.
        "timeline": [{"at": _iso(r["ts"]), "seconds": round(d, 1), "mode": r["mode"],
                      "profile": r["profile"],
                      "appliances": {k: r.get(k) == "1" for k in APPLIANCES}}
                     for r, d in zip(sel, durs)],
        "accuracy": {"live": live_accuracy(), "offline": offline_accuracy()},   # live: Trials recorder
    }


def offline_accuracy(path=EVAL_PATH):
    try:
        with open(path, newline="") as f:
            rows = list(csv.DictReader(f))
        captured = os.path.getmtime(path)
    except OSError:
        return None
    if not rows:
        return None
    correct = sum(r.get("correct") == "True" for r in rows)
    return {"n": len(rows), "correct": correct,
            "pct": round(100 * correct / len(rows), 1), "captured_at": _iso(captured)}


def model_comparison(path=MODELS_PATH):
    """Offline VLM comparison from eval_two_models.py: per engine accuracy and
    latency (mean, sample SD, p95) over the same labelled frames. None when absent."""
    try:
        with open(path, newline="") as f:
            rows = list(csv.DictReader(f))
    except OSError:
        return None
    out = []
    for eng in sorted({r["engine"] for r in rows}):
        rs = [r for r in rows if r["engine"] == eng]
        series = [float(r["latency_s"]) for r in rs if r.get("latency_s")]   # frame order, for the line chart
        lat = sorted(series)
        k = sum(r["correct"] == "True" for r in rs)
        mean = sum(lat) / len(lat) if lat else None
        sd = math.sqrt(sum((x - mean) ** 2 for x in lat) / (len(lat) - 1)) if len(lat) > 1 else None
        out.append({"engine": eng, "n": len(rs), "correct": k, "pct": round(100 * k / len(rs), 1), "series": series,
                    "latency_s": {"mean": round(mean, 2), "sd": round(sd, 2) if sd is not None else None,
                                  "p95": lat[max(0, math.ceil(0.95 * len(lat)) - 1)]} if lat else None})
    return {"engines": out} if out else None


# ---- trials (RO3 live accuracy) ---------------------------------------------
# A trial = the human declares the GROUND TRUTH ("I am now sitting -> A") and the
# server snapshots its own current decision as the MEASURED value. correct is
# computed, never trusted from the client. One new file (trials.csv); live_log.csv
# is never touched. RO3 wants >=10 trials per response path.

TRIAL_PATHS = ("T", "A", "B", "C", "open_palm", "peace", "point", "rock", "fist")
TRIAL_FIELDS = ["time", "expected", "got", "correct", "mode", "online",
                "decide_latency_ms", "actuate_latency_ms", "vlm_latency_s"]
_trial_lock = threading.Lock()


def _read_trials(path=TRIALS_PATH):
    try:
        with open(path, newline="") as f:
            return list(csv.DictReader(f))
    except OSError:
        return []


def wilson(k, n, z=1.96):
    """95% Wilson score interval for k of n, in percent."""
    p, d = k / n, 1 + z * z / n
    c, a = p + z * z / (2 * n), z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))
    return [round((c - a) / d * 100, 1), round((c + a) / d * 100, 1)]


def _summ(rows):
    if not rows:
        return None
    c = sum(r.get("correct") == "True" for r in rows)
    return {"n": len(rows), "correct": c, "pct": round(100 * c / len(rows), 1), "ci": wilson(c, len(rows))}


def _msd(vals):
    """n, mean, sample SD (n-1); None for no data, sd None for a single value."""
    if not vals:
        return None
    m = sum(vals) / len(vals)
    sd = math.sqrt(sum((x - m) ** 2 for x in vals) / (len(vals) - 1)) if len(vals) > 1 else None
    return {"n": len(vals), "mean": round(m, 2), "sd": round(sd, 2) if sd is not None else None}


def trial_latency(rows):
    """Thesis 3.2.5: response time as mean and SD per mode. total_ms = trigger-to-hardware:
    VLM read + decide + actuate (PASSIVE, only trials that logged the VLM time) or
    decide + actuate (ACTIVE). It starts at the first correct VLM read, not at the operator's
    movement, and excludes the 2-read debounce and the unoccupied delay."""
    out = {}
    for mode in ("PASSIVE", "ACTIVE"):
        rs = [r for r in rows if r.get("mode") == mode]
        col = lambda k: [v for v in (_num(r.get(k)) for r in rs) if v is not None]
        tot = []
        for r in rs:
            d, a, v = _num(r.get("decide_latency_ms")), _num(r.get("actuate_latency_ms")), _num(r.get("vlm_latency_s"))
            if d is None or a is None or (mode == "PASSIVE" and v is None):
                continue
            tot.append(d + a + (v * 1000 if mode == "PASSIVE" else 0))
        out[mode] = {"decide_ms": _msd(col("decide_latency_ms")), "actuate_ms": _msd(col("actuate_latency_ms")),
                     "vlm_s": _msd(col("vlm_latency_s")) if mode == "PASSIVE" else None, "total_ms": _msd(tot)}
    return out


def live_accuracy(path=TRIALS_PATH):
    """Overall + per-profile, for /metrics.accuracy.live (the dashboard card)."""
    rows = _read_trials(path)
    if not rows:
        return None
    out = _summ(rows)
    out["per_profile"] = {p: _summ([r for r in rows if r.get("expected") == p]) for p in PROFILES}
    return out


def trials_report(path=TRIALS_PATH):
    """Rows + per-path counts incl. gestures, for the Trials tab."""
    rows = _read_trials(path)
    per = {p: _summ([r for r in rows if r.get("expected") == p]) for p in TRIAL_PATHS}
    return {"rows": rows[::-1][:50], "n": len(rows),
            "overall": _summ(rows), "per_path": {k: v for k, v in per.items() if v},
            "latency": trial_latency(rows)}


def run_metrics(rows):
    """Metrics for a FINISHED run: the last decision holds until the last row of any kind.
    Without this the time after the final change counted for nothing."""
    dec = [r for r in rows if is_decision(r)]
    return metrics(rows, "all", tail=rows[-1]["ts"] - dec[-1]["ts"]) if dec else None


def scenario_report(folder=None):
    """Scripted test session (docs/SCENARIO.md): Simulated Appliance Activation Reduction per
    archive/scenario_run*.csv, with mean and sample SD across runs. None when no run exists."""
    folder = folder or os.path.join(HERE, "archive")
    try:
        names = sorted(n for n in os.listdir(folder) if n.startswith("scenario_run") and n.endswith(".csv"))
    except OSError:
        return None
    runs = []
    for n in names:
        p = os.path.join(folder, n)
        with open(p) as f:
            m = run_metrics(parse_log(f.read(), date.fromtimestamp(os.path.getmtime(p))))
        if m and m["activation"]:
            a = m["activation"]
            runs.append({"file": n, "seconds": m["window"]["seconds"], "reduction_pct": a["reduction_pct"],
                         "per_appliance": {k: v["reduction_pct"] for k, v in a["per_appliance"].items()}})
    if not runs:
        return None
    red = _msd([r["reduction_pct"] for r in runs])
    return {"runs": runs, "mean": red["mean"], "sd": red["sd"]}


def log_files(root=None):
    """name -> path of the CSV logs the apps may download: every .csv in the project folder
    and in archive/. Nothing else on disk is reachable: a request must match one of these
    exact names, so "../x.csv" or an absolute path simply is not a key."""
    root = root or HERE
    out = {}
    for folder, prefix in ((root, ""), (os.path.join(root, "archive"), "archive/")):
        try:
            names = os.listdir(folder)
        except OSError:
            continue
        for n in names:
            p = os.path.join(folder, n)
            if n.endswith(".csv") and os.path.isfile(p):
                out[prefix + n] = p
    return out


def logs_listing(root=None):
    """For GET /logs: what can be downloaded, newest first."""
    rows = []
    for name, p in log_files(root).items():
        st = os.stat(p)
        rows.append({"name": name, "bytes": st.st_size, "modified": _iso(st.st_mtime)})
    return sorted(rows, key=lambda r: r["modified"], reverse=True)


def capture_counts(path=None):
    """Frames captured per label, read from the manifest (0 for a missing file)."""
    counts = {k: 0 for k in CAPTURE_LABELS}
    try:
        with open(path or EVAL_LABELS, newline="") as f:
            for row in csv.DictReader(f):
                if row.get("label") in counts:
                    counts[row["label"]] += 1
    except FileNotFoundError:
        pass
    return counts


def captured_files(path=None):
    """{label: [filename, ...]} from the manifest, newest last. For review."""
    files = {k: [] for k in CAPTURE_LABELS}
    try:
        with open(path or EVAL_LABELS, newline="") as f:
            for row in csv.DictReader(f):
                if row.get("label") in files:
                    files[row["label"]].append(row["file"])
    except FileNotFoundError:
        pass
    return files


def delete_capture(name, eval_dir=None):
    """Remove one captured frame + its manifest row (to drop a mislabelled one).
    `name` must be a bare filename - no path, so it cannot escape eval_frames/."""
    if not name or "/" in name or "\\" in name or ".." in name:
        return {"error": "bad file"}
    eval_dir = eval_dir or EVAL_DIR
    manifest = os.path.join(eval_dir, "labels.csv")
    kept, found = [], False
    try:
        with open(manifest, newline="") as f:
            for row in csv.DictReader(f):
                if row.get("file") == name:
                    found = True
                else:
                    kept.append(row)
    except FileNotFoundError:
        return {"error": "no manifest"}
    if not found:
        return {"error": "not found"}
    with open(manifest, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=["file", "label", "time"])
        w.writeheader()
        w.writerows(kept)
    try:
        os.remove(os.path.join(eval_dir, name))
    except OSError:
        pass
    return {"removed": name, "counts": capture_counts(manifest)}


def save_capture(label, raw_path=None, eval_dir=None):
    """Save the current CLEAN camera frame (live_raw.jpg) under `label` into
    eval_frames/ and append to the manifest. Returns {saved, counts}, or
    {error} if the label is unknown or the camera is not live. Writes ONLY under
    eval_frames/ - never live_log.csv (that stays live_system.py's alone)."""
    if label not in CAPTURE_LABELS:
        return {"error": "label must be one of %s" % (CAPTURE_LABELS,)}
    raw_path = raw_path or RAW_PATH
    eval_dir = eval_dir or EVAL_DIR
    try:
        if time.time() - os.path.getmtime(raw_path) > FRAME_FRESH_SECONDS:
            return {"error": "camera not live - start live_system.py"}
    except OSError:
        return {"error": "camera not live - start live_system.py"}
    os.makedirs(eval_dir, exist_ok=True)
    stamp = time.strftime("%Y%m%d_%H%M%S") + "_%03d" % (int(time.time() * 1000) % 1000)
    name = "%s_%s.jpg" % (label, stamp)
    with open(raw_path, "rb") as src, open(os.path.join(eval_dir, name), "wb") as dst:
        dst.write(src.read())
    manifest = os.path.join(eval_dir, "labels.csv")
    new = not os.path.exists(manifest)
    with open(manifest, "a", newline="") as f:
        w = csv.writer(f)
        if new:
            w.writerow(["file", "label", "time"])
        w.writerow([name, label, time.strftime("%Y-%m-%d %H:%M:%S")])
    return {"saved": name, "counts": capture_counts(manifest)}


def record_trial(expected):
    """Snapshot the live decision now and score it against the declared label."""
    cur = (SRC.state().get("current") or {}) if SRC else {}
    online = SRC.state().get("online", False) if SRC else False
    got = cur.get("profile")
    row = {"time": _iso(time.time()), "expected": expected, "got": got or "",
           "correct": str(got == expected), "mode": cur.get("mode", ""),
           "online": str(bool(online)),
           # latency of the decision this trial captured: VLM inference (detection)
           # + decide compute (decision-making) + serial write (actuation).
           "vlm_latency_s": cur.get("vlm_latency_s") or "",
           "decide_latency_ms": cur.get("decide_latency_ms") or "",
           "actuate_latency_ms": cur.get("actuate_latency_ms") or ""}
    with _trial_lock:
        new = not os.path.exists(TRIALS_PATH)
        with open(TRIALS_PATH, "a", newline="") as f:
            w = csv.DictWriter(f, fieldnames=TRIAL_FIELDS)
            if new:
                w.writeheader()
            w.writerow(row)
    return row


def delete_last_trial():
    with _trial_lock:
        rows = _read_trials()
        if not rows:
            return None
        with open(TRIALS_PATH, "w", newline="") as f:
            w = csv.DictWriter(f, fieldnames=TRIAL_FIELDS, extrasaction="ignore")
            w.writeheader()
            w.writerows(rows[:-1])
        return rows[-1]


# ---- source -----------------------------------------------------------------

class Source:
    """The log file, re-parsed only when its mtime or size changes."""

    def __init__(self, path, replay=False):
        self.path, self.replay = path, replay
        self.started = time.time()
        self.sig, self.rows = None, []
        self.lock = threading.Lock()

    def load(self):
        with self.lock:
            try:
                st = os.stat(self.path)
            except OSError:
                self.sig, self.rows = None, []       # missing log is a normal empty state
                return self.rows
            sig = (st.st_mtime, st.st_size)
            if sig != self.sig:
                with open(self.path, newline="") as f:
                    rows = parse_log(f.read(), date.fromtimestamp(st.st_mtime))
                if self.replay and rows:
                    # Slide the fixture so its newest row lands at server start.
                    # A constant shift, so every duration stays exactly as written.
                    shift = self.started - rows[-1]["ts"]
                    for r in rows:
                        r["ts"] += shift
                self.sig, self.rows = sig, rows
            return self.rows

    def online(self, rows, now):
        """Decisions are change-triggered, so a quiet log does not mean a dead
        system. Liveness comes from the newest row of ANY kind: VLM rows land
        every couple of seconds while the loop runs, so they are a heartbeat on
        their own. A fresh camera frame also counts. But a stopped process is
        offline at once, without waiting for those rows to go stale."""
        if not rows:
            return False
        if self.replay:
            return True
        return (frame_fresh(now) or now - rows[-1]["ts"] <= STALE_SECONDS) and live_running()

    def state(self):
        rows, now = self.load(), time.time()
        dec = [r for r in rows if is_decision(r)]
        cur = dec[-1] if dec else None               # the appliances follow decisions
        return {
            "online": self.online(rows, now),
            # age of the newest row of any kind: how fresh the feed is
            "stale_seconds": round(now - rows[-1]["ts"]) if rows else 0,
            "source": "replay" if self.replay else "live",
            "current": decision(cur) if cur else None,
            "gate_active": gate_active(cur) if cur else False,
            "override": None,                         # Phase 7
        }

    def metrics(self, window):
        rows, now = self.load(), time.time()
        dec = [r for r in rows if is_decision(r)]
        live = dec and not self.replay and self.online(rows, now)
        out = metrics(rows, window, tail=now - dec[-1]["ts"] if live else 0.0, now=now)
        if out and window == "all" and not self.replay:
            out["sessions"] = older_sessions() + out["sessions"]
        return out


def frame_fresh(now=None):
    try:
        return (now or time.time()) - os.path.getmtime(FRAME_PATH) <= FRAME_FRESH_SECONDS
    except OSError:
        return False


def local_name():
    """The Mac's Bonjour name, e.g. Amirv-Mac.local. Unlike the LAN IP this
    survives a DHCP lease change, which silently broke the phone's connection
    once already (the IP moved .31 -> .35 mid-session). iOS resolves it."""
    try:
        import subprocess
        n = subprocess.run(["scutil", "--get", "LocalHostName"],
                           capture_output=True, text=True, timeout=2).stdout.strip()
        return f"{n}.local" if n else None
    except Exception:
        return None


CLIENTS = {}   # ip -> last request, so "did the phone really reach the Mac?" can be answered


def all_ips():
    """Every IPv4 address this Mac answers on (WiFi, USB cable, hotspot, ...), best route
    first, loopback excluded. The phone tries each one, so a changed network or a cable
    both keep working without typing anything."""
    ips = []
    first = lan_ip()
    if first != "127.0.0.1":
        ips.append(first)
    try:
        out = subprocess.run(["ifconfig"], capture_output=True, text=True, timeout=3).stdout
        for m in re.finditer(r"\binet (\d+\.\d+\.\d+\.\d+) ", out):
            ip = m.group(1)
            if not ip.startswith("127.") and ip not in ips:
                ips.append(ip)
    except (OSError, subprocess.SubprocessError):
        pass
    return ips


def lan_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1))     # UDP connect sends nothing, just picks a route
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


# ---- start / stop the live system -------------------------------------------

PIN_PATH = os.path.join(HERE, "live_pin.txt")          # not in git; no file = button disabled
START_CMD = os.path.join(HERE, "scripts", "start_live.command")
# the real run only, not `live_system.py selftest` or an editor with the file open
LIVE_PROC = r"[Pp]ython[0-9.]*( -[A-Za-z]+)* ([^ ]*/)?live_system\.py( qwen| headless)*$"
START_GRACE_S = 8             # Terminal needs a moment before the process shows up
MAX_BAD_PINS, LOCK_S = 5, 60  # ponytail: one global lockout, enough for a room LAN
_live = {"started": 0.0, "bad": 0, "locked_until": 0.0}
_live_lock = threading.Lock()


def live_running(run=subprocess.run):
    return run(["pgrep", "-f", LIVE_PROC], capture_output=True).returncode == 0


def _pin_error(pin, pin_path, now):
    """None if the PIN is right, else (http code, body). Call with _live_lock held."""
    try:
        with open(pin_path or PIN_PATH) as f:
            real = f.read().strip()
    except OSError:
        real = ""
    if not real:
        return 503, {"error": "no PIN set on the Mac (live_pin.txt)"}
    if now < _live["locked_until"]:
        return 429, {"error": "too many wrong PINs, wait a minute"}
    if pin != real:
        _live["bad"] += 1
        if _live["bad"] >= MAX_BAD_PINS:
            _live.update(bad=0, locked_until=now + LOCK_S)
        return 403, {"error": "wrong PIN"}
    _live["bad"] = 0
    return None


def live_control(action, pin, run=subprocess.run, pin_path=None, now=None):
    """(http code, body) for POST /live. PIN checked, double-taps cannot start two."""
    now = time.time() if now is None else now
    with _live_lock:
        bad = _pin_error(pin, pin_path, now)
        if bad:
            return bad
        if action == "start":
            if not live_running(run) and now - _live["started"] >= START_GRACE_S:
                if run(["open", "-a", "Terminal", START_CMD], capture_output=True).returncode != 0:
                    return 500, {"error": "could not open Terminal on the Mac"}
                _live["started"] = now
            return 200, {"running": True}
        if action == "stop":
            run(["pkill", "-INT", "-f", LIVE_PROC], capture_output=True)   # same as Ctrl+C
            _live["started"] = 0.0
            return 200, {"running": False}
    return 400, {"error": "action must be start or stop"}


def override_control(appliance, on, pin, send=manual_override.send, pin_path=None, now=None):
    """(http code, body) for POST /override: one app switch, or appliance "auto"."""
    now = time.time() if now is None else now
    with _live_lock:
        bad = _pin_error(pin, pin_path, now)
    if bad:
        return bad
    if appliance == "auto":
        cmd = "auto"
    elif appliance in APPLIANCES and isinstance(on, bool):
        cmd = "%s %d" % (appliance, on)
    else:
        return 400, {"error": "need an appliance and on true/false"}
    reply = send(cmd)
    if reply == "ok":
        return 200, {"ok": True}
    if reply == "empty":
        return 409, {"error": "The room is empty. Switches work once someone is detected."}
    return 503, {"error": "The live system did not answer. Is it running?"}


def override_status(send=manual_override.send):
    """GET /override: which appliances are set by hand. null = no running system to ask."""
    reply = send("status", timeout=0.5)
    if not reply or len(reply) != len(APPLIANCES):
        return {"forced": None}
    return {"forced": [name for name, c in zip(APPLIANCES, reply) if c != "-"]}


# ---- http -------------------------------------------------------------------

SRC = None


class Handler(BaseHTTPRequestHandler):
    def _token(self):
        auth = self.headers.get("Authorization", "")
        if auth.startswith("Bearer "):
            return auth[7:]
        try:
            cookie = SimpleCookie(self.headers.get("Cookie", "")).get("awaero")
            return cookie.value if cookie else ""
        except CookieError:
            return ""

    def _allow(self, public=False):
        origin = self.headers.get("Origin")
        if origin and origin != "http://" + self.headers.get("Host", ""):
            self._send(403, {"error": "wrong origin"})
            return False
        if not public and not self.server.access.valid(self._token()):
            self._send(401, {"error": "Sign in to Awaero"})
            return False
        return True

    def _send(self, code, body, ctype="application/json", cache=None, cookie=None):
        if ctype == "application/json":
            body = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        if cookie is not None:
            self.send_header("Set-Cookie", f"awaero={cookie}; HttpOnly; SameSite=Strict; Path=/; Max-Age={LIFETIME if cookie else 0}")
        self.send_header("X-Frame-Options", "DENY")
        # The camera frame is the one response that must stay cacheable: React
        # Native's image loader refuses a no-store image, which left the phone
        # app's Live tab on "Camera feed offline" while the browser showed the
        # frame. no-cache still makes every client re-ask before reusing one, so
        # a stale frame can never pass as live. `cache` overrides for the hashed
        # dist assets, which are immutable and were being re-downloaded (~284 KB)
        # on every reload over the LAN.
        self.send_header("Cache-Control", cache or
                         ("no-cache" if ctype == "image/jpeg" else "no-store"))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self._send(204, b"", "text/plain")

    def do_POST(self):
        path = urlparse(self.path).path
        if not self._allow(public=path == "/session"):
            return
        if path not in ("/session", "/trials", "/capture", "/live", "/override"):
            return self._send(404, {"error": "not found"})
        try:
            n = int(self.headers.get("Content-Length") or 0)
            if not 0 <= n <= 4096:
                return self._send(413, {"error": "bad length"})
            body = json.loads(self.rfile.read(n) or b"{}")
            if not isinstance(body, dict):
                raise ValueError
        except (ValueError, json.JSONDecodeError):
            return self._send(400, {"error": "bad json"})
        if path == "/session":
            if self.headers.get_content_type() != "application/json":
                return self._send(415, {"error": "JSON required"})
            status, token = self.server.access.login(body.get("password"))
            if not token:
                return self._send(status, {"error": "Wait a minute and retry." if status == 429 else "Incorrect password."})
            if body.get("mobile") is True:
                return self._send(200, {"token": token, "server_id": self.server.access.server_id})
            return self._send(200, {"ok": True}, cookie=token)
        if path == "/override":
            if SRC.replay:
                return self._send(403, {"error": "replay server cannot control the system"})
            return self._send(*override_control(str(body.get("appliance", "")), body.get("on"),
                                                str(body.get("pin", ""))))
        if path == "/live":
            if SRC.replay:
                return self._send(403, {"error": "replay server cannot control the system"})
            return self._send(*live_control(str(body.get("action", "")), str(body.get("pin", ""))))
        if path == "/capture":
            res = save_capture(str(body.get("label", "")).strip())
            return self._send(400 if "error" in res else 200, res)
        expected = str(body.get("expected", "")).strip()
        if expected not in TRIAL_PATHS:
            return self._send(400, {"error": "expected must be one of %s" % (TRIAL_PATHS,)})
        self._send(200, record_trial(expected))

    def do_DELETE(self):
        url = urlparse(self.path)
        if not self._allow(public=url.path == "/session"):
            return
        if url.path == "/session":
            self.server.access.logout(self._token())
            return self._send(200, {"ok": True}, cookie="")
        if url.path == "/trials/last":
            removed = delete_last_trial()
            return self._send(200 if removed else 404, {"removed": removed})
        if url.path == "/capture":
            name = parse_qs(url.query).get("file", [""])[0]
            res = delete_capture(name)
            return self._send(404 if "error" in res else 200, res)
        self._send(404, {"error": "not found"})

    def do_GET(self):
        url = urlparse(self.path)
        public = url.path in ("/health", "/", "/index.html", "/presentation.html", "/favicon.ico", "/favicon.png", "/apple-touch-icon.png") or url.path.startswith(("/assets/", "/presentation-media/"))
        if not self._allow(public):
            return
        if url.path != "/clients":                     # the check itself must not look like a client
            c = CLIENTS.setdefault(self.client_address[0], {"paths": {}, "ms": {}})
            seg = "/" + url.path.split("/")[1]                      # per first segment: /logs, /state, ...
            c["paths"][seg] = _iso(time.time())
            c["ms"][seg] = int(time.time() * 1000)                  # exact, for timing tests (scripts/live_failover_test.py)
        q = parse_qs(url.query)
        if url.path == "/health":
            self._send(200, {"ok": True, "source": "replay" if SRC.replay else "live",
                             "server_id": self.server.access.server_id,
                             "lan_ip": lan_ip(), "ips": all_ips(), "local_name": local_name()})
        elif url.path == "/session":
            self._send(200, {"ok": True})
        elif url.path == "/live":
            self._send(200, {"running": live_running() or time.time() - _live["started"] < START_GRACE_S})
        elif url.path == "/override":
            self._send(200, override_status())
        elif url.path == "/state":
            self._send(200, SRC.state())
        elif url.path == "/history":
            limit = _num(q.get("limit", ["200"])[0], int) or 200
            dec = [r for r in SRC.load() if is_decision(r)]
            self._send(200, [decision(r) for r in dec[::-1][:max(1, limit)]])
        elif url.path == "/metrics":
            self._send(200, SRC.metrics(q.get("window", ["session"])[0]))
        elif url.path == "/trials":
            self._send(200, trials_report())
        elif url.path == "/clients":
            self._send(200, CLIENTS)
        elif url.path == "/logs":
            self._send(200, logs_listing())
        elif url.path.startswith("/logs/"):
            path = log_files().get(unquote(url.path[len("/logs/"):]))
            if not path:
                return self._send(404, {"error": "no such log"})
            try:
                with open(path, "rb") as f:
                    self._send(200, f.read(), "text/csv")
            except OSError:
                self._send(404, {"error": "no such log"})
        elif url.path == "/scenario":
            self._send(200, scenario_report())
        elif url.path == "/models":
            self._send(200, model_comparison())
        elif url.path == "/capture":
            self._send(200, {"counts": capture_counts(), "files": captured_files(),
                             "live": frame_fresh(), "labels": list(CAPTURE_LABELS)})
        elif url.path.startswith("/eval/"):
            self._serve_eval(url.path[len("/eval/"):])
        elif url.path == "/frame.jpg":
            if not frame_fresh():
                return self._send(404, {"error": "no live frame"})
            try:
                with open(FRAME_PATH, "rb") as f:
                    self._send(200, f.read(), "image/jpeg")
            except OSError:
                self._send(404, {"error": "no live frame"})
        else:
            self._serve_static(url.path)   # the built web dashboard (PRD 6.2)

    def _serve_eval(self, name):
        """Serve one captured frame from eval_frames/ for the review thumbnails.
        Read-only, bare filename only - the realpath guard is the trust boundary."""
        base = os.path.realpath(EVAL_DIR)
        target = os.path.realpath(os.path.join(EVAL_DIR, name))
        if target != base and not target.startswith(base + os.sep):
            return self._send(403, {"error": "forbidden"})
        if not os.path.isfile(target):
            return self._send(404, {"error": "not found"})
        try:
            with open(target, "rb") as f:
                self._send(200, f.read(), "image/jpeg")
        except OSError:
            self._send(404, {"error": "not found"})

    def _serve_static(self, path):
        """Serve web-dashboard/dist/ for any path the API routes above did not
        claim. Read-only. The only disk-by-request serving this project does, so
        the traversal guard below is a hard trust boundary even on a LAN."""
        index = os.path.join(DIST, "index.html")
        if not os.path.isfile(index):      # normal state before the first build
            return self._send(503, b"web-dashboard not built yet. "
                              b"Run: cd web-dashboard && npm run build\n", "text/plain")
        dist_real = os.path.realpath(DIST)
        target = os.path.realpath(os.path.join(DIST, path.lstrip("/") or "index.html"))
        if target != dist_real and not target.startswith(dist_real + os.sep):
            return self._send(403, {"error": "forbidden"})   # escaped dist/
        if not os.path.isfile(target):
            target = index                 # SPA fallback: unknown route -> index.html
        ctype = mimetypes.guess_type(target)[0] or "application/octet-stream"
        # Vite's /assets/ files are content-hashed, so a new build gets a new
        # name - safe to cache forever. index.html stays no-store so a rebuild is
        # picked up immediately.
        cache = "public, max-age=31536000, immutable" if path.startswith("/assets/") else None
        try:
            with open(target, "rb") as f:
                self._send(200, f.read(), ctype, cache=cache)
        except OSError:
            self._send(404, {"error": "not found"})

    def log_message(self, *args):      # the phone polls every 2 s, keep the terminal quiet
        pass


# ---- selftest ---------------------------------------------------------------

SELFTEST_CSV = """time,mode,people,pose,vlm,phone,vlm_latency_s,profile,light,fan,tv
10:00:00,PASSIVE,0,C,,,,C,0,0,0
10:01:00,PASSIVE,1,A,T,no,15.0,T,1,0,0
10:03:00,PASSIVE,1,A,B,no,16.0,A,1,1,1
10:06:00,PASSIVE,1,B,,,,B,0,1,0
10:06:40,ACTIVE,,,,,,open_palm,0,0,1
09:00:00,PASSIVE,0,C,,,,C,0,0,0
09:01:40,PASSIVE,1,A,,,,A,1,1,1
"""


# A log from the 5-appliance system. 200 s of decisions: 100 s A (light, fan,
# lamp, ac on; TV off) then 100 s C (all off). So light/fan/lamp/ac run half
# the time (50% reduction each) and the TV never runs at all (100%).
FIVE_CSV = """time,mode,people,pose,vlm,phone,vlm_latency_s,profile,light,fan,tv,lamp,ac
10:00:00,PASSIVE,1,A,A,no,1.0,A,1,1,0,1,1
10:01:40,PASSIVE,0,C,,,,C,0,0,0,0,0
10:03:20,PASSIVE,0,C,,,,C,0,0,0,0,0
"""


# The log as live_system.py writes it today: VLM rows between the decisions, and
# an ACTIVE_ENTER row. Only the 4 PASSIVE/ACTIVE rows are decisions.
MIXED_CSV = """time,mode,people,pose,vlm,phone,vlm_latency_s,profile,light,fan,tv
10:00:00,PASSIVE,0,C,,,,C,0,0,0
10:00:30,VLM,,,C,,1.0,,,,
10:01:00,PASSIVE,1,A,A,,2.0,A,1,1,1
10:01:30,VLM,,,A,,3.0,,,,
10:02:00,ACTIVE_ENTER,1,,,,,OK,,,
10:03:00,ACTIVE,1,,,,,open_palm,1,0,1
10:04:00,PASSIVE,1,A,B,,1.0,B,0,1,0
10:04:30,VLM,,,B,,1.2,,,,
"""


# A run that crosses midnight. live_log.csv has no date, so 00:01:00 looks
# EARLIER than 23:59:00; treating that as a new session chopped the real
# 2026-11-14 run in two and left Stats showing a 110 s window with every profile
# at 0%. A new day is not a new session; only a long gap is.
MIDNIGHT_CSV = """time,mode,people,pose,vlm,phone,vlm_latency_s,profile,light,fan,tv
23:58:00,PASSIVE,1,A,A,,1.0,A,1,1,1
23:59:00,VLM,,,A,,1.0,,,,
00:00:00,PASSIVE,1,A,B,,1.0,B,0,1,0
00:01:00,PASSIVE,0,C,,,,C,0,0,0
"""


def _selftest_midnight():
    rows = parse_log(MIDNIGHT_CSV, date(2026, 11, 15))
    assert [r["session"] for r in rows] == [0, 0, 0, 0]       # one run, not two
    assert [r["dur"] for r in rows] == [120, 0, 60, 0]        # 23:58 -> 00:00 is 120 s
    assert date.fromtimestamp(rows[0]["ts"]) == date(2026, 11, 14)
    assert date.fromtimestamp(rows[-1]["ts"]) == date(2026, 11, 15)
    m = metrics(rows, "session")
    assert m["window"]["seconds"] == 180
    assert m["profile_distribution"]["A"]["pct"] == 66.7     # not 0.0
    # A real stop and restart still splits, even across midnight.
    far = MIDNIGHT_CSV.replace("00:01:00", "01:01:00")
    assert [r["session"] for r in parse_log(far, date(2026, 11, 15))] == [0, 0, 0, 1]
    print("selftest midnight ok")

    # Five-appliance log: all five are measured, and the absent-column rule does
    # NOT fire here because every column is present.
    rows = parse_log(FIVE_CSV, date(2026, 11, 16))
    per = metrics(rows, "all", tail=0)["activation"]["per_appliance"]
    assert set(per) == {"light", "fan", "tv", "lamp", "ac"}, set(per)
    assert per["lamp"]["reduction_pct"] == 50.0 and per["ac"]["reduction_pct"] == 50.0
    assert per["tv"]["reduction_pct"] == 100.0          # TV never on while sitting
    # the 3-column logs above must still average over 3, not be padded to 5
    assert len(metrics(parse_log(SELFTEST_CSV, date(2026, 11, 14)), "all",
                       tail=0)["activation"]["per_appliance"]) == 3
    print("selftest five-appliance ok")


def _selftest_mixed():
    """The format that broke the old parser. Decisions at 10:00, 10:01, 10:03,
    10:04, so durations 60, 120, 60, 0 and a 240 s window."""
    rows = parse_log(MIXED_CSV, date(2026, 11, 14))
    assert len(rows) == 8
    dec = [r for r in rows if is_decision(r)]
    assert [r["profile"] for r in dec] == ["C", "A", "open_palm", "B"]
    assert [r["dur"] for r in dec] == [60, 120, 60, 0]
    assert all(r["dur"] == 0 for r in rows if not is_decision(r))

    # The newest ROW is a VLM row; the newest DECISION is the B row. The app must
    # show the decision, not "mode VLM" with every appliance off.
    assert rows[-1]["mode"] == "VLM" and dec[-1]["profile"] == "B"
    d = decision(dec[-1])
    assert d["mode"] == "PASSIVE"
    assert d["appliances"] == {"light": False, "fan": True, "tv": False,
                               "lamp": False, "ac": False}

    m = metrics(rows, "all")
    assert m["window"]["seconds"] == 240
    per = m["activation"]["per_appliance"]
    assert per["light"]["on_seconds"] == 180 and per["light"]["reduction_pct"] == 25.0
    assert per["fan"]["on_seconds"] == 120 and per["fan"]["reduction_pct"] == 50.0
    assert per["tv"]["on_seconds"] == 180 and per["tv"]["reduction_pct"] == 25.0
    assert m["activation"]["reduction_pct"] == 33.3
    dist = m["profile_distribution"]                      # passive seconds = 180
    assert [dist[p]["pct"] for p in PROFILES] == [0.0, 66.7, 0.0, 33.3]
    assert len(m["timeline"]) == 4                        # decisions only

    # One latency sample per inference: the 3 VLM rows, NOT the copies that the
    # PASSIVE rows carry (counting those too would report n=6).
    assert m["latency"]["vlm_s"] == {"n": 3, "mean": 1.73, "sd": 1.1, "p50": 1.2, "p95": 3.0}
    print("selftest mixed ok")


def _selftest():
    """Hand-checked. Durations: 60, 120, 180, 40, 0 (session ends), 100, 0."""
    rows = parse_log(SELFTEST_CSV, date(2026, 11, 14))
    assert [r["dur"] for r in rows] == [60, 120, 180, 40, 0, 100, 0]
    assert [r["session"] for r in rows] == [0, 0, 0, 0, 0, 1, 1]     # backwards jump splits
    assert date.fromtimestamp(rows[0]["ts"]) == date(2026, 11, 13)   # earlier session, day before
    assert date.fromtimestamp(rows[-1]["ts"]) == date(2026, 11, 14)  # last row on the anchor date
    assert [gate_active(r) for r in rows] == [False, False, True, False, False, False, False]

    m = metrics(rows, "all")
    assert m["window"]["seconds"] == 500
    per = m["activation"]["per_appliance"]
    assert per["light"]["on_seconds"] == 300 and per["light"]["reduction_pct"] == 40.0
    assert per["fan"]["on_seconds"] == 220 and per["fan"]["reduction_pct"] == 56.0
    assert per["tv"]["on_seconds"] == 180 and per["tv"]["reduction_pct"] == 64.0
    assert m["activation"]["reduction_pct"] == 53.3                  # (40 + 56 + 64) / 3
    dist = m["profile_distribution"]                                  # passive seconds = 500
    assert [dist[p]["pct"] for p in PROFILES] == [24.0, 36.0, 8.0, 32.0]
    assert m["latency"]["vlm_s"] == {"n": 2, "mean": 15.5, "sd": 0.71, "p50": 15.0, "p95": 16.0}
    assert m["latency"]["decide_ms"] == {"PASSIVE": None, "ACTIVE": None}   # not logged, not zero

    assert [t["seconds"] for t in m["timeline"]] == [60, 120, 180, 40, 0, 100, 0]
    assert m["timeline"][2]["profile"] == "A" and m["timeline"][2]["appliances"]["fan"] is True

    s = metrics(rows, "session")                                      # newest session only
    run = [{**rows[0], "session": n, "decide_latency_ms": str(ms), "mode": "PASSIVE"}
           for n, count in ((0, 5), (1, 4)) for ms in range(10, 10 * count + 1, 10)]
    got = metrics(run, "all")["sessions"]                             # 4 decisions: left out
    assert len(got) == 1 and got[0]["decide_ms"]["p50"] == 30 and got[0]["vlm_s"] is None
    assert s["window"]["seconds"] == 100 and s["activation"]["reduction_pct"] == 100.0
    assert metrics(rows, "session", tail=100)["activation"]["per_appliance"]["tv"]["reduction_pct"] == 50.0
    assert metrics([], "all") is None and metrics(rows[-1:], "all")["activation"] is None

    d = decision(rows[4])                                             # active row: blanks are null
    assert d["people"] is None and d["vlm_latency_s"] is None and d["appliances"]["tv"] is True

    with open(os.path.join(HERE, "fixtures", "replay_log.csv")) as f:
        fx = parse_log(f.read(), date(2026, 11, 14))
    assert len(fx) == 39 and fx[-1]["session"] == 1 and gate_active(fx[-1])
    assert metrics(fx, "session")["window"]["seconds"] == 8700        # 08:00:00 to 10:25:00
    print("selftest ok")
    _selftest_mixed()
    _selftest_midnight()
    _selftest_trials()
    _selftest_capture()
    _selftest_models()
    _selftest_stats()
    _selftest_logs()
    _selftest_live()


def _selftest_live():
    import tempfile
    calls, up = [], [False]

    def fake(cmd, **kw):
        calls.append(cmd[0])
        return subprocess.CompletedProcess(cmd, 0 if cmd[0] != "pgrep" or up[0] else 1)

    for ok in ("python live_system.py", "/x/Python.app/Contents/MacOS/Python live_system.py",
               "venv/bin/python /a/b/live_system.py qwen", "python -u live_system.py headless qwen"):
        assert re.search(LIVE_PROC, ok), ok
    for no in ("python live_system.py selftest", "vim live_system.py", "python old_live_system.py"):
        assert not re.search(LIVE_PROC, no), no

    _live.update(started=0.0, bad=0, locked_until=0.0)
    with tempfile.TemporaryDirectory() as d:
        pp = os.path.join(d, "pin")
        go = lambda a, pin, t: live_control(a, pin, run=fake, pin_path=pp, now=t)[0]
        assert go("start", "", 100) == 503 and not calls              # no PIN file: disabled
        with open(pp, "w") as f:
            f.write("1234\n")
        assert go("start", "0000", 100) == 403 and "open" not in calls
        assert go("start", "1234", 100) == 200 and calls.count("open") == 1
        assert go("start", "1234", 101) == 200 and calls.count("open") == 1   # double tap
        up[0] = True
        assert go("start", "1234", 200) == 200 and calls.count("open") == 1   # already running
        assert go("stop", "1234", 201) == 200 and calls[-1] == "pkill"
        assert go("dance", "1234", 202) == 400
        for _ in range(MAX_BAD_PINS):
            assert go("stop", "9999", 300) == 403
        assert go("stop", "1234", 301) == 429                          # locked
        assert go("stop", "1234", 300 + LOCK_S) == 200                 # unlocks

        sent, answer = [], ["ok"]
        send = lambda c: sent.append(c) or answer[0]
        sw = lambda a, on, pin="1234", t=500: override_control(a, on, pin, send=send, pin_path=pp, now=t)[0]
        assert sw("tv", True, pin="0000") == 403 and not sent          # wrong PIN sends nothing
        assert sw("tv", True) == 200 and sent[-1] == "tv 1"
        assert sw("lamp", False) == 200 and sent[-1] == "lamp 0"
        assert sw("auto", None) == 200 and sent[-1] == "auto"
        n = len(sent)
        assert sw("oven", True) == 400 and sw("tv", "yes") == 400 and len(sent) == n
        answer[0] = "empty"
        assert sw("tv", True) == 409
        answer[0] = None
        assert sw("tv", True) == 503

    status = lambda reply: override_status(send=lambda c, timeout: reply)["forced"]
    assert status("--1-0") == ["tv", "ac"] and status("-----") == []
    assert status(None) is None and status("bad") is None
    _live.update(started=0.0, bad=0, locked_until=0.0)
    real, src, rows = live_running, Source(os.devnull, False), [{"ts": time.time()}]
    try:
        for alive in (True, False):
            globals()["live_running"] = lambda: alive
            assert src.online(rows, time.time()) is alive
    finally:
        globals()["live_running"] = real
    print("live control selftest ok")


def _selftest_capture():
    import tempfile
    with tempfile.TemporaryDirectory() as d:
        raw = os.path.join(d, "live_raw.jpg")
        ev = os.path.join(d, "eval_frames")
        assert "error" in save_capture("sitting", raw, ev)            # bad label rejected
        assert "error" in save_capture("studying", raw, ev)           # no frame -> not live
        with open(raw, "wb") as f:
            f.write(b"\xff\xd8\xff\xd9")                            # a tiny fake jpeg, fresh
        r = save_capture("studying", raw, ev)
        assert r.get("saved", "").startswith("studying_") and r["counts"]["studying"] == 1, r
        saved = save_capture("empty", raw, ev)["saved"]
        man = os.path.join(ev, "labels.csv")
        assert capture_counts(man) == {"studying": 1, "resting": 0, "standing": 0, "empty": 1}
        assert len(captured_files(man)["studying"]) == 1 and captured_files(man)["empty"] == [saved]
        # delete: bad name rejected, real one removes file + manifest row
        assert "error" in delete_capture("../etc/passwd", ev)
        assert delete_capture(saved, ev)["counts"]["empty"] == 0
        assert not os.path.exists(os.path.join(ev, saved))          # file gone
        assert capture_counts(man)["studying"] == 1                 # other row kept
    print("selftest capture ok")


def _selftest_trials():
    import tempfile
    with tempfile.TemporaryDirectory() as d:
        p = os.path.join(d, "trials.csv")
        with open(p, "w", newline="") as f:
            w = csv.DictWriter(f, fieldnames=TRIAL_FIELDS)
            w.writeheader()
            for exp, got in [("A", "A"), ("A", "A"), ("A", "T"), ("B", "B"), ("C", "C")]:
                w.writerow({"time": "t", "expected": exp, "got": got,
                            "correct": str(got == exp), "mode": "PASSIVE", "online": "True",
                            "decide_latency_ms": "", "actuate_latency_ms": ""})
        a = live_accuracy(p)
        assert a["n"] == 5 and a["correct"] == 4 and a["pct"] == 80.0, a
        assert a["per_profile"]["A"] == {"n": 3, "correct": 2, "pct": 66.7, "ci": [20.8, 93.9]}, a["per_profile"]["A"]
        assert a["per_profile"]["T"] is None, a["per_profile"]["T"]   # no T trial -> null
        assert live_accuracy(os.path.join(d, "none.csv")) is None     # no file -> no figure
    print("selftest trials ok")


def _selftest_models():
    import tempfile
    with tempfile.TemporaryDirectory() as d:
        p = os.path.join(d, "m.csv")
        with open(p, "w", newline="") as f:
            f.write("file,true,engine,pred,correct,latency_s,description\n"
                    "a,X,Fast,X,True,1.0,d\nb,X,Fast,Y,False,3.0,d\nc,X,Slow,X,True,10.0,d\n")
        m = model_comparison(p)
        fast = next(e for e in m["engines"] if e["engine"] == "Fast")
        assert fast["n"] == 2 and fast["correct"] == 1 and fast["pct"] == 50.0
        assert fast["latency_s"]["mean"] == 2.0 and fast["latency_s"]["sd"] == 1.41
        assert next(e for e in m["engines"] if e["engine"] == "Slow")["latency_s"]["sd"] is None
        assert fast["series"] == [1.0, 3.0]                     # file order, not sorted
        assert model_comparison(os.path.join(d, "missing.csv")) is None
    print("models selftest ok")


def _selftest_stats():
    import tempfile
    rows = [{"mode": "PASSIVE", "correct": "True", "decide_latency_ms": "40", "actuate_latency_ms": "0.1", "vlm_latency_s": "1.0"},
            {"mode": "PASSIVE", "correct": "True", "decide_latency_ms": "60", "actuate_latency_ms": "0.1", "vlm_latency_s": "2.0"},
            {"mode": "PASSIVE", "correct": "False", "decide_latency_ms": "50", "actuate_latency_ms": "0.1", "vlm_latency_s": ""},
            {"mode": "ACTIVE", "correct": "True", "decide_latency_ms": "30", "actuate_latency_ms": "0.1", "vlm_latency_s": ""}]
    lat = trial_latency(rows)
    assert lat["PASSIVE"]["decide_ms"] == {"n": 3, "mean": 50.0, "sd": 10.0}
    assert lat["PASSIVE"]["total_ms"]["n"] == 2 and lat["PASSIVE"]["total_ms"]["mean"] == 1550.1   # rows without a VLM time are skipped
    assert lat["ACTIVE"]["vlm_s"] is None and lat["ACTIVE"]["total_ms"] == {"n": 1, "mean": 30.1, "sd": None}
    assert wilson(10, 10)[1] == 100.0 and wilson(10, 10)[0] == 72.2 and _summ(rows)["ci"] == wilson(3, 4)
    with tempfile.TemporaryDirectory() as d:
        assert scenario_report(d) is None
        for n in ("scenario_run1.csv", "scenario_run2.csv", "ignored.csv"):
            with open(os.path.join(d, n), "w") as f:
                f.write(FIVE_CSV)
        sc = scenario_report(d)
        want = metrics(parse_log(FIVE_CSV, date.today()), "all")["activation"]["reduction_pct"]
        assert [r["file"] for r in sc["runs"]] == ["scenario_run1.csv", "scenario_run2.csv"]
        assert sc["mean"] == want and sc["sd"] == 0.0
    print("stats selftest ok")


def _selftest_logs():
    import tempfile
    with tempfile.TemporaryDirectory() as d:
        os.makedirs(os.path.join(d, "archive"))
        for rel in ("live_log.csv", "trials.csv", "notes.txt", "archive/run1.csv", "archive/pic.jpg"):
            with open(os.path.join(d, rel), "w") as f:
                f.write("a,b\n1,2\n")
        names = set(log_files(d))
        assert names == {"live_log.csv", "trials.csv", "archive/run1.csv"}, names
        for bad in ("../x.csv", "archive/../live_log.csv", "/etc/passwd", "notes.txt", "archive/pic.jpg"):
            assert bad not in log_files(d)
        assert {r["name"] for r in logs_listing(d)} == names
        assert all(r["bytes"] == 8 for r in logs_listing(d))
    ips = all_ips()
    assert all(re.fullmatch(r"\d+\.\d+\.\d+\.\d+", i) and not i.startswith("127.") for i in ips)
    print("logs selftest ok")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description="LAN state server for app-monitor")
    ap.add_argument("--replay", metavar="CSV", help="serve a fixture instead of live_log.csv")
    ap.add_argument("--port", type=int, default=8000)
    ap.add_argument("--host", default="0.0.0.0", help="address to listen on (scripts/test_usb.sh binds the cable address only)")
    ap.add_argument("--selftest", action="store_true")
    args = ap.parse_args()
    if args.selftest:
        _selftest()
    else:
        SRC = Source(os.path.abspath(args.replay) if args.replay else LOG_PATH, bool(args.replay))
        print(f"state server ({'REPLAY ' + SRC.path if SRC.replay else 'live log'})")
        name = local_name()
        print(f"Phone address: {lan_ip()}  (port {args.port})")
        if name:
            print(f"  or, better: {name}   (keeps working when the IP changes)")
        server = ThreadingHTTPServer((args.host, args.port), Handler)
        server.access = Access()
        server.serve_forever()
