# FYP Progress - Vision-Based Smart Power Management

Last updated: 2026-12-16 (web appliance switches; Codex's sign-in gate and four-tab phone noted)

**2026-12-16 (hardware and desk rule, committed):** firmware gained a 2 s hardware watchdog, an I2C
timeout, one screen recovery after the fan stops, fan value 2 (yellow LED without the motor) and an
LCD off command, which `display_node.py` sends on exit (`docs/WIRING.md`). Bench tests:
`scripts/hardware_test.py` and `scripts/led_test.py`. `scene_activity.py`: with several people in
view, someone described "at a desk" now wins over someone on a bed or couch. Replayed over 8,080
saved descriptions: 284 change, all with more than one person in them. Firmware compiles (15,314 B
flash, 1,017 B RAM) and all self-tests pass; the board was not retested in this session.

**2026-12-16 (phone Stats):** the same ring chart as the web, a separate Session timeline card, and charts
that play when scrolled to. See `awaero-app/PROGRESS.md`.

**2026-12-16 (web Home):** the Live page was merged into Home: camera, Start/Stop and switches at the top,
then the decision steps. See `web-dashboard/PRD.md` Section 17.

**2026-12-16 (web logo):** the mark sits beside a smaller AWAERO in the sidebar and top bar.

**2026-12-16 (web Stats, scroll):** every Stats chart now animates when scrolled into view, not on page
load. See `web-dashboard/PRD.md` Section 16.

**2026-12-16 (web Trials and Capture):** redesigned to match the phone in the web's own style. Undo last
and removing a frame both ask first. See `web-dashboard/PRD.md` Section 15.

**2026-12-16 (web Stats):** Profile distribution is an animated ring chart instead of bars, same numbers.
See `web-dashboard/PRD.md`.

**2026-12-16 (web fix):** the web Home tiles showed the last decision as current after a stop (Fan
On with the system off). They now show "-". Introduced the same day with the web switches.

**2026-12-16 (evening):** iPhone Trials tab redesigned: ring tiles with the count or a tick inside,
less text, one accuracy figure. Recording and scoring unchanged. Capture matches Home and asks before
deleting a frame, and so does the web Capture page (clicked in headless Chrome on a copy: Cancel keeps
the frame, OK removes it). `eval_frames/` and the archived CSV logs are now in git. See `awaero-app/PROGRESS.md`.

**2026-12-16 (later):** iPhone Home redesigned: the current state and the camera picture share one
card whose video icon morphs into the detected state on start (with a loading ring, and no more
frozen picture after Stop), the appliances are two-column tiles with smaller switches, the pipeline is below. "Automatic"
labels removed; "Back to automatic" shows only when something is set by hand. Web unchanged. See
`awaero-app/PROGRESS.md`.

**2026-12-16:** The five web Home tiles are now live switches (same `/override` endpoint as the
iPhone, PIN from `localStorage.awaero_pin` shared with Start/Stop, "Back to automatic" button,
"Set by you" / "Automatic" labels from GET `/override`). Source:
`web-dashboard/src/ui/ApplianceSwitches.tsx`. Server, firmware and phone app unchanged.
Verified `tsc`, `npm run build`, `state_server.py --selftest`. Not verified: a real click
against the running system.

**2026-12-15 (Codex):** Four native iPhone tabs (Home, Stats, Trials, Settings), tab-switch
flicker fix, animated launch logo, and a real server-password sign-in on both the dashboard
and the phone. See `awaero-app/PROGRESS.md` and `docs/CONNECTIVITY.md#local-sign-in`.

**2026-12-09:** web dashboard restyled (`web-dashboard/design/ventriloc.md` for type and shapes,
phone app colours). `live_system.py` now logs its starting state, so the dashboard no longer shows
the previous run's last decision. Details and what is not verified: top of `CONTEXT.md`.

**2026-12-08 early hours:** app manual override (`manual_override.py`, `/override`), desk lamp
debounce and logging, "Latency by session" chart on phone and web, results moved into the
presentation's Evaluation tab in plain words, TechText title. Details, web file map and what is not
verified: top of `CONTEXT.md`.

**2026-12-07 late night:** presentation restored (commit 42a294c), updated with the scripted result,
given live numbers (`web-dashboard/presentation/live.js`) and published to
https://awaero-presentation.vercel.app. Chapter 4 rewritten to Amir's brief
(`chapter4/chapter4_results_revised.*`, builder `chapter4/build.py`); trial audit and open items in
`chapter4/HANDOFF.md`. Added `LINKS.md`. Not verified: Chrome's local-network Allow prompt for the
`?live` link, the cited papers, UiTM page format.

**2026-12-07 night:** REAL scripted session done 2026-12-07 21:27 (`archive/scenario_run1.csv`, 593 s counted): Simulated Appliance Activation Reduction 63.2% mean of 5 (light 39.3, fan 18.0, TV 100, lamp 58.5, AC 100); light+fan+lamp only 38.6%. Simulation was 64.0% / 40.0%. All script profiles appeared in order, changes 5 to 22 s after the cue (includes moving time); gesture mode opened 3 times but no gesture fired. Disclose: 3 earlier attempts that evening were not scored (6.5 min incomplete; 8.4 min with a fist gesture; stopped at 9:59 for other people in the room). Scorer fixed the same evening to count the time after the last change.

**2026-12-07 evening:** Start/Stop button for the live system on the web dashboard and phone app
(PIN protected). Details and what is unverified: top of `CONTEXT.md`.

## Status: working end to end, live-tested on the iPhone 12 + Arduino

One entrypoint, `live_system.py`, runs the five-layer pipeline. Pose decides
presence, a VLM decides posture, gestures override per appliance, and five LEDs
stand in for the light, fan, TV, desk lamp and aircond. The VLM is **Moondream** by default
(`moondream_vlm.py`, decided 2026-11-14); `python live_system.py qwen` runs the
evaluated alternative.

## How it works
- **Camera** (`camera.py`): pinned to index 1 (iPhone 12), verified by probe;
  refuses to fall back to the Mac webcam. Frames are 1920x1080.
- **Detection runs on a 960 px copy**, pose every 2nd frame (GPU headroom for the
  VLM); hands run on the full-res frame (far hands are small); the display stays
  full resolution.
- **Presence = pose** (MediaPipe multi-pose, up to 4 people, containment-based
  duplicate removal). With Moondream, presence must also be CONFIRMED by the VLM
  describing a person within `PRESENCE_CONFIRM_SECONDS` (10 s), because pose
  produces phantom people on furniture at full confidence. Unconfirmed boxes are
  drawn grey. A room is called empty after `EMPTY_SECONDS` (8 s) of no presence.
- **Posture = VLM** (background thread, throttled by `VLM_MIN_INTERVAL`). Its
  answer sets T/A/B; while no answer exists the current profile is HELD.
  Pose still draws a posture label on the box, but it does not drive the LEDs.
- **Mode selection**: a hand raised with knuckles above the person's face
  (eye/ear landmarks) enters ACTIVE. While ACTIVE, any gesture-shaped hand can
  gesture; 6 s with no gesture returns to PASSIVE.
- **Gestures** (from `live_active.py`, with upright/consistency/hold/re-arm
  gates): open palm = TV, peace = light, point = desk lamp, rock = AC, fist =
  all off. An override stays until gestured again or the room empties; the
  overlay shows `[MANUAL]`.
- **Actuation**: `FUSED_APP` maps the profile to (light, fan, tv, lamp, ac) on
  pins 9/10/11/8/7 via `serial_actuator.py` (variadic). The LCD runs on the SAME
  Arduino (`arduino/room_node/room_node.ino`, 0x27); `display_node.py` shares the actuator's
  open port. Policy follows `FYP_Room_Activity_and_Appliance_Decision_Profiles.md`.

| Profile | Meaning | light | fan | tv | lamp | ac |
|---|---|---|---|---|---|---|
| T | transitional (standing / walking) | ON | ON | hold | off | hold |
| A | active (sitting) | ON | ON | off | ON | ON |
| B | resting (lying) | off | ON | off | off | ON |
| C | unoccupied | off | off | off | off | off |

Revised 2026-11-16 to the supervisor's profiles doc. Two deliberate reversals from
the first prototype (pinned by selftest): sitting no longer turns the TV on, and
standing no longer turns the fan off. "hold" = the doc's "No change" (`resolve_hold`
keeps whatever the appliance is doing). AC is an ASSUMED policy (no temp sensor).

