# Chapter 4: Results and Discussion

## 4.1 Introduction

This chapter reports what the implemented prototype produced and how it
performed. Section 4.2 follows real inputs through the algorithm, Section 4.3
presents the system interfaces, and Section 4.4 reports and discusses
recognition accuracy, response latency, Simulated Appliance Activation
Reduction and an offline model comparison. The first two sections address the
objectives of designing the decision logic and developing the activity
detection module (Section 1.3), and Section 4.4 addresses the evaluation
objective. The definitions of the evaluation measures are given in
Section 3.2.5.

All results come from a single-room prototype with one participant and one
fixed camera position. The camera was an iPhone 12, and all inference ran on
one Apple M5 laptop with 24 GB of memory. Five indicator outputs on an Arduino
Uno stood in for the appliances; no mains appliance was switched and no
electrical power was measured.

## 4.2 Implemented Algorithm and Processing Results

### 4.2.1 Passive mode: from camera frame to appliance state

The passive path combines three components. MediaPipe Pose, run on a frame
reduced to 960 pixels wide, detects whether anyone is present. Moondream2, a
vision language model of about 1.9 billion parameters with 4-bit quantisation,
receives a 640-pixel-wide frame with the prompt "Describe the people in this
image." A keyword parser then turns its description into one of four activity
profiles and records whether the person is at the desk. Frames with a mean
brightness below 60 on a 0 to 255 scale are first enhanced with contrast
limited adaptive histogram equalisation; the frames shown here were bright
enough not to need it.

Figure 4.1 shows one decision from the trial session of 7 December 2026, and
Table 4.1 lists the matching records.

![Figure 4.1: One passive decision: (a) the frame given to the vision model and (b) the decision frame](figures/trace_passive.jpg)

Table 4.1: Records for the decision shown in Figure 4.1

| Stage | Recorded value |
|---|---|
| Model description (18:38:06) | "The image shows a man sitting at a desk in a room with a computer and a TV. The man is using a laptop ..." |
| Pose label | T (standing) |
| Model profile | A (sitting), answered in 1.0 s |
| Committed profile (18:38:07) | A, at the desk |
| Serial line sent | 1,1,0,1,0 (light, fan, TV, lamp, AC) |
| Trial scored at 18:38:22 | Expected A, recorded A: correct |

The example shows why the two models are given different jobs. In Figure 4.1(b)
the pose box is labelled "standing" although the participant is sitting, while
the vision model's description gives the correct posture. The system therefore
uses pose only to establish presence and takes the posture from the vision
model. The description is not accurate in every detail: the participant is
holding a phone, which this sentence does not mention. The posture and desk
context, which are what the decision uses, are correct.

### 4.2.2 Decision logic

Listing 4.1 shows the rule that combines the two sources. An empty pose result
gives the Unoccupied profile; otherwise the model's posture is used, and when
no model answer is available the current profile is held instead of guessed.

Listing 4.1: live_system.py, fuse_label() (comments and docstring omitted)

```
def fuse_label(pose_label, vlm_label, current="C"):
    if pose_label == "C":
        return "C"
    if vlm_label in ("T", "A", "B"):
        return vlm_label
    return current if current in ("T", "A", "B") else "T"
```

Several guards sit around this rule so that one uncertain frame does not switch
an appliance. A posture must appear in two consecutive model answers, and a new
profile must hold at least 60% of a 4-second window. The room is treated as
occupied only if the model has described a person within the last 10 seconds,
which suppresses poses detected on furniture, and it is declared empty only
after 8 seconds of absence. The committed profile then selects the outputs in
Table 4.2.

Table 4.2: Automatic profiles and gesture commands

| Input | Light | Fan | TV | Desk lamp | AC |
|---|---|---|---|---|---|
| A: Active (sitting) | On | On | Off | On if at desk | Off |
| T: Transitional (standing or walking) | On | On | Off | Off | Off |
| B: Resting (lying) | Off | On | Off | Off | Off |
| C: Unoccupied | Off | Off | Off | Off | Off |
| Gesture | Peace toggles | No gesture | Open palm toggles | Point toggles | Rock toggles |
| Fist | All outputs off | | | | |

Listing 4.2 shows how a gesture command is laid over the automatic profile. The
override stays until the same appliance is gestured again or the room becomes
unoccupied, and switching the AC on forces the fan off.

Listing 4.2: live_system.py, drive_vector() (docstring omitted)

```
def drive_vector(committed, override, at_desk):
    auto = list(FUSED_APP[committed])
    if committed == "A":
        auto[LAMP_IDX] = 1 if at_desk else 0
    final = [auto[i] if override[i] is None else override[i] for i in range(NAPP)]
    return list(exclusive_cooling(final))
```

