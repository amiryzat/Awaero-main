#!/usr/bin/env python3
"""Live USB / WiFi failover test. Start it, then plug the cable in and pull it out.

    python3 scripts/live_failover_test.py            one plug-and-unplug cycle, then exits
    python3 scripts/live_failover_test.py --cycles 3
    python3 scripts/live_failover_test.py --selftest

It stays in the shell and watches by itself: the Mac sees the cable as an interface with a
169.254.x.x address, and the server (GET /clients) records the exact millisecond of every
request the phone makes. Nothing has to be typed when you plug or unplug.

For each cycle it reports:
  plug   : how long after the cable appeared until the phone's data arrived over the cable
  unplug : the longest silence in the phone's data (any path) around the moment the cable
           went away, and how long until WiFi data arrived. This is what the viewer would feel.

Exit code 0 = every cycle passed, 1 = a cycle failed, 2 = the phone is not talking to the Mac.
The phone must be unlocked with the Awaero app open.
"""
from local_access import script_headers
import json
import re
import subprocess
import sys
import time
import urllib.request

PLUG_MAX_S = 5.0        # cable data must arrive within this long after the cable appears...
APP_LAG_MAX_S = 3.0     # ...or, if the USB link itself was slow, within this long after the link became usable
UNPLUG_GAP_MAX_S = 1.5  # the phone's data may not go silent longer than this around an unplug
UNPLUG_WIFI_MAX_S = 2.0
WINDOW_BEFORE_S, WINDOW_AFTER_S = 1.0, 5.0


def cable_up():
    """True when an interface with a link-local address is active: the iPhone over USB."""
    out = subprocess.run(["ifconfig"], capture_output=True, text=True).stdout
    for blk in re.split(r"\n(?=\S)", out):
        if re.search(r"inet 169\.254\.\d+\.\d+ ", blk) and "status: active" in blk:
            return True
    return False


def cable_info():
    out = subprocess.run(["ifconfig"], capture_output=True, text=True).stdout
    for blk in re.split(r"\n(?=\S)", out):
        m = re.search(r"inet (169\.254\.\d+\.\d+) ", blk)
        if m:
            return f"{blk.split(':')[0]} {m.group(1)} " + ("active" if "status: active" in blk else "NOT active")
    return "none"


def health_ips():
    try:
        return json.load(urllib.request.urlopen("http://127.0.0.1:8000/health", timeout=2)).get("ips")
    except Exception:
        return None


def phone_cable_ips():
    """Link-local addresses the phone has used over the cable (from the server's record)."""
    return [ip for ip in (clients() or {}) if ip.startswith("169.254.")]


def ping_ok(ip):
    return subprocess.run(["ping", "-c", "1", "-W", "300", ip], capture_output=True).returncode == 0


