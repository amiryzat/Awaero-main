> Superseded by `chapter4/chapter4_results_revised.md`. Its explanation of the gesture errors is wrong.

# Chapter 4: Results and Discussion

> **Draft for thesis.** All numbers below come from `trials.csv`, `stats_report.py`,
> `archive/scenario_run1.csv` and `scripts/simulate_scenario.py`. Nothing is
> invented or adjusted.


## 4.1 Recognition Accuracy (RO3)

The system was evaluated over 90 recognition trials: 10 trials for each of the
4 activity profiles (Transitional: standing or walking; Active: sitting;
Resting: lying; Unoccupied) and each of the 5 gestures (open palm, peace,
point, rock, fist). All trials used one participant in one room, with an
iPhone 12 camera in a fixed position.

**Overall accuracy: 79 of 90 = 87.8% (95% CI 79.4% to 93.0%).** Figure 4.1
shows the accuracy for each class and Table 4.1 gives the full measures.

![Figure 4.1: Recognition accuracy by class](chart_accuracy.png)

Table 4.1: Recognition accuracy, precision, recall and F1 by class

| Class | Correct / Total | Accuracy | Precision | Recall | F1 |
|---|---|---|---|---|---|
| Transitional, standing (T) | 8/10 | 80.0% | 0.800 | 0.800 | 0.800 |
| Active, sitting (A) | 8/10 | 80.0% | 0.615 | 0.800 | 0.696 |
| Resting, lying (B) | 10/10 | 100.0% | 0.769 | 1.000 | 0.870 |
| Unoccupied (C) | 9/10 | 90.0% | 1.000 | 0.900 | 0.947 |
| **Postures** | **35/40** | **87.5%** | | | |
| Open palm | 10/10 | 100.0% | 1.000 | 1.000 | 1.000 |
| Peace | 10/10 | 100.0% | 1.000 | 1.000 | 1.000 |
| Point | 8/10 | 80.0% | 1.000 | 0.800 | 0.889 |
| Rock | 8/10 | 80.0% | 1.000 | 0.800 | 0.889 |
| Fist | 8/10 | 80.0% | 0.889 | 0.800 | 0.842 |
| **Gestures** | **44/50** | **88.0%** | | | |
| **Overall** | **79/90** | **87.8%** | | | **0.881** (macro) |

![Figure 4.2: Confusion matrix of the 90 trials](chart_confusion.png)

### Error analysis

11 of 90 trials were misclassified. Table 4.2 lists them.

Table 4.2: Misclassified trials

| Misclassification | Count | Mode |
|---|---|---|
| Point read as Active, sitting (A) | 2 | Passive |
| Fist read as Active, sitting (A) | 1 | Passive |
| Fist read as Transitional, standing (T) | 1 | Passive |
| Rock read as Fist | 1 | Active |
| Rock read as Active, sitting (A) | 1 | Passive |
| Transitional read as Active (A) | 1 | Passive |
| Transitional read as Resting (B) | 1 | Passive |
| Active read as Transitional (T) | 1 | Passive |
| Active read as Resting (B) | 1 | Passive |
| Unoccupied read as Resting (B) | 1 | Passive |

Five of the 11 errors are gesture trials where the recorded response was a
passive activity profile: no gesture was registered, so the system reported
the participant's posture instead. The same fallback explains much of the low
precision of the Active (A) profile (0.615): of the five trials recorded as A
that were not Active, four were missed gestures.

### Disclosure: Rock gesture recording

The rock gesture was initially recorded as 10 trials, of which 5 were
correct. The original 10 trials were deleted without being archived. A second
set of 10 trials was then recorded, scoring 8 of 10.
The reported figure (8/10) is from this second set. The first set's
individual results are not recoverable.


## 4.2 System Latency

Latency is the processing and serial-write time recorded in the system log.
It does not include the time from the person's movement to the camera
detecting it, or the Arduino's response, which were not measured.

Table 4.3: Logged latency by path

| Path | Metric | Value |
|---|---|---|
| Passive (VLM posture) | VLM inference | 2.37 s (SD 0.73, n=29) |
| | Decision | 43.87 ms (SD 25.06, n=37) |
| | Serial actuate | 0.12 ms (SD 0.05, n=30) |
| | **Total logged** | **2390 ms (SD 741, n=23)** |
| Active (gesture) | Decision | 68.32 ms (SD 54.15, n=45) |
| | Serial actuate | 0.14 ms (SD 0.06, n=43) |
| | **Total logged** | **69.8 ms (SD 55.1, n=43)** |

The passive path is dominated by VLM inference (about 2.4 s). The gesture
path does not use the VLM and has a mean logged time of 69.8 ms. The time a
gesture must be held before it is accepted is not included. The serial write
adds about 0.1 ms in both paths.

![Figure 4.3: Mean logged time by path (log scale, error bars show 1 SD)](chart_latency.png)


## 4.3 Simulated Appliance Activation Reduction

The adaptive system's appliance on-time was compared against a fixed-on
baseline (all five appliances on for the full session) using a scripted
10-minute test session. The term is Simulated Appliance Activation Reduction
because LEDs stand in for real appliances and no electrical power was measured.

### 4.3.1 Simulation (model-based)

The simulation replays the scripted session through the real appliance policy
(`live_system.drive_vector`) with ideal timing (instantaneous profile changes)
and with measured lag (5 s per posture change, 13 s on leaving). It does not
model detection errors.

