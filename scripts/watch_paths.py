"""Prints, once a second, which path the phone is using, from the server's /clients record.
   python3 scripts/watch_paths.py [seconds]      default 150
cable = requests from a 169.254.x.x address, wifi = any other non-local address.
A path counts as 'live' if it asked for /state within the last 2 seconds."""
from local_access import script_headers
import json, sys, time, urllib.request
from datetime import datetime
end = time.time() + int(sys.argv[1] if len(sys.argv) > 1 else 150)
prev = None
while time.time() < end:
    now = time.time()
    try:
        c = json.load(urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:8000/clients", headers=script_headers()), timeout=2))
    except Exception as e:
        c = {}
    live = {"cable": False, "wifi": False}
    for ip, v in c.items():
        if ip.startswith("127."): continue
        t = v["paths"].get("/state")
        if t and now - datetime.fromisoformat(t).timestamp() <= 2:
            live["cable" if ip.startswith("169.254.") else "wifi"] = True
    state = (live["cable"], live["wifi"])
    if state != prev:
        print(time.strftime("%H:%M:%S"), "cable:", "LIVE" if live["cable"] else "-", " wifi:", "LIVE" if live["wifi"] else "-", flush=True)
        prev = state
    time.sleep(0.25)
print("watch finished", flush=True)
