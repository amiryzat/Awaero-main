# FYP Context - for a new chat

Read this plus `PROGRESS.md` to continue without re-reading the old chat.
`PROGRESS.md` = technical build state. This file = decisions, rationale, and
the open questions. Evidence for every number is in `EVAL_passive_vlm.md`.

## The project
- Title: Context-Aware Vision-Based Smart Power Management System for
  Room-Level Energy Optimisation Based on Activity Detection.
- Final-year CS project, UiTM. Studies finish ~Feb 2027. Viva ahead.
- Supervisor: Ts Dr. Zaaba. Amir has full control over technical decisions
  (Dr. Zaaba said he can decide which approach is best). Scope: single node,
  single room. Dr. Zaaba approved a dashboard/app for RO3 evaluation.
- Dual-mode system over a 5-layer architecture
  (Perception -> Pre-Processing/Mode Selection -> Inference -> Decision ->
  Actuation), ending at USB/PySerial to an Arduino. No networking layer.
  - Passive: scene/posture -> 4 energy profiles: T (transitional/standing),
    A (active sitting), B (resting), C (unoccupied).
  - Active: hand gestures -> open palm = TV, peace = lights, point = desk lamp,
    rock = AC, fist = all-off.

## Handover 2026-12-16 (read this first)

### Sign-in gate and four-tab iPhone (Codex, 2026-12-15 to 2026-12-16)
Codex added a real server-password sign-in on both the dashboard and the iPhone app, and
reshaped the phone into four native tabs (Home, Stats, Trials, Settings) with the
appliance switches and pipeline now inside Home. The animated launch logo and the
tab-switch flicker fix went in on the same days. Details and recovery checkpoint:
[CLAUDE.md](../CLAUDE.md#recovery-checkpoint), [`awaero-app/PROGRESS.md`](../awaero-app/PROGRESS.md#2026-12-15-iphone-navigation-and-sign-in),
[CONNECTIVITY.md local sign-in](CONNECTIVITY.md#local-sign-in). Ran: `~/.awaero/password.txt`
is created on first server start; the control PIN (`live_pin.txt`) still applies.

### Web appliance switches (2026-12-16)
The five web Home tiles are now live switches that POST `/override`, just like the
iPhone Controls tab. The PIN uses `localStorage.awaero_pin`, the same key as Start/Stop,
so you type it once per browser. "Back to automatic" clears every override and the
tiles label themselves "Set by you" or "Automatic" from GET `/override`. Server,
firmware and phone app unchanged. Source: `web-dashboard/src/ui/ApplianceSwitches.tsx`,
`web-dashboard/src/ui/Home.tsx`. Verified `tsc`, `npm run build` and `state_server.py
--selftest`. Not verified: a real click flipping a real LED (needs a person at the Mac).

### iPhone Home layout (2026-12-16)
One card with the current state and the camera picture, then two-column appliance tiles with smaller switches, then the pipeline. Details in
[`awaero-app/PROGRESS.md`](../awaero-app/PROGRESS.md). The web dashboard keeps its layout.
Trials (ring tiles) and Capture (status and camera card, frame viewer) were redesigned the same day on
both the phone and the web. Deleting a
captured frame now asks first on both. `eval_frames/` is in git since 2026-12-16.

## Handover 2026-12-09

### Dashboard redesign
- Restyled to `web-dashboard/design/ventriloc.md`: Inter Tight headings and Inter text (bundled, no
  internet needed; PolySans is paid), square buttons, pill navigation, cut-corner featured panels.
- **Colours are the phone app's, not Ventriloc's** (Amir's choice). Green current tab, red Stop,
  appliances that are on take the current profile's tint.
- Home on a laptop: room state beside Start/Stop. All features and animations kept.
- Undo the look only: `git restore --source=before-redesign-2026-12-08 --staged --worktree
  web-dashboard`, then `npm run build`.

### Fixed: dashboard showed the previous run's state
Rows are written on change only, so a run that started with an empty room wrote nothing and web,
phone and Trials kept the last run's final decision (seen: "Active", camera said unoccupied).
`live_system.py` now writes one PASSIVE C row at start. Not part of the evaluated build. A future
scripted run will count the few "all off" seconds before the first detection; the saved 63.2% is
unchanged. None of the 90 trials shows signs of this bug.

### Checked
- Headless Chrome, laptop and phone widths: every control and animation behaved as before the
  redesign (button tests ran against a stand-in server, so no real data was written).
- The fix, on the real server after a restart: Unoccupied, all off.
- Project self-tests and the web type check pass.

### Not verified
- Watching the dashboard change from Unoccupied to Active with someone in view.
- Start/Stop from the new buttons with the real PIN; the new look on the iPhone, Safari or a projector.

Narrow phones still cut off some labels under the accuracy chart (as before the redesign).
The open list is under "Still open" below.

## Handover 2026-12-08 early hours

**The progress presentation is 2026-12-08.** Final deadline about 2026-12-12. Present from
`http://localhost:8000/presentation.html` (it has the speaker notes), or from the public site in
Chrome. All links and commands: `docs/LINKS.md`. Quote **87.8%** (79/90) and **63.2%** (38.6% light,
fan and lamp). Figures under "All" on the Evaluation tab come from everyday logs including testing
(for example 54.6% less on-time) and are not results to quote.

### Done since the 2026-12-07 night handover
- **App switches** (iPhone Controls tab): each output on or off, plus "Back to automatic", PIN
  protected. `state_server.py` `/override` -> `manual_override.py` (UDP, this Mac only) -> the live
  loop. Built after all trials and the scored run, so not part of the evaluated build. The desk
  lamp now needs two agreeing "at desk" reads, automatic changes are logged, and each switch says
  "Set by you" or "Automatic".
- **Stats (phone and web):** "Latency by session" line chart on the All window, including the
  November log (`live_log_20261117_131614.csv`). The phone no longer shows the offline 12-frame
  figure. The phone's timeline strips no longer vanish on All.
- **Presentation site:** results are inside the Evaluation tab in plain words, with Session, Today
  and All, equal-height cards and charts that animate on scroll; the title uses React Bits TechText;
  readable on phones.

### Not verified
- App switches on the real camera and board after the three lamp fixes.
- The new phone Stats cards and Controls labels, looked at on the iPhone by the assistant.
- Clicking Chrome's real Allow box for live data on the public site (tested only with the
  permission granted by a script).
- The presentation on a projector.

### Web development map (`web-dashboard/`)
- Dashboard style: type, shapes and layout from `design/ventriloc.md`; colours from
  `awaero-app/src/lib/theme.ts`. Tokens are at the top of `src/index.css`.
- `presentation.html` + `presentation/`: `presentation.js` (one chapter at a time by URL hash),
  `results.js` (Evaluation cards), `base.js` (read the Mac or the saved copy), `live.js` (the
  "room right now" line), `title.jsx` (TechText title), `presentation.css`, `data.json` (saved copy).
- `src/`: the dashboard (React + TypeScript); `src/ui/Stats.tsx`, `src/ui/LineChart.tsx`.
- The server serves `dist/`, so run `npm run build` after every change.
- Publish: `venv/bin/python scripts/snapshot_data.py` (only to refresh saved numbers),
  `(cd web-dashboard && npm run build)`, `python3 scripts/publish_presentation.py`.
- Traps: Tailwind scans only `presentation.html` (`source(none)`), so classes written only in JS get
  no CSS; the publish script expects exactly 7 speaker-note blocks and fails if that changes; for a
  few seconds after publishing, Vercel can serve a half-updated page without styles.

### Still open, in order
1. Screenshot of the running Home page for Chapter 4 section 4.3.1 (Live merged into Home on 2026-12-16),
   only when Amir is alone in view.
2. Chapters 1 to 3 alignment (table in `chapter4/HANDOFF.md`).
3. Hardware and demo: 1000 uF capacitor then fan tuning, finish the model house, the 5 manual
   connectivity tests, retest the app switches, rebuild the phone app before any demo.

`live_log.csv` and `vlm_descriptions.csv` were pushed on 2026-12-08 at Amir's request, including
runs that saw other people (text only, no images).

### Done on 2026-12-07 evening and night
- Start/Stop button for the live system (web and phone), PIN protected.
- Real scripted 10-minute run scored: 63.2% (38.6% light, fan, lamp).
- Presentation restored to the repo and published: https://awaero-presentation.vercel.app
- Chapter 4: current version is `chapter4/chapter4_results_revised.*`, written to
  `Awaero_Chapter_4_Claude_Brief.md`. The older `chapter4_results.*` is superseded.
- Trial audit: in 7 of the 11 misses the expected response is in `live_log.csv` within 5 s of the
  scoring moment. The score stays 79/90. Do not claim "no gesture was registered" for all five
  gesture misses: three of them have a matching gesture entry.

## Scripted session result
REAL scripted session done 2026-12-07 21:27 (`archive/scenario_run1.csv`, 593 s counted): Simulated Appliance Activation Reduction 63.2% mean of 5 (light 39.3, fan 18.0, TV 100, lamp 58.5, AC 100); light+fan+lamp only 38.6%. Simulation was 64.0% / 40.0%. All script profiles appeared in order, changes 5 to 22 s after the cue (includes moving time); gesture mode opened 3 times but no gesture fired. Disclose: 3 earlier attempts that evening were not scored (6.5 min incomplete; 8.4 min with a fist gesture; stopped at 9:59 for other people in the room). Scorer fixed the same evening to count the time after the last change.

## Start/Stop button (2026-12-07, evening)
Web dashboard Home and the Awaero app Home can start and stop `live_system.py` (`state_server.py`
`/live`; Start opens `scripts/start_live.command` in Terminal, Stop sends Ctrl+C). PIN is in
`live_pin.txt` on the Mac (not in git; no file = disabled; 5 wrong tries locks for 60 s). Mac must be
awake and logged in. `live_system.py`, firmware and `trials.csv` unchanged. Verified: real start/stop
through the background server (camera reading in about 8 s), web click test in headless Chrome against
a stand-in server, app renders in a simulator, installed on the iPhone 17. Amir confirmed on the real
phone that Stop works and all LEDs go off. Fixed after that test: the status stayed "running" for up to
30 s after Stop (log-staleness rule); the server now also checks the process, measured 0.6 s.

## Update 2026-12-07 (earlier the same day)
- **Live test run** (Moondream, 10.5 min, 222 log rows). Three bugs found and fixed:
  (1) LEDs stayed lit after Ctrl-C (no cleanup on abnormal exit); fixed with `atexit` in `main()`.
  (2) LCD/OLED died halfway (most likely cause: serial bytes lost while the OLED page-buffer redraw
  blocked; NOT proven, other causes such as power noise were not ruled out); mitigated by
  draining serial inside the firmware's OLED draw loop. Firmware recompiled and uploaded.
  (3) Desk lamp lit when sitting on the bed (Moondream listed room inventory like "a laptop" even
  when the person was on the couch, triggering `at_desk`); fixed in `scene_activity.py`: a person
  described ON a bed/couch is no longer at the desk and reads RESTING (B), so the main light goes off
  there too (change `interpret()` if unwanted). A self-audit replaying 5469 saved descriptions found
  my first version misread a STANDING person near a bed as lying; guarded and tested. Amir tested the
  bed live: reads B. All selftests pass.
- **Fresh RO3 trials on the fixed code (2026-12-07): 79/90 = 87.8% (Wilson 95% CI 79.4 to 93.0),
  all 9 paths at n=10.** Postures 35/40, gestures 44/50, macro-F1 0.881. Per path: B, open_palm,
  peace 10/10; C 9/10; A, T, fist, point, rock 8/10. Passive trigger-to-hardware 2390 ms (SD 741,
  n=23), active 69.8 ms (SD 55.1, n=43). Old 78 trials archived in
  `archive/trials_before_fixes_2026-12-07.csv`. **Disclosure:** the rock path was recorded twice; the
  first set (5/10) was deleted and not archived, the second (8/10) is the one reported.
- **Shutdown safety:** the Arduino now turns every appliance off after 10 s without any line from
  the Mac (watchdog in `room_node.ino`), and `live_system.py` resends the appliance state every 3 s
  as a heartbeat. `Actuator.close()` also waits 150 ms before closing the port.
- **Scripted activation-reduction session:** thesis p.48 says the adaptive on-time is compared with
  a fixed-on baseline "using an equivalent test session", so a session is needed. A SIMULATED version
  exists (`scripts/simulate_scenario.py`, replays the script through the real `drive_vector`): 64.0%
  mean at ideal timing, 64.1% with the measured lag, 40.0% for light+fan+lamp only (TV and AC score
  100% by construction). Amir says the lecturer allows a proof-of-concept simulation; get that in
  writing. Amir STILL WANTS the real 10-minute run: one attempt on 2026-12-07 was aborted at launch
  ("not now"), nothing was scored, no run files exist. To run it: follow `docs/SCENARIO.md`; I extract
  the run's rows from `live_log.csv` (note the row count first) into `archive/scenario_run1.csv` and
  score with `python stats_report.py scenario archive/scenario_run1.csv`. Do not start it until Amir says go.
- **Still to do:** the real 10-minute run (above); cardboard house; 1000 uF capacitor then fan tuning;
  the 5 manual connectivity tests; rebuild the phone app before any demo; Chapters 3-5 (Chapter 4
  results first; thesis p.48 still says "Simulated Energy Reduction", use "Simulated Appliance
  Activation Reduction"). Last commit of this work: see `git log`.
- **Repo and restore point (end of 2026-12-07):** everything is pushed to GitHub `amiryzat/Awaero-main`
  (a PUBLIC repo, so logs and VLM descriptions are public; Amir accepted this). Known-good tag
  `stable-2026-12-07` (on 50d89a5): `git checkout stable-2026-12-07`, then `git checkout main` to return.
  The presentation website was removed that evening and restored later the same night
  (commit 42a294c); a copy also remains in `~/Documents/awaero-presentation-backup`.
- **Global tooling:** Caveman hooks were removed from `~/.claude/settings.json` (backup:
  `settings.json.bak-caveman-removal`) because they collapsed function bodies and hid log rows.

## Update 2026-12-03
- **Connection.** The phone app now holds several paths to the Mac at once (USB cable, WiFi, Bonjour
  name) and switches within a second; it saves logs and statistics when connected and shows the saved
  copy when it cannot reach the Mac; it keeps the screen on. No software can guarantee a connection on
  a network that isolates devices, so for the viva use the dashboard on the Mac (`http://localhost:8000`),
  the USB cable, or a network we control. Details, measurements and the open slow case:
  `docs/CONNECTIVITY.md`. `scripts/server_autostart.sh` starts the server at login and restarts it.
- **Dashboard and app cards** now cover the thesis metrics (3.2.5): accuracy with a confidence
  interval, response time mean and SD per mode, model latency (Moondream vs Qwen), the scripted
  session, logs download, and plain-language help on every card. `stats_report.py` regenerates the
  numbers from the CSVs; `docs/SCENARIO.md` is the scripted session still to be run.
- **Still to do:** run the scripted session, fill the open items in `docs/CHECKLIST.md`. Remote access from outside the room is future work
  (`docs/CONNECTIVITY.md`).

## Current state (2026-11-22)
- **The full camera->VLM->LED 5-appliance live run is DONE and validated**
  (2026-11-22). The revised policy, sticky gesture toggle overrides, and AC/fan
  exclusive cooling have now run end to end through the camera pipeline, not just
  driven directly. Exclusive cooling keeps the fan-off INSTANT (a delay was
  considered and rejected: AC cools in minutes, so a few-second delay gives no real
  overlap and breaks the never-together invariant). Gesture toggle double-fire is a
  documented Q&A limitation, not a bug.
- **Physical model house is partly built** (LEDs become labelled appliances; all
  5V/USB, never mains).
- **app-monitor** (phone app) works over the USB cable through PRD Phase 4;
  auto-discovery rewritten and installed on the iPhone 17. **Wireless
  phone-to-Mac is a dead end on the borrowed WiFi** (two APs share one
  SSID and isolate clients; not our router, not a code bug), so the cable
  stays for now. **Backup decided: one LOCAL web app served by
  state_server.py at `/`** (login + dashboard), no cloud, no Vercel. **Now BUILT**
  ("Awaero": Home, Live, Stats, Trials; styled per `DESIGN.md` until 2026-12-08; departures from
  its spec are in `web-dashboard/PRD.md` Section 11).
  state_server.py midnight log-parsing bug fixed + tested.
- `live_system.py` runs the whole pipeline end to end on the iPhone 12 +
  Arduino, verified across many live runs.
- **Fusion, settled by evidence:** pose = PRESENCE only; the VLM = POSTURE
  (T/A/B). While no VLM answer exists the profile is HELD, never guessed. Pose
  posture failed three ways in this room (torso angle, foreshortening, body
  extent: a man standing bent over the desk measured inside the seated range),
  and pose guessing made the LEDs switch twice per event.
- **VLM engine: Moondream (decided by Amir, 2026-11-14)**, the default in
  `live_system.py` via `moondream_vlm.py`. Prompt "Describe the people in this
  image.": 12/12 on the labelled set (same as Qwen), 0.82 s offline, 1.87 s live.
  Because it is fast it also CONFIRMS presence (room occupied only if a person
  was described in the last 10 s), which overrides pose's phantom people on
  furniture. Leaving -> C in 10-18 s. Qwen (`qwen3-vl:4b`, thinking off,
  ~12-19 s live) remains available: `python live_system.py qwen`.
- **Mode selection:** a hand raised above the FACE (eye/ear landmarks) enters
  ACTIVE; any gesture-shaped hand keeps it; 6 s idle returns to PASSIVE. Gesture
  overrides are per appliance and stay until gestured again or the room empties.
- **Camera:** `camera.py` is PINNED to index 1 (iPhone 12), verified by
  `python camera.py probe`. Name-matching via system_profiler was unreliable.
  It refuses to fall back to the Mac webcam.
- **Five appliances (revised 2026-11-16):** pin 9 light, 10 fan, 11 tv, 8 desk
  lamp, 7 aircond. LED colours (2026-11-30): light white, fan yellow, tv red,
  desk lamp green, aircond blue. The LCD runs on the SAME Arduino (`arduino/room_node/room_node.ino`, 0x27),
  no second board. A **0.96" SH1106 OLED** (added 2026-11-21) on software I2C
  (pins 12/13) represents the TV: shows content when TV=1, blank when TV=0. The
  LCD stays on hardware I2C (A4/A5). Both screens + 5 LEDs on one Uno, tested.
  Breadboard holes and full pin map in `docs/WIRING.md`. The decision policy now
  follows `FYP_Room_Activity_and_Appliance_Decision_Profiles.md` (see below).
- **Logging:** `live_log.csv` (or `live_log_moondream.csv`) = the RO3 data
  source for the app. Snapshots per decision; the Moondream runner also saves
  every judged frame + its description.

## THE APPLIANCE POLICY (revised 2026-11-16, from the supervisor's profiles doc)
Five appliances now, in pin order light, fan, tv, lamp, ac. `FUSED_APP` (as in the code):
- A sitting: light ON, fan ON, TV OFF, lamp ON (only if at the desk), AC OFF
- T standing: light ON, fan ON, TV OFF, lamp OFF, AC OFF
- B lying: light OFF, fan ON, TV OFF, lamp OFF, AC OFF
- C empty: all OFF

Two deliberate changes from the first prototype: **sitting no longer turns the TV on** (sitting is
not proof of watching), and **standing no longer turns the fan off** (standing is a transition, not
a departure). A gesture override sits on top of the profile and persists until gestured again or the
room empties, so T does not need to "hold" TV or AC.

**AC is NOT auto-on (changed 2026-11-19).** It is off in the automatic policy and
comes on only by the ROCK gesture, or by temperature when the DHT22 arrives. The
fan is the default cooling, and **AC and fan never run together** (Malaysian norm):
`exclusive_cooling()` forces the fan off whenever the AC is on. There is no temperature sensor yet,
and the doc is explicit that AC control must then be described as a configurable
assumption, never a measured context-aware decision. A DHT11 would make it genuine
(future work). The desk lamp is a separate appliance from the main light: lamp is
ON only while sitting, the ceiling light is ON in both T and A.

## THE PASSIVE-ENGINE DECISION (decided: Moondream)
Amir chose Moondream on the measured case: equal accuracy to Qwen on the
labelled set at ~1/25 of the latency, it can confirm presence (Qwen is too slow
to), and it is the model Chapter 3 specifies. The key was the prompt: "Describe
this image." ignored people lying on the bed (1/12); "Describe the people in this
image." caught 12/12 and never invented a person in 41 empty frames. Qwen is the
evaluated alternative in Chapter 4.

## Demo decisions already made
- Camera: static, mounted, iPhone 12. The elevated CCTV idea goes in Chapter 5.
- Physical build: cardboard model house, the LEDs become labelled appliances,
  extended on female-to-male jumper wires. Everything 5V/USB, never 240V mains.
  A relay with a low-voltage load is optional.
- Physical fan: a plain DC motor through an IRF520 MOSFET module, PWM on pin 3
  (firmware ramps it up slowly like a house fan). The 28BYJ-48 stepper was dropped
  as too slow (~10-15 rpm). The fan value drives the motor, so the protocol did not
  change. Waiting on a 1000 uF capacitor to finish the circuit.
- A spare servo is kept for an optional AC vent flap (opens when AC turns on).
- 3D room model already done in Blender (`blender/room_model.py`).
- Present VLM limitations honestly with the measured mitigations.

## Remaining work
- **Web dashboard viva update done 2026-12-02** (see PROGRESS.md session log and
  `web-dashboard/PRD.md` Section 12). Live camera capture and trial writes still need a
  live test. **Viva networking:** Mac browser at `http://localhost:8000` is the safe
  path; the phone app needs the USB cable or a router we control, not the hotspot.
- **Dashboard + RO3 trials: built.** >=10 live trials on every posture and gesture
  path. Before the posture fixes 94.5% (n=73); after, 89.6% raw (n=77) and 98.0%
  once operator timing settled. Still open here: the per-transition camera->LED
  latency table and the final Simulated Appliance Activation Reduction figure.
- Chapter 3 alignment to the settled fusion (draft in `VLM_vs_Pose.md`).
- RO3 still open: end-to-end camera->LED response time per transition, and the
  final Simulated Appliance Activation Reduction figure. (Mandated term; "energy saving performance" and
  "Simulated Energy Reduction" are banned.)
- **RO3 statistics gap list (2026-12-03, Point and Rock trials done 2026-12-07):** controlled repeated activation-reduction run; presence and gesture false-trigger rates;
  before/after significance and LED flip rate (computable now). Full list in `CHECKLIST.md`
  under Evaluation (RO3).
- ~~One full camera->VLM->LED live run with the 5 appliances~~ **DONE 2026-11-22**
  (validated end to end; see Current state).
- Finish the DC motor fan (1000 uF capacitor, then tune speed); optional DHT11 for
  real AC temperature.
- **Physical model house: partly built, finish it**; optional presence status LED.
- Chapters 4 and 5.

## How the user likes to work
- Direct, honest pushback over agreement. Hold firm recommendations; don't
  fold when scope shifts mid-task.
- Single clear next step over long walkthroughs; gets overwhelmed by big dumps.
- No em dashes. Raw code/files to copy over zip packages.
- Amir runs the camera/hardware and sends screenshots; the assistant reads the
  saved snapshots and logs to verify instead of guessing.
- Separate test files for experiments ("don't disturb the working detection").

## Key files
- `live_system.py` (main entrypoint: mode select, fusion, LEDs, logging,
  snapshots), `moondream_vlm.py` (default VLM engine),
  `scene_activity.py` (VLM description to activity + at_desk; drives the lamp),
  `live_passive.py` (pose engine), `live_active.py` (gesture engine),
  `classify_passive.py` (Qwen prompts + offline evaluator), `camera.py`
  (pinned index + probe), `serial_actuator.py`, `arduino/power_leds`.
- `state_server.py` (JSON API, Trials, serves the dashboard), `web-dashboard/`
  (React + Vite "Awaero"; spec `web-dashboard/PRD.md`), `awaero-app/` (Expo phone
  app, same server data, 5 appliances).
- `docs/WIRING.md` - exact breadboard holes for all 5 appliances, LCD, OLED, and
  full pin map (including reserved pins for DHT22 and DC motor).
- `FYP_Room_Activity_and_Appliance_Decision_Profiles.md` - the supervisor's spec
  the revised policy implements.
- Docs: `PROGRESS.md` (build detail), `CHECKLIST.md` (done vs not),
  `EVAL_passive_vlm.md` (all measurements), `VLM_vs_Pose.md` (thesis framing),
  `HANDOFF.md` (historical hardware handoff).
- Evidence: `archive/` holds every test run's log and frames.