## VLM configurations
| | Qwen (`python live_system.py qwen`) | **Moondream (default)** |
|---|---|---|
| model | `qwen3-vl:4b`, thinking off | `moondream`, 60-token cap |
| prompt | one letter + phone flag | "Describe the people in this image." + word-boundary keywords |
| labelled set (12) | 12/12 | 12/12 |
| latency | ~20 s offline, ~12-19 s live | 0.82 s offline, 1.87 s live |
| confirms presence | no (too slow) | yes, 10 s window |
| leaving -> C | 8 s, or never if pose sees phantoms | 10-18 s |

## Hardware (rebuilt 2026-11-21: 5 appliances + LCD + OLED on ONE Uno)
- Board: Arduino UNO, port `/dev/cu.usbmodem1201` (last seen; it changes, run
  `arduino-cli board list`; `serial_actuator.py` finds it by itself), FQBN `arduino:avr:uno`.
- Toolchain: `arduino-cli` (no IDE); Rosetta 2 required for the AVR toolchain.
- 5 LEDs, one colour each (2026-11-30): pin 9 light WHITE, 10 fan YELLOW, 11 tv
  RED, 8 desk lamp GREEN, 7 aircond BLUE. Each pin -> 1 kOhm
  -> LED long leg; short leg -> breadboard blue (-) rail -> one wire to Arduino GND.
  (One shared ground rail because 5 LEDs + LCD exceed the 3 Arduino GND holes.)
