#!/bin/bash
# Automated USB-cable test for the phone app.
#
# The server is restarted so it listens ONLY on the cable's address. Over WiFi the Mac is then
# unreachable, so the phone can connect only through the cable, whether or not its WiFi is on.
# The script launches the app and reads /clients to see which address the phone really used.
#
#   scripts/test_usb.sh          needs the cable plugged in and the phone unlocked
#
# Exit 0 = PASS, 1 = FAIL, 2 = cable not found. The normal server is always restored afterwards.
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; cd "$ROOT"
DEVICE="${AWAERO_DEVICE:-00008150-00021CC836F3C01C}"
BUNDLE="com.amiryzat.awaero"
LABEL="com.awaero.state-server"; DOMAIN="gui/$(id -u)"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
say() { printf '%s\n' "$*"; }

# 1. The cable: an active interface with a link-local (169.254.x.x) address. That is how the
#    iPhone appears on the Mac over USB. The phone's own address is learned from its requests.
FIND_CABLE='
import re, subprocess
out = subprocess.run(["ifconfig"], capture_output=True, text=True).stdout
for blk in re.split(r"\n(?=\S)", out):
    m = re.match(r"(\w+):", blk)
    a = re.search(r"inet (169\.254\.\d+\.\d+) ", blk)
    if m and a and "status: active" in blk:
        print(m.group(1), a.group(1))
        break
'
read -r CABLE_IF CABLE_IP < <(python3 -c "$FIND_CABLE")
if [ -z "${CABLE_IP:-}" ]; then
  say "FAIL(2): no USB link to a phone found. Plug in the cable, unlock the phone, tap Trust."
  exit 2
fi
say "cable: $CABLE_IF  Mac $CABLE_IP"

WIFI_IP="$(ipconfig getifaddr en0 2>/dev/null || true)"
WAS_AUTOSTART=0; [ -f "$PLIST" ] && WAS_AUTOSTART=1
TEST_PID=""
cleanup() {
  [ -n "$TEST_PID" ] && kill "$TEST_PID" 2>/dev/null
  pkill -f "state_server.py --host" 2>/dev/null
  if [ "$WAS_AUTOSTART" = 1 ]; then
    launchctl bootstrap "$DOMAIN" "$PLIST" 2>/dev/null
  else
    (nohup venv/bin/python state_server.py >/tmp/state_server.log 2>&1 &)
  fi
  sleep 2
  if curl -s -m3 localhost:8000/health >/dev/null; then say "normal server restored"
  else say "WARNING: normal server not answering, run scripts/server_autostart.sh install"; fi
}
trap cleanup EXIT

# 2. Cable-only server
launchctl bootout "$DOMAIN/$LABEL" 2>/dev/null
pkill -f "state_server.py" 2>/dev/null
sleep 1
venv/bin/python state_server.py --host "$CABLE_IP" >/tmp/test_usb_server.log 2>&1 &
TEST_PID=$!
for _ in $(seq 1 20); do curl -s -m1 "http://$CABLE_IP:8000/health" >/dev/null && break; sleep 0.5; done
if ! curl -s -m2 "http://$CABLE_IP:8000/health" >/dev/null; then
  say "FAIL: test server did not start (see /tmp/test_usb_server.log)"; exit 1
fi
if [ -n "$WIFI_IP" ]; then
  if curl -s -m2 "http://$WIFI_IP:8000/health" >/dev/null; then
    say "FAIL: server still reachable over WiFi, so this test would prove nothing"; exit 1
  fi
  say "check: Mac is NOT reachable over WiFi ($WIFI_IP), only over the cable ($CABLE_IP)"
fi

# 3. Launch the app (a locked phone refuses, so retry), then watch who connects.
LAUNCHED=0
for i in 1 2 3; do
  if xcrun devicectl device process launch --device "$DEVICE" --terminate-existing "$BUNDLE" 2>&1 | grep -q "Launched application"; then
    LAUNCHED=1; break
  fi
  say "launch refused (phone locked?), retry $i"; sleep 5
done
if [ "$LAUNCHED" != 1 ]; then say "FAIL: could not launch the app. Unlock the phone."; exit 1; fi
say "app launched, waiting for it to connect over the cable..."

WATCH='
from scripts.local_access import script_headers
import json, sys, time, urllib.request
cable = sys.argv[1]
need = {"/health", "/state", "/logs"}
c = {}
for _ in range(60):
    time.sleep(1)
    try:
        c = json.load(urllib.request.urlopen(urllib.request.Request("http://%s:8000/clients" % cable, headers=script_headers()), timeout=2))
    except Exception:
        continue
    hit = [ip for ip, v in c.items() if ip.startswith("169.254.") and need <= set(v["paths"])]
    if hit:
        print("PASS", hit[0], sorted(c[hit[0]]["paths"]))
        break
else:
    print("FAIL clients seen:", {k: sorted(v["paths"]) for k, v in c.items() if k != "127.0.0.1"})
'
RESULT="$(python3 -c "$WATCH" "$CABLE_IP")"
say "$RESULT"
case "$RESULT" in
  PASS*) say "PASS: the phone reached the Mac through the USB cable only"; exit 0 ;;
  *)     say "FAIL: the phone did not connect over the cable"; exit 1 ;;
esac