The result is sent to the Arduino at 9600 baud as one line of five values. The
current build also repeats the line every 3 seconds, and the Arduino switches
all outputs off after 10 seconds without a message.

### 4.2.3 Active mode: gesture control

Gesture mode begins when an upright hand is raised above the face of a detected
person. MediaPipe Hands supplies 21 hand landmarks, and the gesture is
identified from which fingers are extended. A command is accepted only after
the same shape appears in three consecutive frames and is then held for
1 second. Figure 4.2 shows an accepted open-palm command at 18:39:46: the hand
landmarks are drawn, the TV output reads on, and the log records the serial
line 1,1,1,0,0.

![Figure 4.2: An accepted open-palm gesture in the live system](figures/trace_gesture.jpg)

Figure 4.3 shows the output board after an open-palm command, from a separate
bench recording. The status display names the gesture and the output states,
and the small OLED screen, which represents the TV, is lit.

![Figure 4.3: Output board after an open-palm command (separate bench recording)](figures/hardware_open_palm.jpg)

## 4.3 System Interfaces

A local web dashboard, served by a Python state server on the same laptop,
supports the complete workflow of running, testing and reviewing the system.
The server reads the live log, the trial records and the evaluation files, and
the dashboard displays what the server returns. An iPhone application reads the
same server. The prototype has one user role. The screenshots in this section
were captured on 7 December 2026 after the evaluation runs.

### 4.3.1 Starting and monitoring the system

The Home page in Figure 4.4 is where a session starts. It shows whether the
live system is running, a Start button protected by a PIN, the share of time
spent in each profile in the latest session, the appliance states and the most
recent decisions. The capture shows a running session in the Resting profile,
with only the fan on. The Start and Stop control was added after the recognition trials
and was used to start the scripted run in Section 4.4.3.

![Figure 4.4: Home page with the live system running](figures/ui_home.png)

**[PLACEHOLDER: insert a screenshot of the Live page, taken while the system is running, showing the camera view, recognised profile and appliance states.]**

### 4.3.2 Recording evaluation trials

The Trials page in Figure 4.5 is the instrument used for the accuracy results.
The operator selects the expected response, moves into that state or makes the
gesture, and the system's current logged decision is recorded when a countdown
of 3 to 20 seconds ends. The page also counts the trials recorded for each of
the nine response paths. The score is therefore a comparison between the
expected label and the system's decision at one moment, which matters when
reading the errors in Section 4.4.1.

![Figure 4.5: Trials page used to record and score trials](figures/ui_trials.png)

### 4.3.3 Reviewing the results

The Stats page in Figure 4.6 presents the evaluation results computed by the
server from the recorded files: accuracy by response path with its confidence
interval, and the offline model comparison further down the page.

![Figure 4.6: Stats page showing accuracy by response path and model latency](figures/ui_stats.png)

## 4.4 Evaluation Results and Discussion

### 4.4.1 Recognition accuracy

Ninety labelled trials were recorded on 7 December 2026, ten for each of four
activity profiles and five gestures. The recorded decision matched the expected
label in 79 trials, giving 87.8% (95% Wilson confidence interval 79.4% to
93.0%). Passive profiles scored 35 of 40 and gestures 44 of 50. Table 4.3 gives
the result for each path.

Table 4.3: Recognition results by response path

| Response path | Correct | Accuracy | 95% interval | Precision | Recall | F1 |
|---|---|---|---|---|---|---|
| Transitional (T) | 8/10 | 80% | 49.0 to 94.3 | 0.800 | 0.800 | 0.800 |
| Active (A) | 8/10 | 80% | 49.0 to 94.3 | 0.615 | 0.800 | 0.696 |
| Resting (B) | 10/10 | 100% | 72.2 to 100 | 0.769 | 1.000 | 0.870 |
| Unoccupied (C) | 9/10 | 90% | 59.6 to 98.2 | 1.000 | 0.900 | 0.947 |
| Open palm | 10/10 | 100% | 72.2 to 100 | 1.000 | 1.000 | 1.000 |
| Peace | 10/10 | 100% | 72.2 to 100 | 1.000 | 1.000 | 1.000 |
| Point | 8/10 | 80% | 49.0 to 94.3 | 1.000 | 0.800 | 0.889 |
| Rock | 8/10 | 80% | 49.0 to 94.3 | 1.000 | 0.800 | 0.889 |
| Fist | 8/10 | 80% | 49.0 to 94.3 | 0.889 | 0.800 | 0.842 |
| **All paths** | **79/90** | **87.8%** | **79.4 to 93.0** | | | **0.881 (macro)** |

The intervals for single paths are wide, so the differences between 80% and
100% on ten trials should not be read as a ranking of the paths. Figure 4.7
shows where the errors went.

![Figure 4.7: Confusion matrix of the 90 recognition trials](figures/confusion.png)

