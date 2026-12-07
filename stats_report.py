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
import statistics as st
import sys
from datetime import date

import state_server as S


def fmt(x, unit):
    return "no data" if x is None else f"{x['mean']:.2f} {unit} SD {'-' if x['sd'] is None else f'{x['sd']:.2f}'} (n={x['n']})"


def accuracy(rows):
    out = {}
    for p in S.TRIAL_PATHS:
        rs = [r for r in rows if r["expected"] == p]
        if rs:
            k = sum(r["correct"] == "True" for r in rs)
            out[p] = (k, len(rs))
    return out


def report_trials(path="trials.csv"):
    rows = list(S._read_trials(path))
    ok = sum(r["correct"] == "True" for r in rows)
    lo, hi = S.wilson(ok, len(rows))
    print(f"ACCURACY  {path}  overall {ok}/{len(rows)} = {100 * ok / len(rows):.1f}%  (95% CI {lo:.1f} to {hi:.1f})")
    for p, (k, n) in accuracy(rows).items():
        print(f"  {p:<10} {k}/{n} = {100 * k / n:.1f}%{'' if n >= 10 else '   <10 trials'}")
    print("LATENCY (mean, sample SD)")
    for mode, d in S.trial_latency(rows).items():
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
        m = S.run_metrics(rows)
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
              "t,A,A,True,PASSIVE,True,40,0.1,1.0\nt,fist,fist,True,ACTIVE,True,30,0.1,\nt,C,A,False,PASSIVE,True,50,0.1,\n")
    rows = list(csv.DictReader(io.StringIO(csvtxt)))
    assert accuracy(rows) == {"A": (1, 1), "C": (0, 1), "fist": (1, 1)}
    assert S.trial_latency(rows)["PASSIVE"]["total_ms"]["n"] == 1     # latency maths is tested in state_server --selftest
    # a finished run: the last decision holds until the last log row (60 s on, then 60 s on again)
    log = "time,mode,profile,light\n10:00:00,PASSIVE,A,1\n10:01:00,PASSIVE,T,1\n10:02:00,VLM,,\n"
    m = S.run_metrics(S.parse_log(log, date(2026, 1, 1)))
    assert m["window"]["seconds"] == 120 and m["activation"]["per_appliance"]["light"]["on_seconds"] == 120
    print("selftest ok")


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[:1] == ["--selftest"]:
        selftest()
    elif a[:1] == ["scenario"] and len(a) > 1:
        scenario(a[1:])
    else:
        report_trials(a[0] if a else "trials.csv")
