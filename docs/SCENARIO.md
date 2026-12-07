# Scripted test session: Simulated Appliance Activation Reduction

This is the "equivalent test session" from thesis section 3.2.5. The adaptive
system runs through a fixed script. Its appliance on-time is compared with a
fixed-on baseline: all five appliances on for the whole session. The figure is
specific to this script and must be reported with the script.

## The script (passive mode only, no gestures, 10 minutes)

| Clock | Duration | What the person does | Expected profile |
|---|---|---|---|
| 0:00 | 2 min | Sit at the desk | A |
| 2:00 | 1 min | Stand and walk about | T |
| 3:00 | 2 min | Lie on the bed | B |
| 5:00 | 2 min | Leave the frame | C |
| 7:00 | 2 min | Sit at the desk | A |
| 9:00 | 1 min | Stand and walk about | T |

Fixed-on baseline: light, fan, TV, desk lamp and AC all on for 10 minutes.
Do not use gestures during the run. The system also takes about 10 to 18 s to
settle after each change, so the measured dwell times will differ a little from
the script. `stats_report.py` prints the measured dwell per profile so the two can
be compared.

## How to run it

Easiest (2026-12-07): `venv/bin/python scripts/run_scenario.py`. It starts the system, speaks each
step, stops at 10:00, saves `archive/scenario_runN.csv` and scores it. The manual steps below do the
same. Two incomplete attempts on 2026-12-07 evening (20:55, 6.5 min; 21:03, 8.4 min with a fist
gesture) were not scored; their rows remain in `live_log.csv`.
A third attempt (21:14, spoken cues) was stopped by Amir at about 9:59 of 10:00 because of other
people and distractions in the room; not scored, kept as `archive/scenario_aborted_212433.csv`.

1. Stop the live system and the dashboard server's log writer if either is running.
2. Move the old log aside so the run starts clean:
   `mv live_log.csv archive/live_log_before_scenario.csv`
3. Start the system: `venv/bin/python live_system.py`
4. Start a phone stopwatch the moment the first row appears, and follow the table.
5. At 10:00, stop the system with Ctrl+C.
6. Archive the log: `cp live_log.csv archive/scenario_run1.csv`
7. Score it: `venv/bin/python stats_report.py scenario archive/scenario_run1.csv`

One run is enough for the thesis. Three runs (run2, run3) give a mean and an SD,
which is stronger. Pass all the files at once:
`venv/bin/python stats_report.py scenario archive/scenario_run1.csv archive/scenario_run2.csv`

## What to report

State the script, the 10 minute length, the fixed-on baseline, the reduction for
each appliance and the mean across appliances. Use the term Simulated Appliance
Activation Reduction. Do not call it an energy figure: no power was measured, and
LEDs stand in for the appliances. AC is an assumed policy because there is no
temperature sensor.

## Simulated alternative (2026-12-07, lecturer allowed a proof-of-concept simulation per Amir)

`venv/bin/python scripts/simulate_scenario.py` replays the script above through the real policy
(`live_system.drive_vector`) and compares on-time with the fixed-on baseline. It is a MODEL, not a
live run, and must be reported as "simulated". Result: ideal timing 64.0% mean across the five
appliances; with the measured lag (5 s per posture change, 13 s on leaving) 64.1%. Light 40%, fan 20%,
lamp 60%; TV and AC score 100% by construction because the automatic policy never turns them on, so
also quote light+fan+lamp only (40.0%). Lag cuts both ways (a late turn-on counts as saved on-time),
so the lagged figure is not an improvement. It does not test detection errors or real timing: a live
run (above) would, and is still the stronger evidence. Get the lecturer's permission in writing.
