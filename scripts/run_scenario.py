"""The scripted 10-minute session of docs/SCENARIO.md with spoken cues.

Starts and stops the live system through the running state_server, saves this run's rows to
archive/scenario_runN.csv and scores it. An interrupted run is saved as scenario_aborted_*.csv.
  venv/bin/python scripts/run_scenario.py
  venv/bin/python scripts/run_scenario.py --selftest    fake clock, no camera, no sound
"""
from local_access import script_headers
import json
import os
import subprocess
import sys
import time
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
import state_server as S

STEPS = [(0, "Sit at the desk"), (120, "Stand up and walk around"), (180, "Lie down on the bed"),
         (300, "Leave the room"), (420, "Come back and sit at the desk"), (540, "Stand up and walk around")]
END = 600


def call(path, body=None):
    req = urllib.request.Request("http://localhost:8000" + path, headers={**script_headers(), "Content-Type": "application/json"},
                                 data=None if body is None else json.dumps(body).encode())
    with urllib.request.urlopen(req, timeout=10) as r:
        return json.load(r)


def say(text):
    print(time.strftime("%H:%M:%S"), text, flush=True)
    subprocess.run(["say", text])


def read(path):
    with open(path) as f:
        return f.readlines()


def session(root, call=call, say=say, now=time.time, sleep=time.sleep):
    """Run the script. Returns (saved file, completed)."""
    log = os.path.join(root, "live_log.csv")
    pin = read(os.path.join(root, "live_pin.txt"))[0].strip()
    if call("/live")["running"]:
        raise SystemExit("The live system is already running. Stop it first.")
    n0 = len(read(log))
    done = False
    try:
        say("Starting the system. Sit at the desk and wait.")
        call("/live", {"action": "start", "pin": pin})
        t = now()
        while len(read(log)) == n0:               # the clock starts at the first log row
            if now() - t > 90:
                say("The system did not start. Check the Terminal window.")
                return None, False
            sleep(0.5)
        t0, steps = now(), list(STEPS)
        while now() - t0 < END:
            if steps and now() - t0 >= steps[0][0]:
                cue = steps.pop(0)[1]
                say(cue + " now. " + cue + ".")
            if now() - t0 > 15 and not call("/live")["running"]:
                say("The system stopped early. This run does not count.")
                break
            sleep(1)
        else:
            done = True
    finally:
        call("/live", {"action": "stop", "pin": pin})
        for _ in range(20):
            if not call("/live")["running"]:
                break
            sleep(0.5)
        lines = read(log)
        out = None
        if len(lines) > n0:
            folder = os.path.join(root, "archive")
            os.makedirs(folder, exist_ok=True)
            n = 1
            while os.path.exists(os.path.join(folder, f"scenario_run{n}.csv")):
                n += 1
            name = f"scenario_run{n}.csv" if done else time.strftime("scenario_aborted_%H%M%S.csv")
            out = os.path.join(folder, name)
            with open(out, "w") as f:
                f.writelines([lines[0]] + lines[n0:])
    if done:
        say("Test finished. Thank you.")
    return out, done


def selftest():
    import tempfile
    for completes in (True, False):
        with tempfile.TemporaryDirectory() as d:
            clock, up, said = [0.0], [False], []
            log = os.path.join(d, "live_log.csv")
            with open(log, "w") as f:
                f.write("time,mode\nold,VLM\n")
            with open(os.path.join(d, "live_pin.txt"), "w") as f:
                f.write("1\n")

            def fake(path, body=None):
                if body:
                    up[0] = body["action"] == "start"
                return {"running": up[0]}

            def nap(s):
                clock[0] += s
                if up[0]:
                    with open(log, "a") as f:
                        f.write(f"{clock[0]:.0f},VLM\n")
                if not completes and clock[0] > 200:
                    up[0] = False

            out, done = session(d, call=fake, say=lambda x: said.append((clock[0], x)), now=lambda: clock[0], sleep=nap)
            assert done is completes and not up[0]
            assert os.path.basename(out).startswith("scenario_run1" if completes else "scenario_aborted")
            assert read(out)[0] == "time,mode\n" and "old,VLM\n" not in read(out)
            if completes:
                cues = [(t, x) for t, x in said if " now. " in x]
                assert [x.split(" now.")[0] for _, x in cues] == [c for _, c in STEPS]
                assert all(abs((t - cues[0][0]) - at) <= 1 for (t, _), (at, _) in zip(cues, STEPS))
    print("selftest ok")


def main():
    subprocess.Popen(["caffeinate", "-dims", "-w", str(os.getpid())])   # the Mac must not sleep
    old = subprocess.run(["osascript", "-e", "output volume of (get volume settings)"],
                         capture_output=True, text=True).stdout.strip()
    subprocess.run(["osascript", "-e", "set volume output volume 75"])
    try:
        out, done = session(ROOT)
    finally:
        if old.isdigit():
            subprocess.run(["osascript", "-e", f"set volume output volume {old}"])
    print("saved:", out, "| completed:", done)
    if out:
        with open(out) as f:
            rows = S.parse_log(f.read(), __import__("datetime").date.today())
        for r in rows:
            if r["mode"] != "VLM":
                s = int(r["ts"] - rows[0]["ts"])
                print(f"  +{s // 60}:{s % 60:02d} {r['mode']} {r.get('profile', '')}")
    if done:
        subprocess.run([sys.executable, os.path.join(ROOT, "stats_report.py"), "scenario", out])


if __name__ == "__main__":
    selftest() if "--selftest" in sys.argv else main()
