# FYP Context - for a new chat

Start here, then use [Progress](PROGRESS.md) for the technical record and
[Checklist](CHECKLIST.md) for remaining work.

## The project
- Title: Context-Aware Vision-Based Smart Power Management System for
  Room-Level Energy Optimisation Based on Activity Detection.
- Final-year CS project, UiTM. Studies finish ~Feb 2027. Viva ahead.
- Supervisor: Ts Dr. Zaaba. Amir has full control over technical decisions
  (Dr. Zaaba said he can decide which approach is best). Scope: single node,
  single room. Dr. Zaaba approved a dashboard/app for RO3 evaluation.
- Dual-mode system over a 5-layer architecture
  (Perception -> Pre-Processing/Mode Selection -> Inference -> Decision ->
  Actuation), ending at USB/PySerial to an Arduino. The control path is local. A separate LAN server supplies the dashboards.
  - Passive: scene/posture -> 4 energy profiles: T (transitional/standing),
    A (active sitting), B (resting), C (unoccupied).
  - Active: hand gestures -> open palm = TV, peace = lights, point = desk lamp,
    rock = AC, fist = all-off.

## Current state (2026-12-02)

- The five-appliance camera-to-Arduino pipeline was validated on hardware on
  2026-11-22. The Arduino Uno drives five LEDs, a status LCD, and the TV OLED.
  The mounted iPhone 12 is the camera, pinned to index 1. See [wiring](WIRING.md).
- The local Awaero web dashboard is the viva fallback on the Mac at
  `http://localhost:8000`. It has Home, Live, Stats, Trials and Capture.
  Open dashboard enters in one click. Use the browser's fullscreen controls.
  Stats owns per-path accuracy for all nine paths. Trials shows recording
  counts and recent outcomes. The build was checked in Chrome with stale data,
  no console errors, and no external requests. Live camera capture and trial
  writes were not exercised in that browser check. See the
  [web PRD](../web-dashboard/PRD.md#12-viva-dashboard-update-2026-12-02).
- `awaero-app/` is the separate Expo iPhone app, historically installed on the
  iPhone 17. It shares the server and trial data, offers seven trial paths,
  and has read-only Controls. For the viva, use the Mac browser directly or
  use a network you control for phone access. The borrowed Wi-Fi isolates clients.

## Current decision policy

`live_system.py` owns actuation. MediaPipe estimates presence and tracks hands.
Moondream confirms presence within a 10 s window and supplies scene context
through `scene_activity.py`. Two agreeing VLM reads stabilise posture, with
sustained absence required before C. Without a usable VLM posture the current
occupied profile holds. Newly confirmed presence can enter T from C.

| Profile | Main light | Fan | TV | Desk lamp | AC |
|---|---|---|---|---|---|
| A, active | On | On | Off | On with desk cue | Off |
| T, transitional | On | On | Off | Off | Off |
| B, resting | Off | On | Off | Off | Off |
| C, unoccupied | Off | Off | Off | Off | Off |

The table shows automatic values. A raised hand above the face enters ACTIVE
mode. Peace toggles light, open palm toggles TV, point toggles desk lamp, rock
toggles AC, and fist sets all five appliances off. Overrides persist across
profile changes until changed by a gesture or cleared by confirmed vacancy.
Whenever AC is on, the fan is forced off. Temperature control is unimplemented.
Qwen is the optional live engine. Its letter-only output supplies no desk cue,
and its presence path uses pose without VLM confirmation.

## Evidence and next work

- [Offline activity comparison](EVAL_two_models.md) on 40 labelled frames:
  Moondream 39/40 (97.5%, 1.87 s mean), Qwen 37/40 (92.5%, 12.85 s mean).
  The [earlier prompt and pose experiments](EVAL_passive_vlm.md) are separate.
- `trials.csv` has 70/78 correct (89.7%) across the original seven paths.
  Point and Rock have no recorded trials. The documented 98% is a selected
  historical subset. A clean evaluation on the current implementation, with
  engine tags for a live comparison, remains open.
- [Progress](PROGRESS.md) records provisional timing from the first correct VLM
  read. Collect true human-action-to-LED time and the final **Simulated Appliance
  Activation Reduction** against an always-on baseline before quoting final results.
- [Checklist](CHECKLIST.md) tracks the physical model house, DC fan replacement,
  DHT22 integration, and Chapters 3 to 5. Physical status comes from recorded
  tests and wiring notes.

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