The errors concentrate in the passive profiles. Five of the eleven were gesture
trials that were recorded as a passive profile, because a trial scores whatever
decision is current and the system returns to activity recognition shortly
after a hand is lowered. This also explains much of the low precision of the
Active profile: four of the five wrong "Active" records were gesture trials.

The system log gives further detail on timing. Table 4.4 lists, for each error,
the nearest log entry that matched the expected response and had not been
counted by any other trial, searching from 20 seconds before to 10 seconds
after the moment of scoring.

Table 4.4: Errors and the nearest unclaimed matching log entry

| Time | Expected | Recorded | Matching entry relative to scoring |
|---|---|---|---|
| 18:43:48 | Active | Transitional | 1 s after |
| 18:44:37 | Point | Active | None found |
| 18:44:47 | Fist | Active | None found |
| 18:46:39 | Point | Active | 5 s before |
| 18:47:20 | Transitional | Active | 1 s after |
| 18:48:20 | Transitional | Resting | 5 s after |
| 18:50:15 | Fist | Transitional | Same second |
| 19:02:45 | Unoccupied | Resting | 1 s after |
| 19:06:20 | Active | Resting | None found |
| 19:21:15 | Rock | Fist | None found |
| 19:22:19 | Rock | Active | Same second |

In seven of the eleven errors a matching entry lies within 5 seconds of the
scoring moment. This is consistent with the response arriving slightly before or
after the countdown ended, rather than never occurring. The log cannot show
which physical action produced each entry, so this remains an interpretation,
and the reported accuracy is not adjusted. For the other four errors the log
gives no such indication, and their causes are not known.

The rock gesture requires a disclosure. A first set of ten rock trials scored
5 of 10, was deleted without being archived, and the path was recorded again,
scoring 8 of 10. Only the second set is in Table 4.3. Repeating one weak path
can bias the result upwards, and the deleted rows have not been reconstructed.
Had the first set been kept in place of the second, the total would have been
76 of 90 (84.4%).

One parser rule was changed after the trials. Replaying the 587 model
descriptions saved during the trial session through the later parser changes
the reading of one of them.

The result meets the expectation that a pretrained vision language model can
describe activity without task-specific training, which Savvidis and
Papakostas (2025) report for such models, and that landmark-based gesture
recognition can drive appliances in real time, as in the smart home systems of
Hobbs and Ali (2025) and Lopes et al. (2026). Those studies use different
gestures, hardware, datasets and scoring, so their figures are not compared
with this one. The present prototype differs mainly in combining the two:
gestures handle deliberate commands, and activity recognition covers the time
when the occupant gives none. For the evaluation objective, the result supports
recognition that works in this room for this participant. It does not show how
the system would perform with other people, rooms or lighting.

### 4.4.2 Response latency

Table 4.5 reports the software processing and serial-write times recorded with
each trial. The passive total adds the model inference, decision and
serial-write times of trials that have all three; the active total adds the
decision and serial-write times.

Table 4.5: Logged processing and serial-write times (mean, sample SD, count)

| Stage | Passive | Active (gesture) |
|---|---|---|
| Model inference | 2,370 ms (SD 730, n=29) | Not used |
| Decision | 43.87 ms (SD 25.06, n=37) | 68.32 ms (SD 54.15, n=45) |
| Serial write | 0.12 ms (SD 0.05, n=30) | 0.14 ms (SD 0.06, n=43) |
| **Total of logged stages** | **2,390.44 ms (SD 740.67, n=23)** | **69.77 ms (SD 55.11, n=43)** |

The passive path is dominated by model inference, which was expected because the
gesture path uses only landmark geometry. These figures are not the time a
person waits. The active total excludes the three-frame confirmation and the
1-second hold. The passive total excludes the wait for the next model call, the
need for two agreeing answers, the 4-second window and, when someone leaves,
the absence delays. Neither includes the Arduino's processing or the LED
response. In the scripted run, profile changes were logged 5 to 22 seconds
after the spoken cue; that interval includes the participant's own movement and
is not a latency measurement.

Section 3.2.5 defines response time from the trigger condition to the hardware
response. That physical measurement has not been made and remains open.

The gap between the two paths supports the dual-mode design: commands that a
person is actively waiting for do not pass through the slower model. The
real-time gesture control reported by Hobbs and Ali (2025) on a Raspberry Pi 5
addresses the same need on different hardware and with a different timing
interval, so no numerical comparison is made.

### 4.4.3 Simulated Appliance Activation Reduction

The adaptive system was compared with a baseline in which all five outputs stay
on. One scripted 10-minute session was run in passive mode with spoken cues:
sit for 2 minutes, stand for 1, lie down for 2, leave for 2, sit for 2 and
stand for 1. The scored window is 593 seconds, from the first decision to the
last log row. Table 4.6 gives the live result beside a model of the same script
that applies the real appliance rules with ideal timing.