- LCD: 16x2 I2C at 0x27, on hardware I2C (SDA->A4, SCL->A5, direct to Arduino).
  GND->blue rail, VCC->red (+) rail (fed from Arduino 5V). Status display.
- OLED: 0.96" SH1106 at 0x3C, on software I2C (SDA->pin 12, SCL->pin 13).
  GND->blue rail, VCC->red (+) rail. Represents the TV appliance: shows content
  when TV=1, blank when TV=0. Uses U8g2 page-buffer mode (low RAM).
  NOTE: sharing hardware I2C between LCD and OLED caused library conflicts; software
  I2C on separate pins was the fix.
- Physical fan: a plain DC motor through an IRF520 MOSFET module, PWM on pin 3.
  The fan value starts it with a short kick, ramps to a steady speed in about 4 s,
  and stops it when off (speed constants in the firmware). The old 28BYJ-48 stepper
  is removed (too slow). Waiting on a 1000 uF capacitor to finish the motor circuit.
- Firmware: `arduino/room_node/room_node.ino`. Accepts `"l,f,t,d,a\n"` for the LEDs
  (variable count; an old `"a,b,c"` still works) and `"top|bottom\n"` for the LCD, at
  9600 baud. The fan value (index 1) also runs the DC motor; the TV value (index 2)
  also drives the OLED. Probes 0x27 at boot and skips LCD calls if none answers.
  RAM figures predate the motor code (1018 bytes globals when last compiled); recompile
  to get new ones. Full pin map in `docs/WIRING.md`.

## Key files
- `live_system.py` - main entrypoint. Pure logic (`decide_mode`, `fuse_label`,
  `control_hand_debug`, `FUSED_APP`) is camera-free; `python live_system.py
  selftest`.
- `moondream_vlm.py` - the default VLM engine: people prompt, keyword labels,
  phone flag, and it saves every judged frame + description
  (`snapshots/vlm/`, `vlm_descriptions.csv`). `python moondream_vlm.py selftest`.
  `live_system.use_qwen()` swaps in `classify_passive` instead.
- `live_passive.py` - pose engine (`analyse` returns box, posture, ratio, face
  y), low-light rescue, smoothing constants. `python live_passive.py selftest`.
- `live_active.py` - gesture engine.
- `classify_passive.py` - Qwen prompts, `ask`/`parse_*`, offline evaluator.
- `camera.py` - pinned index; `python camera.py probe` saves one frame per index.
- `serial_actuator.py`, `arduino/power_leds` - actuation.
- `blender/room_model.py` - 3D room model.
- `state_server.py` - stdlib bridge: JSON API (`/state`, `/history`, `/metrics`,
  `/frame.jpg`), the Trials endpoints (`/trials`, writes `trials.csv`), and it
  serves the built dashboard at `/`. `python state_server.py --selftest`.
- `web-dashboard/` - React + Vite "Awaero" (Home, Live, Stats, Trials). Spec and
  as-built departures: `web-dashboard/PRD.md`. Style: `web-dashboard/design/ventriloc.md`,
  colours from the phone app (`DESIGN.md` is the older style).
  Build with `npm run build`; the server serves `dist/`, never the dev server.
- `archive/` - logs and frames of every test run (evidence for Chapter 4).

## Response time per transition (PROVISIONAL, computed 2026-11-29 from `live_log.csv`)
**Not final.** `live_log.csv` spans 2026-11-15 to 2026-11-21 and mixes code
versions (3 appliances, then 5, before and after the sticky gestures and
exclusive cooling). Only 146 rows record lamp/ac. Redo from one clean run on the
current system before quoting any of this.

Time from the first VLM read that shows the new posture to the profile commit,
plus decide + actuate time at the commit. Log timestamps have 1 s resolution, so
each figure is +/- 1 s. 45 transitions, one run.

| Transition | n | Median (s) | Max (s) | Decide + actuate (ms) |
|---|---|---|---|---|
| A to B | 6 | 5.0 | 6 | 78 |
| A to T | 8 | 5.0 | 6 | 85 |
| B to A | 5 | 6.0 | 6 | 68 |
| B to T | 3 | 5.0 | 6 | 60 |
| C to T | 4 | 2.5 | 4 | 73 |
| T to A | 14 | 4.5 | 6 | 82 |
| T to B | 1 | 5.0 | 5 | 38 |
| T to C | 3 | 13.0 | 15 | 30 |
| A to C | 1 | 14.0 | 14 | 13 |

