#!/bin/bash
# Keep state_server.py running: starts at login and restarts if it dies.
#   scripts/server_autostart.sh install     set it up (and start it now)
#   scripts/server_autostart.sh uninstall   remove it
#   scripts/server_autostart.sh status      is it running, and what does /health say
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LABEL="com.awaero.state-server"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
DOMAIN="gui/$(id -u)"

case "${1:-status}" in
  install)
    mkdir -p "$HOME/Library/LaunchAgents"
    cat > "$PLIST" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key><array><string>$ROOT/venv/bin/python</string><string>$ROOT/state_server.py</string></array>
  <key>WorkingDirectory</key><string>$ROOT</string>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>/tmp/awaero-state-server.log</string>
  <key>StandardErrorPath</key><string>/tmp/awaero-state-server.log</string>
</dict></plist>
PL
    pkill -f "state_server.py" 2>/dev/null || true
    launchctl bootout "$DOMAIN/$LABEL" 2>/dev/null || true
    launchctl bootstrap "$DOMAIN" "$PLIST"
    echo "installed: $PLIST"
    ;;
  uninstall)
    launchctl bootout "$DOMAIN/$LABEL" 2>/dev/null || true
    rm -f "$PLIST"
    echo "removed"
    ;;
  status)
    launchctl print "$DOMAIN/$LABEL" 2>/dev/null | grep -E "state =|pid =" || echo "not installed"
    curl -s -m3 localhost:8000/health || echo "server not answering"
    echo
    ;;
esac