Table 4.6: Simulated Appliance Activation Reduction

| Output | Live on-time (of 593 s) | Live reduction | Model, ideal timing (600 s) |
|---|---|---|---|
| Light | 360 s | 39.3% | 40.0% |
| Fan | 486 s | 18.0% | 20.0% |
| TV | 0 s | 100.0% | 100.0% |
| Desk lamp | 246 s | 58.5% | 60.0% |
| AC | 0 s | 100.0% | 100.0% |
| **Mean of five outputs** | | **63.2%** | **64.0%** |
| **Light, fan and desk lamp** | | **38.6%** | **40.0%** |

The TV and AC were never on, because the automatic profiles do not switch them
and the script contains no gestures. Their 100% reductions against an
always-on baseline raise the five-output mean considerably, so the light, fan
and desk lamp figure of 38.6% is the more informative one. A second version of
the model that delays each change by the lag measured in earlier tests
(5 seconds per posture change and 13 seconds on leaving) gives 64.1% and 40.1%.
Late switching can raise or lower this measure, since a late switch-on counts
as time saved.

Figure 4.8 compares the profile the system committed with the script.

![Figure 4.8: Committed profile and scripted activity during the live run](figures/scenario_timeline.png)

All scripted activities appear in the correct order, each starting later than
the script. On the return to the room the system showed Transitional for
9 seconds before Active. The measured times in each profile were 246 s Active,
114 s Transitional, 126 s Resting and 107 s Unoccupied, against scripted times
of 240, 120, 120 and 120 s. Gesture mode opened three times although the script
has no gestures, and no command was accepted.

Three earlier attempts on the same evening were not scored: the first was
incomplete at 6.5 minutes; the second ran 8.4 minutes and included a fist
gesture; the third was stopped at about 9 minutes 59 seconds because of other
people and distractions in the room. The scoring script was also corrected that
evening so that the time after the last profile change is counted.

The close agreement between the live run and the model (63.2% against 64.0%)
was expected, since both apply the same rules to the same script, and it shows
that recognition errors and delays changed little in this one run. It does not
estimate variation between runs. The figure also depends on the script: a
session with more time at the desk would give a lower reduction and one with a
longer absence a higher one. It is a measure of simulated appliance on-time,
not of energy saved.

### 4.4.4 Offline model comparison

Separately from the live trials, Moondream2 and Qwen3-VL were each given the
same 40 labelled frames, ten per activity, with the same prompt and parsing
rule, one model at a time. The offline runs allowed up to 512 tokens per
description, whereas the live system stops at 60. Table 4.7 gives the result.

Table 4.7: Offline comparison on 40 frames

| Model | Correct | Mean time per frame | SD | Maximum |
|---|---|---|---|---|
| Moondream2 | 39/40 (97.5%) | 1.87 s | 0.49 s | 3.12 s |
| Qwen3-VL | 37/40 (92.5%) | 12.85 s | 5.68 s | 24.05 s |

The clear difference is speed: Qwen3-VL took about seven times as long per
frame. The accuracy difference is not established by this set. The models
disagreed in outcome on only four frames, three in Moondream2's favour and one
in Qwen3-VL's (exact McNemar test, p = 0.63). Two further cautions apply. The
prompt was changed after a first run on these frames showed that wording which
assumed a person was present led Moondream2 to report one in empty rooms, so the
set was not fully independent of the prompt choice. In addition, the parser has
since been revised; applied to the same saved descriptions, the current parser
gives 39/40 and 35/40.

The finding supports deploying Moondream2 in this setting, where a faster answer
is needed both to follow changes and to confirm that a person is present. It is
in line with the argument in Section 3.4.3 that heavier models are impractical
for home automation on local hardware (Savvidis & Papakostas, 2025). These
offline figures are not the live system's accuracy or latency.

## 4.5 Summary

Table 4.8 summarises what the evidence establishes for each objective.

Table 4.8: Findings by project objective

| Objective | Established | Still open |
|---|---|---|
| Design decision logic that maps activity to control actions | Four profiles and five gestures mapped to five outputs over USB serial, traced in logs | Network-based control; automatic AC control |
| Develop activity detection on a single edge device | Pose, vision model and hand tracking running locally on one laptop | Other cameras, rooms and occupants |
| Evaluate accuracy, latency and energy-saving performance | 87.8% on 90 trials; logged processing times; 63.2% simulated activation reduction (38.6% for light, fan and lamp) | Physical trigger-to-LED time; repeated scripted runs; power measurement |

Within one room and with one participant, the prototype recognised most trials
correctly and reduced simulated appliance on-time against an always-on
baseline. Its main weaknesses are the slower passive response, missed or
mistimed gestures, and the limited scale of the evaluation. Chapter 5 draws the
conclusions and recommendations.