- Occupied transitions: median 5.0 s, mean 5.3 s. One VLM read is 1.9 s mean
  (p95 2.9 s, max 4.3 s, 1635 reads); the 2-read debounce adds the rest. Decide +
  actuate is under 0.1 s, so the VLM and the debounce dominate.
- Leaving (to C): 13 to 14 s, from the deliberate `EMPTY_SECONDS` hysteresis.
- T to B and A to C have n=1: not a distribution, do not quote as one.
- **Limit:** this starts at the VLM's first correct read, not at the moment the
  person moves. True human-to-LED time needs a timed run (film or stopwatch,
  about 10 transitions per type). Not done.

## Known limitations (be ready for Q&A)
- **2D pose cannot read posture here.** Leaning over a desk compresses the torso
  exactly like lying feet-to-camera; sitting and standing body-extent ratios
  overlap. Posture is the VLM's job for this reason.
- **Pose phantoms**: false people on the chair / clothes rack with landmark
  confidence ~1.00, the same as real people. Only the VLM confirmation removes
  them (Moondream path).
- **Hallway**: the camera sees past the room; a person there counts as present.
- **Darkness**: low-light rescue helps dim rooms, not black ones (IR camera is
  the production answer).
- **Qwen latency**: ~15 s per answer live; posture changes wait for it.
- **Gesture is a toggle, easy to double-fire.** Each gesture flips its appliance
  against the current state (`override[i] = 0 if appl[i] else 1`), so one gesture
  does both on and off. Lowering and re-raising the hand re-arms it, so a palm
  raised twice turns the TV on then off (seen 2026-11-21: open_palm at 15:10:06/
  :15/:22/:33 cycled TV on/off/on/off, one ACTIVE_ENTER per raise). By design, not
  a bug; same operator-timing class as the T-lag. Mitigation: raise once, hold
  briefly, lower.
- **VLM room inventory hallucination (mitigated 2026-12-07).** Moondream
  sometimes lists desk objects ("a laptop, a keyboard") as room furnishings even
  when the person is on the bed/couch, triggering `at_desk=True` and lighting the
  desk lamp. The ON_BED fix in `scene_activity.py` catches descriptions that say
  "on a couch/bed"; if Moondream omits the furniture entirely ("a person sitting")
  it can still misread as STUDYING.

## Run
```bash
source venv/bin/activate
python live_system.py           # the system (Moondream VLM)
python live_system.py qwen      # same, with Qwen3-VL instead
python live_system.py selftest  # logic checks, no camera/board
python camera.py probe          # if the camera indices ever change
# keys: q quit. Do NOT press number keys during a test (camera switch).
```
Needs Ollama running (`brew services start ollama`). Stop the other model first
so they don't share the GPU (`ollama stop qwen3-vl:4b`).

## Re-flash firmware (only if changed)
```bash
arduino-cli compile --fqbn arduino:avr:uno arduino/room_node
arduino-cli upload -p /dev/cu.usbmodem1201 --fqbn arduino:avr:uno arduino/room_node   # port: arduino-cli board list
```
Arduino libs installed: LiquidCrystal I2C 1.1.2, U8g2 2.36.19, DHT sensor
library 1.4.7, Adafruit Unified Sensor.

## Environment
- `venv` (Python 3.12): mediapipe 0.10.21, opencv 4.11.0, numpy 1.26.4,
  pyserial, ollama. Ollama 0.35.0 with `moondream`, `qwen3-vl:2b/4b/8b`.
- Cameras: index 0 MacBook webcam, index 1 iPhone 12 (pinned). iPhone 17
  ("Amvx") excluded.

## Session log
- **2026-12-07 (end)**: Presentation site removed from the repo (verified backup in
  `~/Documents/awaero-presentation-backup`; vite input and two links fixed; tsc and build pass). All commits
  and the logs pushed to the public repo; restore tag `stable-2026-12-07` on 50d89a5. Working tree clean.