def clients():
    try:
        return json.load(urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:8000/clients", headers=script_headers()), timeout=2))
    except Exception:
        return None


def state_times(c):
    """{'cable': ms or None, 'wifi': ms or None}: newest /state arrival per kind of path."""
    best = {"cable": None, "wifi": None}
    for ip, v in (c or {}).items():
        if ip.startswith("127."):
            continue
        t = v.get("ms", {}).get("/state")
        kind = "cable" if ip.startswith("169.254.") else "wifi"
        if t and (best[kind] is None or t > best[kind]):
            best[kind] = t
    return best


def analyse_unplug(arrivals, t_unplug_ms):
    """arrivals: sorted [(ms, kind)]. Returns (longest silence in s, seconds from the unplug to the
    first WiFi arrival or None). The silence is measured over the window around the unplug."""
    lo, hi = t_unplug_ms - WINDOW_BEFORE_S * 1000, t_unplug_ms + WINDOW_AFTER_S * 1000
    times = [t for t, _ in arrivals if lo <= t <= hi]
    edges = [lo] + times + [hi]
    longest = max((b - a) for a, b in zip(edges, edges[1:])) / 1000.0
    wifi = [t for t, k in arrivals if k == "wifi" and t >= t_unplug_ms]
    return longest, ((wifi[0] - t_unplug_ms) / 1000.0 if wifi else None)


def say(msg):
    print(time.strftime("%H:%M:%S"), msg, flush=True)


def selftest():
    # steady 600 ms arrivals on both paths, cable pulled at t=10000: WiFi never stops -> no silence
    arr = sorted([(t, "cable") for t in range(7000, 10000, 600)] + [(t, "wifi") for t in range(7100, 16000, 600)])
    gap, wifi = analyse_unplug(arr, 10000)
    assert gap <= 0.7 and wifi is not None and wifi <= 0.6, (gap, wifi)
    # WiFi only starts 3 s after the unplug: a 3 s silence
    arr = sorted([(t, "cable") for t in range(7000, 10000, 600)] + [(t, "wifi") for t in range(13100, 16000, 600)])
    gap, wifi = analyse_unplug(arr, 10000)
    assert gap >= 3.0 and wifi >= 3.0, (gap, wifi)
    # nothing at all after the unplug: the whole window after it is silence
    gap, wifi = analyse_unplug([(t, "cable") for t in range(7000, 10000, 600)], 10000)
    assert gap >= 5.0 and wifi is None, (gap, wifi)
    print("selftest ok")


def main():
    if "--selftest" in sys.argv:
        return selftest()
    cycles = int(sys.argv[sys.argv.index("--cycles") + 1]) if "--cycles" in sys.argv else 1
    if clients() is None:
        say("The state server is not answering on localhost:8000. Run scripts/server_autostart.sh status")
        sys.exit(2)

    arrivals = []                       # (ms, kind) for every new /state from the phone
    last = {"cable": None, "wifi": None}
    results = []

    def poll():
        now = state_times(clients())
        for kind in ("cable", "wifi"):
            if now[kind] and now[kind] != last[kind]:
                arrivals.append((now[kind], kind))
                last[kind] = now[kind]
        return now

    poll()
    time.sleep(0.5)
    poll()
    if not arrivals or time.time() * 1000 - arrivals[-1][0] > 5000:
        say("The phone is not talking to the Mac right now. Unlock it and open the Awaero app, then run this again.")
        sys.exit(2)
    say("phone is connected. Waiting for you to plug the cable in" + (f" ({cycles} cycles)" if cycles > 1 else "") + "...")

    prev = cable_up()
    if prev:
        say("the cable is already plugged in. Unplug it first, and I will wait for the next plug-in.")

    def wait_edge(want):
        """Block until the cable goes from not-want to want. One reading per loop, compared with the
        previous reading, so an edge between two checks can never be missed."""
        nonlocal prev
        while True:
            cur = cable_up()
            poll()
            edge = cur == want and prev != want
            prev = cur
            if edge:
                return time.time() * 1000
            time.sleep(0.05)

    for n in range(1, cycles + 1):
        t_plug = wait_edge(True)
        say(f"[{n}] cable PLUGGED IN. Waiting for the phone's data to arrive over the cable...")
        got, link_ready = None, None
        ips = phone_cable_ips()
        while time.time() * 1000 - t_plug < 40000 and got is None:
            poll()
            got = next((t for t, k in arrivals if k == "cable" and t >= t_plug), None)
            if link_ready is None and ips and any(ping_ok(ip) for ip in ips):
                link_ready = time.time() * 1000
            time.sleep(0.05)
        if got is None:
            say(f"[{n}] FAIL: no data over the cable within 40 s. Diagnostics:")
            say(f"      Mac cable interface: {cable_info()}")
            say(f"      Mac addresses the server reports: {health_ips()}")
            say(f"      could the Mac reach the phone over the cable? " + ("yes, after %.1f s" % ((link_ready - t_plug) / 1000) if link_ready else "NO (ping failed the whole time)"))
            say(f"      requests seen from the phone: " + json.dumps({ip: sorted(v['paths']) for ip, v in (clients() or {}).items() if not ip.startswith('127.')}))
            say("      On the phone, Settings, Connections shows which paths it thinks are alive.")
            results.append(False)
        else:
            dt = (got - t_plug) / 1000.0
            if link_ready is not None and link_ready < got:
                lag = (got - link_ready) / 1000.0
                link = (link_ready - t_plug) / 1000.0
            else:
                lag, link = None, None
            ok = dt <= PLUG_MAX_S or (lag is not None and lag <= APP_LAG_MAX_S)
            extra = f" (the USB link itself took {link:.1f} s to become usable, the app then needed {lag:.1f} s)" if link is not None else ""
            say(f"[{n}] {'PASS' if ok else 'FAIL'}: data arrived over the cable {dt:.1f} s after plugging in{extra}")
            results.append(ok)

        # wait for the unplug
        say(f"[{n}] now pull the cable out when you like...")
        t_unplug = wait_edge(False)
        say(f"[{n}] cable UNPLUGGED. Watching the phone for {WINDOW_AFTER_S:.0f} s...")
        while time.time() * 1000 - t_unplug < WINDOW_AFTER_S * 1000 + 300:
            poll()
            time.sleep(0.05)
        gap, wifi = analyse_unplug(sorted(arrivals), t_unplug)
        ok = gap <= UNPLUG_GAP_MAX_S and wifi is not None and wifi <= UNPLUG_WIFI_MAX_S
        say(f"[{n}] {'PASS' if ok else 'FAIL'}: longest silence in the phone's data {gap:.2f} s (limit {UNPLUG_GAP_MAX_S} s), "
            f"WiFi data " + (f"arrived {wifi:.2f} s after the unplug" if wifi is not None else "NEVER arrived"))
        results.append(ok)

    say("RESULT: " + ("ALL PASSED" if all(results) else "FAILED") + f" ({sum(results)}/{len(results)} checks)")
    sys.exit(0 if all(results) else 1)


if __name__ == "__main__":
    main()
