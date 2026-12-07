"""Freeze the dashboard's numbers into web-dashboard/presentation/data.json.

The public Evaluation chapter cannot reach the Mac from other devices, so it shows this copy. Run it, then
`npm run build` in web-dashboard, then scripts/publish_presentation.py.
Uses the server's own functions, so the figures match the dashboard.
"""
import json
import sys
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import state_server as s  # noqa: E402

OUT = ROOT / "web-dashboard" / "presentation" / "data.json"


def snapshot():
    rows = s.Source(s.LOG_PATH).load()
    last = rows[-1]["ts"]
    windows = {}
    # "today" in a frozen copy means the last day that has data, and the page says so.
    for name in ("session", "today", "all"):
        m = s.metrics(rows, name, now=last)
        if m:
            m.pop("accuracy")
            if name == "all":
                m["sessions"] = s.older_sessions() + m["sessions"]
        windows[name] = m
    t = s.trials_report()
    return {
        "taken": datetime.fromtimestamp(last).astimezone().isoformat(timespec="seconds"),
        "windows": windows,
        "trials": {k: t[k] for k in ("overall", "per_path", "latency")},   # not the raw rows
        "scenario": s.scenario_report(),
        "models": s.model_comparison(),
    }


if __name__ == "__main__":
    data = snapshot()
    assert data["trials"]["overall"]["n"] and data["windows"]["all"] and data["scenario"]
    OUT.write_text(json.dumps(data, separators=(",", ":")))
    print(f"{OUT.relative_to(ROOT)}: {OUT.stat().st_size // 1024} KB, data up to {data['taken']}, "
          f"accuracy {data['trials']['overall']['pct']}%, scenario {data['scenario']['mean']}%")
