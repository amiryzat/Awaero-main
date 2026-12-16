# Awaero: links and commands

## Links

| What | Link |
|---|---|
| Presentation (public, anyone can open) | https://awaero-presentation.vercel.app |
| All results, explained (the Evaluation tab) | https://awaero-presentation.vercel.app/#evaluation |
| Live evaluation on the Mac after signing in at localhost | http://localhost:8000/presentation.html#evaluation |
| Presentation on the Mac (has your speaker notes) | http://localhost:8000/presentation.html |
| Dashboard (Home has the camera and the decision steps; there is no Live page now) | http://localhost:8000/ |
| Dashboard from phone or another laptop (same Wi-Fi) | http://Amirv-Mac.local:8000/ |
| GitHub (public) | https://github.com/amiryzat/Awaero-main |

For the dashboard and iPhone app, open [the login instructions](CONNECTIVITY.md#local-sign-in).
If the .local address fails, use the current IP from `scripts/server_autostart.sh status`.
The public presentation uses saved results. Use the local link above for live data.

## Commands

Run this first in any new Terminal window:

```
cd ~/fyp-prototype
```

### Live system

| What | Command |
|---|---|
| Start (or use Start on the dashboard Home page; PIN is in `live_pin.txt`) | `venv/bin/python live_system.py` |
| Stop (or press `q` in the camera window) | `pkill -INT -f live_system.py` |
| Check which camera is which | `venv/bin/python camera.py probe` |
| Test the LEDs, screens and fan (live system stopped) | `venv/bin/python scripts/hardware_test.py` |
| Test the LEDs only, no motor | `venv/bin/python scripts/led_test.py` |

### Dashboard server (starts by itself when you log in)

| What | Command |
|---|---|
| Is it running? | `scripts/server_autostart.sh status` |
| Restart it | `launchctl kickstart -k gui/$(id -u)/com.awaero.state-server` |

### Results

| What | Command |
|---|---|
| Accuracy and latency | `venv/bin/python stats_report.py` |
| Score the 10-minute run | `venv/bin/python stats_report.py scenario archive/scenario_run1.csv` |
| Model of the 10-minute run | `venv/bin/python scripts/simulate_scenario.py` |
| Do a new 10-minute spoken run (turns on camera) | `venv/bin/python scripts/run_scenario.py` |

### Presentation

| What | Command |
|---|---|
| Open the public one | `open https://awaero-presentation.vercel.app` |
| Refresh the saved numbers on the Evaluation tab (then rebuild and publish) | `venv/bin/python scripts/snapshot_data.py` |
| Rebuild after editing | `(cd web-dashboard && npm run build)` |
| Publish to Vercel | `python3 scripts/publish_presentation.py` |
| All three in one go | `venv/bin/python scripts/snapshot_data.py && (cd web-dashboard && npm run build) && python3 scripts/publish_presentation.py` |

### Chapter 4

| What | Command |
|---|---|
| Open the current PDF | `open chapter4/chapter4_results_revised.pdf` |
| Rebuild after editing the `.md` | `venv/bin/python chapter4/build.py chapter4_results_revised.md` |
| What is still missing | `open chapter4/HANDOFF.md` |

### iPhone app (do this before any demo; it stops working after 7 days)

Plug in the iPhone 17, then:

```
(cd awaero-app && npm run ios:phone)
```