- **2026-12-07 (late)**: Self-audit, simulation and shutdown observations. (1) Replayed all 5469 saved
  Moondream descriptions through the old and new `scene_activity.interpret`: found my ON_BED rule
  turned 4 STANDING descriptions into RESTING; fixed (rule skips "standing") with a selftest; after the
  fix only STUDYING to RESTING changes remain (331, mostly "sitting on a bed/couch"). The 19:06:20 A
  to B trial miss is NOT from this change (old and new parser agree; it was the debounce lag after the
  lying phase). (2) Verified `atexit` cleanup on Ctrl-C and on a crash (each close once, idempotent).
  (3) Amir observed: clean close and hard kill both turn all LEDs off; the LEDs stay lit while running
  (heartbeat fine); sitting on the bed reads B. (4) `serial_actuator.py` self-test now cycles the 5
  LEDs. (5) `scripts/simulate_scenario.py`: simulated activation reduction 64.0% ideal, 64.1% with
  measured lag (5 s occupied, 13 s leaving), 40.0% for light+fan+lamp; TV and AC 100% by construction;
  lag cuts both ways. Labelled SIMULATED; lecturer permission is Amir's report. (6) Thesis p.48 requires
  the baseline comparison "using an equivalent test session"; the real run is still wanted by Amir and
  was aborted once at launch (no data). Commits 8047743, d14a728, 4138aea, 2859484 plus the docs commit
  after. Caveman hooks removed from the global settings.
- **2026-12-07 (night)**: Fresh RO3 trials on the fixed code and a shutdown fix. Trials: 90, all 9
  paths at n=10, 79/90 = 87.8% (95% CI 79.4 to 93.0); postures 35/40, gestures 44/50, macro-F1 0.881;
  passive trigger-to-hardware 2390 ms SD 741 (n=23), active 69.8 ms SD 55.1 (n=43). Old set archived
  (`archive/trials_before_fixes_2026-12-07.csv`). Rock was recorded twice (5/10 deleted unarchived,
  then 8/10). Shutdown: LEDs stayed lit after quitting, because `close()` wrote the zeros and closed
  the port at once. Fixes: 150 ms wait in `Actuator.close()`; firmware watchdog (all appliances off
  after 10 s without any line, also covers crash and `kill -9`); `live_system.py` resends the
  appliance state every 3 s so a stall cannot leave the board dark while the Mac thinks it is on.
  Firmware 14908 B flash, 1015 B RAM, uploaded. Selftests pass. Watchdog and close() behaviour on the
  real LEDs: observed by Amir, both the clean close and the hard kill turned everything off. A 70 s live run after
  the change was clean (no errors, correct profiles). The 3 s heartbeat is not visible in the log, but Amir observed the LEDs stay lit while the system runs and go
  dark when it stops, so it works. Sitting on the bed was tested live afterwards: it reads B (resting), not A.
- **2026-12-07 (evening)**: Live test run (Moondream, 10.5 min, 222 log rows, exit 0). Found and fixed
  three bugs: (1) LEDs stayed lit after Ctrl-C because `main()` had no cleanup on abnormal exit; fixed
  with `atexit.register(_cleanup, ...)` so the Arduino always gets 0,0,0,0,0. (2) LCD and OLED stopped
  working halfway through the run (garbage symbols on LCD, OLED not reacting to gestures); most likely
  cause (not proven) was the OLED page-buffer redraw blocking serial reads long enough to overflow the 64-byte AVR input
  buffer; fixed by draining serial inside the `do/while(nextPage())` loop in the firmware. (3) Desk lamp
  lit when sitting on the bed; Moondream described room inventory ("a laptop, a keyboard") even when the
  person was on the couch, tripping the at_desk keyword match; fixed in `scene_activity.py` with ON_BED
  phrases ("on a couch", "on a bed", etc.) that suppress at_desk. Firmware recompiled (14752B flash,
  1010B RAM) and uploaded. All selftests pass. VLM latency this run: mean 2.31 s, max 3.8 s (155 reads).
  Fan and AC were never on together (0 violations). Point, fist and C (leaving) were not tested.
- **2026-12-07**: Hardware docs brought in line with what is on the desk. The stepper is gone; the
  fan is a DC motor on pin 3 through an IRF520 MOSFET module (firmware in commit `0634b08`), waiting
  on a 1000 uF capacitor. New Awaero logo; the Logs card moved from Stats to Trials. Launch agent
  checked: `com.awaero.state-server` is the live one (server current); `com.amiryzat.awaero.server`
  is an unloaded leftover.
- **2026-12-03 (end of day)**: Two-path connection and live test. The phone app probes every address
  continuously (cable, WiFi, name), uses the best, asks the runner-up in parallel and switches in under
  a second; a 3 s grace stops one dropped packet blanking the screen; the screen stays awake; the Mac
  address box is no longer hidden by the keyboard. `scripts/live_failover_test.py` stays in the shell,
  detects the cable plugged and pulled by itself and reports timings from the server's millisecond
  request log (`/clients`). Real phone: 7 plug-ins, 6 with cable data in 1.2 s to 2.3 s, one slow case
  of about 29 s after the Mac chose a new USB address (not reproduced, cause unproven); 7 unplugs, longest
  silence 0.67 s to 0.76 s, WiFi data within 0.58 s. Simulated tests: `awaero-app` `npm run test:connection`.
  A watcher mistake is recorded for honesty: one early log was read after 20 s and wrongly reported as a
  full run; it proved nothing and was corrected. Info icons with plain-language text on every card of
  the Stats page of both apps (removed from the other pages by request). Remote access is future work, see `docs/CONNECTIVITY.md`.