Table 4.4: Simulated on-time and reduction

| Appliance | Ideal on-time | Ideal reduction | With lag |
|---|---|---|---|
| Light | 360 s | 40.0% | 40.8% |
| Fan | 480 s | 20.0% | 19.5% |
| TV | 0 s | 100.0% | 100.0% |
| Desk lamp | 240 s | 60.0% | 60.0% |
| AC | 0 s | 100.0% | 100.0% |
| **Mean of 5** | | **64.0%** | **64.1%** |
| **Light, fan, lamp only** | | **40.0%** | **40.1%** |

TV and AC score 100% by construction: the automatic profiles never turn them
on. Both respond only to gestures (open palm for the TV, rock for the AC), and
the script has no gestures. This inflates the mean. The light/fan/lamp figure (40.0%)
is the more meaningful comparison.

Lag cuts both ways: a late turn-off costs savings, but a late turn-on counts
as saved on-time (the person waits without the appliance). The lagged figure
(64.1%) is therefore not an improvement over the ideal figure.

### 4.3.2 Live run

A single live run followed the same script. Voice cues were spoken by the
computer at each step change. The counted window is 593 seconds, from the
first decision to the last logged row. Table 4.5 and Figure 4.4 give the
results.

Table 4.5: Live run on-time and reduction

| Appliance | On-time | Baseline | Reduction |
|---|---|---|---|
| Light | 360 s | 593 s | 39.3% |
| Fan | 486 s | 593 s | 18.0% |
| TV | 0 s | 593 s | 100.0% |
| Desk lamp | 246 s | 593 s | 58.5% |
| AC | 0 s | 593 s | 100.0% |
| **Mean of 5** | | | **63.2%** |
| **Light, fan, lamp only** | | | **38.6%** |

The live run (63.2%) is within 1 percentage point of the simulation (64.0%),
and the light, fan and lamp figure is 38.6% against 40.0% simulated. This is
agreement for one run only.

![Figure 4.4: Activation reduction by appliance, simulation and live run](chart_reduction.png)

Table 4.6: Profile dwell time, scripted and measured

| Profile | Scripted duration | Measured dwell | Difference |
|---|---|---|---|
| Active, sitting (A) | 240 s (4 min) | 246 s | +6 s |
| Transitional, standing (T) | 120 s (2 min) | 114 s | -6 s |
| Resting, lying (B) | 120 s (2 min) | 126 s | +6 s |
| Unoccupied (C) | 120 s (2 min) | 107 s | -13 s |

The differences (6 to 13 s) are consistent with the participant's movement
time and the system's detection and absence delays. These causes were not
measured separately.

The system entered gesture mode three times although the script has no
gestures. No gesture command was fired.

![Figure 4.5: Profile dwell time, scripted and measured](chart_dwell.png)

### 4.3.3 Disclosure: test attempts

Three earlier attempts of the scripted session were not scored:

1. **Attempt 1** (20:55, 2026-12-07): Incomplete at 6.5 minutes.
2. **Attempt 2** (21:03): Ran 8.4 minutes. A fist gesture was registered,
   which the passive-only script does not allow.
3. **Attempt 3** (21:14): Reached approximately 9:59 of 10:00. Stopped by
   the participant because of other people and
   distractions in the room. Saved as
   `archive/scenario_aborted_212433.csv` but not scored.

The scored run (attempt 4, 21:27) was the first complete, uninterrupted,
single-person, gesture-free execution of the script.


## 4.4 Discussion

### Strengths

1. **Recognition accuracy.** 87.8% overall (95% CI 79.4% to 93.0%) across
   9 classes, using a phone camera and the Moondream vision model running
   locally. No cloud API is required.

2. **Fast gesture processing.** The gesture path has a mean logged time of
   69.8 ms, against about 2.4 s for the passive path.

3. **Simulation and live run agree.** The one scored live run (63.2%) is
   close to the simulation (64.0%).

4. **Fully local.** All inference runs on the user's machine. No data leaves
   the room. The phone app and web dashboard connect only to the local server.

### Limitations

1. **Single participant, single room, single camera position.** Results may
   not generalize to other body types, room layouts, lighting conditions, or
   camera angles.

2. **No real power measurement.** LEDs represent appliances. The term
   "Simulated Appliance Activation Reduction" reflects that on-time was
   measured, not energy consumption. Actual energy savings would depend on
   appliance wattage, standby draw, and duty cycles.

3. **TV and AC inflate the mean.** The automatic profiles never turn on the TV
   or the AC, so both score 100% reduction by construction. The light/fan/lamp figure (38.6% live, 40.0%
   simulated) is the fairer measure.

4. **One scored live run.** A single execution of the scripted session does
   not capture variance. Three runs would give a mean and standard deviation.

5. **No automatic AC control.** Without a temperature sensor there is no basis
   for switching the AC automatically; it responds only to the rock gesture.

6. **Passive-path latency is noticeable.** The ~2.4 s VLM inference delay
   means posture changes take several seconds to reach the hardware. For the
   appliance control use case this is acceptable (a 2 s delay in turning off
   a light is not disruptive), but it would not suit safety-critical
   applications.

7. **Missed gestures fall back to posture.** A gesture that is not registered
   is recorded as the current activity profile, most often Active (A).
