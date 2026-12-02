"""RO3 numbers from the CSVs, re-runnable after every new trial run.

  python stats_report.py                 accuracy + latency (mean, SD) from trials.csv
  python stats_report.py scenario LOG..  Simulated Appliance Activation Reduction per scripted run
  python stats_report.py --selftest

Latency definition (thesis 3.2.5, mean and SD per mode): trigger-to-hardware =
VLM read + decide + actuate for PASSIVE (only trials that logged vlm_latency_s),
decide + actuate for ACTIVE. It starts at the first correct VLM read, not at the
operator's movement, and excludes the deliberate 2-read debounce and the unoccupied delay.
"""
import csv
import math
import statistics as st
import sys
from datetime import date

import state_server as S


def wilson(k, n, z=1.96):
    if n == 0:
        return (0.0, 0.0)
    p, d = k / n, 1 + z * z / n
    c, a = p + z * z / (2 * n), z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))
    return ((c - a) / d * 100, (c + a) / d * 100)


def ms(v):
    """n, mean, sample SD (n-1). SD is None for a single value."""
    if not v:
        return None
    return {"n": len(v), "mean": st.mean(v), "sd": st.stdev(v) if len(v) > 1 else None}


def fmt(x, unit):
    return "no data" if x is None else f"{x['mean']:.2f} {unit} SD {'-' if x['sd'] is None else f'{x['sd']:.2f}'} (n={x['n']})"


def num(r, k):
    try:
        return float(r[k])
    except (KeyError, ValueError, TypeError):
        return None


def accuracy(rows):
    out = {}
    for p in S.TRIAL_PATHS:
        rs = [r for r in rows if r["expected"] == p]
        if rs:
            k = sum(r["correct"] == "True" for r in rs)
            out[p] = (k, len(rs))
    return out


def latency(rows):
    res = {}
    for mode in ("PASSIVE", "ACTIVE"):
        rs = [r for r in rows if r["mode"] == mode]
        dec = [num(r, "decide_latency_ms") for r in rs if num(r, "decide_latency_ms") is not None]
        act = [num(r, "actuate_latency_ms") for r in rs if num(r, "actuate_latency_ms") is not None]
        if mode == "PASSIVE":
            tot = [num(r, "vlm_latency_s") * 1000 + num(r, "decide_latency_ms") + num(r, "actuate_latency_ms")
                   for r in rs if None not in (num(r, "vlm_latency_s"), num(r, "decide_latency_ms"), num(r, "actuate_latency_ms"))]
            vlm = [num(r, "vlm_latency_s") for r in rs if num(r, "vlm_latency_s") is not None]
        else:
            tot = [num(r, "decide_latency_ms") + num(r, "actuate_latency_ms")
                   for r in rs if None not in (num(r, "decide_latency_ms"), num(r, "actuate_latency_ms"))]
            vlm = []
        res[mode] = {"decide_ms": ms(dec), "actuate_ms": ms(act), "vlm_s": ms(vlm), "total_ms": ms(tot)}
    return res


def report_trials(path="trials.csv"):
    rows = list(S._read_trials(path))
    ok = sum(r["correct"] == "True" for r in rows)
    lo, hi = wilson(ok, len(rows))
    print(f"ACCURACY  {path}  overall {ok}/{len(rows)} = {100 * ok / len(rows):.1f}%  (95% CI {lo:.1f} to {hi:.1f})")
    for p, (k, n) in accuracy(rows).items():
        print(f"  {p:<10} {k}/{n} = {100 * k / n:.1f}%{'' if n >= 10 else '   <10 trials'}")
    print("LATENCY (mean, sample SD)")
    for mode, d in latency(rows).items():
        print(f"  {mode}: decide {fmt(d['decide_ms'], 'ms')}")
        print(f"          actuate {fmt(d['actuate_ms'], 'ms')}")
        if mode == "PASSIVE":
            print(f"          VLM {fmt(d['vlm_s'], 's')}")
        print(f"          trigger-to-hardware {fmt(d['total_ms'], 'ms')}")


def scenario(paths):
    reds = []
    for p in paths:
        with open(p) as f:
            rows = S.parse_log(f.read(), date.fromtimestamp(__import__("os").path.getmtime(p)))
        m = S.metrics(rows, "all")
        if not m:
            print(f"{p}: no decisions")
            continue
        a = m["activation"]
        reds.append(a["reduction_pct"])
        dist = {k: f"{v['seconds']:.0f}s" for k, v in m["profile_distribution"].items()}
        per = ", ".join(f"{k} {v['reduction_pct']}%" for k, v in a["per_appliance"].items())
        print(f"{p}: {m['window']['seconds']:.0f} s window, reduction {a['reduction_pct']}%  [{per}]  dwell {dist}")
    if len(reds) > 1:
        print(f"RUNS n={len(reds)}  mean {st.mean(reds):.1f}%  SD {st.stdev(reds):.1f}  range {min(reds)} to {max(reds)}")


def selftest():
    import io
    csvtxt = ("time,expected,got,correct,mode,online,decide_latency_ms,actuate_latency_ms,vlm_latency_s\n"
              "t,A,A,True,PASSIVE,True,40,0.1,1.0\nt,A,A,True,PASSIVE,True,60,0.1,2.0\n"
              "t,fist,fist,True,ACTIVE,True,30,0.1,\nt,C,A,False,PASSIVE,True,50,0.1,\n")
    rows = list(csv.DictReader(io.StringIO(csvtxt)))
    lat = latency(rows)
    assert lat["PASSIVE"]["decide_ms"]["n"] == 3 and abs(lat["PASSIVE"]["decide_ms"]["mean"] - 50) < 1e-9
    assert lat["PASSIVE"]["total_ms"]["n"] == 2                      # only rows with a VLM latency
    assert abs(lat["PASSIVE"]["total_ms"]["mean"] - 1550.1) < 1e-6   # (1040.1 + 2060.1) / 2
    assert lat["ACTIVE"]["vlm_s"] is None and lat["ACTIVE"]["total_ms"]["sd"] is None
    assert accuracy(rows) == {"A": (2, 2), "C": (0, 1), "fist": (1, 1)}
    lo, hi = wilson(10, 10)
    assert hi == 100.0 or hi > 99.9 and 70 < lo < 75
    print("selftest ok")


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[:1] == ["--selftest"]:
        selftest()
    elif a[:1] == ["scenario"] and len(a) > 1:
        scenario(a[1:])
    else:
        report_trials(a[0] if a else "trials.csv")