- **2026-12-03 (connectivity)**: Phone and dashboard connection hardening, see `docs/CONNECTIVITY.md`.
  Server: `GET /logs` and `/logs/<name>` (read-only CSV downloads, exact-name whitelist, traversal
  tested), `/health` lists every Mac address (`ips`), `GET /clients` shows which devices fetched what.
  `scripts/server_autostart.sh` installs a LaunchAgent (starts at login, restarts in about 1 s when
  killed, tested). Phone: saves every log and the last statistics whenever connected (`src/lib/offline.ts`),
  Stats shows the saved copy with its time when the Mac is out of reach, Settings has a Connection check
  and a Saved logs screen (open, share). Web Stats has a Logs card with downloads. Verified: server
  selftests, HTTP tests, headless Chrome, phone reached `/logs` two seconds after connecting, LAN scan
  found the Mac in 1.4 s. NOT verified (need a person): offline copy on the phone, cable with WiFi off,
  changed network, hotspot. Steps in `docs/CONNECTIVITY.md`.
- **2026-12-03**: Dashboard and phone app additions for the thesis metrics (3.2.5).
  `state_server.py`: `/trials` now returns a 95% Wilson interval on every accuracy figure and
  `latency` (mean and sample SD per mode for decide, actuate, VLM and trigger-to-hardware; passive
  1429.6 ms SD 169.2 n=14, active 47.7 ms SD 28.6 n=28 from the current `trials.csv`); `/metrics`
  latency stats gained `sd`; new `GET /models` (Moondream vs Qwen from `eval_two_models_results.csv`,
  with per-frame latencies) and `GET /scenario` (scripted-session reduction per
  `archive/scenario_run*.csv`, mean and SD across runs). New selftests cover all of it.
  `stats_report.py` reuses the server's latency code (one definition). Web Stats: accuracy
  confidence interval, Response time (trials) card, Model latency card with a line chart, Scripted
  session card, SD on the latency cards, vertical bar chart with hover tooltip. Trials: segmented
  capture delay, ten-tick progress scale, line icons. Phone Stats: the same cards, plus Capture tab,
  Point and Rock trial paths, animated numbers, latency explainer, web palette, page fade-in.
  Trigger-to-hardware starts at the first correct VLM read, not the operator's movement.
  Checked in headless Chrome against the real server (all numbers cross-checked with an independent
  `statistics.stdev` calculation, no console errors). Phone build installs and connects; the phone
  screens themselves were not inspected. Not built: Controls override (v2) and server auto-start.
- **2026-12-02**: Web dashboard viva update (done by Codex, commit `bd16b8d`, notes in
  `web-dashboard/PRD.md` Section 12). One-click "Open dashboard" entry; the dashboard's
  own fullscreen button removed (use the browser's); light palette kept under OS dark
  mode. Stats now owns per-path accuracy (4 profiles + 5 gestures); Trials shows only
  recording counts, countdowns, recent outcomes and Undo. Trials only record from a live
  source with a current decision. Codex removed `AnimatedNumber.tsx` unasked; restored on
  the two Stats headlines (Trials accuracy figure now lives on Stats only). Activation-reduction bars
  and the Live edge statement are now neutral colours. Home/Live stop showing the last
  decision as current when stale or offline, and skip camera requests when the feed is
  down. Verified by Codex: Vite build, tsc, server selftests, Chrome on all 5 screens at
  desktop and phone widths, zero console errors, zero external requests. NOT verified:
  live camera capture and trial writes. Codex also rewrote several docs and added a
  `CLAUDE.md` without being asked; that was reverted (docs restored to `e9f6f7f`).
  Phone app (`awaero-app/src/lib/useSystem.ts`): added a LAN scan fallback (`expo-network`,
  scans the phone's /24 for `/health`) for when every saved address is dead. Written and
  typechecked, NOT installed (no cable). Cause of the "cannot reach server" failure: the
  Mac was on the iPhone's Personal Hotspot, so the phone app could not reach it, and the
  saved address was stale. Viva plan: Mac browser at `http://localhost:8000` (no network
  needed), phone app over the USB cable, or a pocket router we control; never the hotspot.
  `docs/RESUME.md` references removed. `state_server.py` must be started by hand each session.
- **2026-11-22**: First full camera->VLM->LED live run with all 5 appliances
  (previously the policy was only driven directly). Launched tracked (Moondream),
  dashboard + launchd server up, analysed from `live_log.csv` on exit. Validated:
  (1) **exclusive cooling** - `rock` -> AC on, fan forced off instantly;
  **decided to keep fan-off instant, not delayed** (a real AC cools in minutes, a
  few-second delay buys no overlap and would break the never-together invariant);
  (2) **sticky gesture toggle** - each gesture flips its appliance; open_palm
  cycled TV on/off/on/off over four raises; **decided to keep the toggle, double-
  fire documented** as a Q&A limitation; (3) **policy** - A lamp on/TV off, T held,
  B correct. **Physical model-house build materials arrived** (last blocked physical
  task). Re-bootstrapped the launchd server (plist present but not loaded at start).
- **2026-11-21**: OLED TV display wired and tested. 0.96" SH1106 OLED on software
  I2C (pins 12/13) represents the TV: shows content when TV=1, blank when TV=0.
  Sharing hardware I2C (A4/A5) caused library conflicts (U8g2 vs LiquidCrystal_I2C);
  fix: LCD on hardware I2C, OLED on software I2C. Firmware updated with U8g2 page
  mode. Both screens work together. Pin map and WIRING.md updated. Port now
  `/dev/cu.usbmodem1101`.
- **2026-11-17**: Awaero phone app built (`awaero-app/`, a copy of app-monitor,
  `com.amiryzat.awaero`) carrying the same server data as the web dashboard, 5
  appliances, Trials tab, real accuracy. Fixed `state_server.py` to serve camera
  frames as `no-cache` (React Native's image loader rejects `no-store`), which also
  fixes the old app. Restarted the stale server (it predated the 5-appliance change).
  Commits f50dfe9, 8ab027d. Full handoff: `awaero-app/PROGRESS.md`.
- **2026-11-16**: Hardware day - 3 appliances -> 5. Wired light/fan/tv/desk-lamp/
  aircond LEDs (pins 9/10/11/8/7), each tested lit; built a shared blue (-) ground
  rail + red (+) 5V rail. Moved the LCD onto the SAME Arduino (`arduino/room_node/room_node.ino`,
  0x27) - the old "random symbols" was an uninitialised screen (firmware hung probing
  a missing LCD; now it probes 0x27 and skips LCD calls when absent). Rewrote
  `FUSED_APP` to the supervisor's profiles doc (TV off when sitting, fan held when
  standing, lamp + AC added, HOLD sentinel via `resolve_hold`, AC an assumed policy).
  Fixed the activation-reduction metric to count only appliances a log recorded (an
  absent column was a 100% false saving). Wired a 28BYJ-48 stepper as the physical
  fan (non-blocking) but parked it as too slow. `serial_actuator.set()` variadic;
  `display_node` shares the actuator port. All selftests pass; dashboard shows 5.
  Commits 4078b76, 3ff8338, 03adf11, 887bcec, 909efa3, ff173fb. Holes: `docs/WIRING.md`.
- **2026-11-15 (night)**: web-dashboard UI session, `web-dashboard/` only (no FYP
  Python changed). Web-first layout (>=900px left sidebar with icons; below that
  the topbar + rubber bottom tab bar). Live camera preview at native aspect.
  Stats: 2 column grid, Session timeline strip, Accuracy by response path bars,
  blur-only latency Explain modal, rubber window selector. Trials: card
  consistency + mobile overflow fix. Hybrid restyle to `DESIGN.md` (monochrome
  chrome, profile/status colours kept, borderless soft-shadow cards). No new
  runtime dependencies (BoardUI, React Bits and a 21st.dev chart were rebuilt by
  hand). Open: per-path accuracy is on both Stats and Trials. See `web-dashboard/PRD.md` Section 11.
- **2026-11-15**: app-monitor + networking day. Fixed state_server.py
  midnight log-parsing bug (a run crossing 00:00 split into two sessions,
  Stats showed a 110 s window at 0%); `parse_log` now rolls the day without
  splitting, only a >30 min gap splits (`_selftest_midnight` added, selftest
  passes). Rewrote app auto-discovery (`src/lib/useSystem.ts`): learns the
  Mac's IP + Bonjour name from /health, races all known addresses each
  reconnect, survives the DHCP move and self-recovers; added a Settings
  'Wireless check'. Installed on the iPhone 17. Diagnosed phone-to-Mac
  wireless as a DEAD END on the borrowed WiFi (two APs share one SSID and
  isolate clients; not our router, not a code bug); cable stays for now.
  Decided the backup = one LOCAL web app served at `/` (login + dashboard),
  no cloud/Vercel.
- **2026-11-14**: First full live testing day. Fixed in order: router stuck in
  ACTIVE on typing hands; pose only ran in passive; silent webcam fallback and
  unreliable camera ordering (now pinned); lying misreads at the desk (hip
  visibility guard); duplicate head boxes (containment dedupe); GPU contention
  (10 s standalone vs 44 s live; now 960 px + pose every 2nd frame); VLM
  thinking disabled; model study (Qwen 2b/4b/8b, Moondream); fusion settled as
  pose = presence, VLM = posture, hold instead of guess; gesture fixes (enter by
  raised hand, then gesture freely; face-based raise test; idle timeout;
  per-appliance 60 s override). Evening: Moondream runner; people-focused prompt
  (lying 1/12 -> 12/12, empty 41/41); VLM-confirmed presence beats pose phantoms;
  leaving -> C in 10-18 s. Full numbers in `EVAL_passive_vlm.md`.
- **2026-11-15 (late)**: Three live-run fixes BUILT + VALIDATED in a second run.
  (1) **Posture debounce** (`debounce_vlm`, N=2): the VLM read SEQUENCE is now
  debounced, not frames (one VLM read floods the 4 s frame window in ~1 s, so it
  never damped the VLM). (2) **Fist "leaving" latch**: all-off until the room
  empties (C) or ANY gesture cancels it; fist no longer sets per-appliance holds
  (`GESTURE_HOLDS["fist"]=[]`) so a "changed my mind" gesture fully resumes auto.
  (3) **ACTIVE->PASSIVE log row** so the app/LCD stop freezing on ACTIVE. All
  three confirmed in `live_log.csv`. Also: each trial now logs `vlm_latency_s`
  (detection latency) alongside decide/actuate. **After-fix run: 77 trials, 89.6%
  raw; A 11/11 and B 10/10 both hit 100% (were 90/80 - the VLM-flicker victims);
  once the operator's timing settled (after 21:00) 50/51 = 98.0%.** T dipped to
  75% but all 3 misses were front-loaded while learning the new ~2-read lag (T
  passed 8/8 after 20:57). Before set archived as
  `archive/trials_before_debounce_2026-11-15.csv`. Dashboard: countdown lifted to
  App so it survives tab switches (floating banner on every tab), 15 s delay added.
- **2026-11-15 (eve)**: Local web dashboard "Awaero" BUILT (React+Vite, served by
  state_server.py at `/`). **Trials recorder BUILT** - the RO3 instrument (declare
  ground truth, server scores its own live decision, capture countdown for B/C).
  First real run (BEFORE the fixes): **73 trials, 94.5%** (T 11/11, A 9/10, B 8/10,
  C 10/10). Live-run flaws found + ranked fixes. `lcd_scroll.py` util added.
- **2026-11-13**: Integrated entrypoint `live_system.py`; LEDs relabelled per
  appliance; decision logging; Blender room model.
- **2026-11-12**: Qwen3-VL swap; dataset recaptured from the iPhone 12.
- **2026-11-11**: Camera-by-name selection, multi-pose passive, smoothing,
  low-light enhancement.
- **2026-11-10**: Arduino LED actuation built and wired (`HANDOFF.md`).

## Next
- **2026-12-07 handover:** (1) real 10-minute scripted session when Amir says go (`docs/SCENARIO.md`);
  (2) Chapter 4 results draft from `trials.csv` + `stats_report.py` + the simulation, disclosing the
  rock re-record; (3) Chapter 3 fusion alignment; (4) capacitor + fan tuning, model house, connectivity
  tests, phone rebuild before demo. Evaluation data for RO3 is otherwise complete.
- **DONE (2026-11-22): the full camera->VLM->LED live run with 5 appliances.**
  Exclusive cooling, sticky gesture toggle and the revised policy all validated
  through the camera pipeline (see the session log). Nothing left to drive-test.
- **Finish the cardboard model house** - partly built. Mount the 5 LEDs as labelled
  appliances on extended jumper wires, LCD + OLED visible; all 5V/USB.
- Wire the DHT22 (pin 6) for temperature-based AC (optional).
- Finish the DC fan: wait for the 1000 uF capacitor, then tune `MOTOR_START` and
  `MOTOR_STEADY` on the bench.
- The three live-run fixes are DONE + validated. RO3 postures AND gestures now have
  >=10 trials each (superseded 2026-12-07: all 9 paths re-recorded at n=10, 87.8%).
- End-to-end response time per transition: table DONE (see "Response time per
  transition"), measured from the first correct VLM read. Optional: a timed
  human-to-LED run for the true wall-clock figure.
- Known limitations to document (not bugs): ~20 s to confirm unoccupied is deliberate
  `EMPTY_SECONDS` hysteresis; a person bent over the desk can read as A (sitting) then
  self-correct to T - the standing-vs-sitting-when-bent case is genuinely ambiguous.
- For the viva: one network we control (hotspot/pocket router), both devices on it.
- Writing: Chapter 3 (fusion), Chapter 4 (94.5% before vs 98% settled after + the
  A/B->100% story, with the T-lag tradeoff), Chapter 5.
