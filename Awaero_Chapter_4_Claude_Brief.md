# Claude brief for Awaero Chapter 4

Use this file as the writing brief in the Awaero repository. Revise the existing draft into **Chapter 4: Results and Discussion** for the UiTM CS230 final-year project *Context-Aware Vision-Based Smart Power Management System for Room-Level Energy Optimisation Based on Activity Detection*. Deliver a revised Markdown chapter alongside the existing draft, for example `docs/chapter4_results_revised.md`. Preserve the original thesis PDF, existing drafts, trial data, and source code. Give Amir a short list of unresolved evidence and any Chapter 1–3 cross-references that need updating.

## Apply the lecturer’s guidance

The brief synthesises **Week 7 – Write Chapter 4 in Report, Part I** (slides 3–9 and 15–19) and **Week 8 – Write Chapter 4 in Report, Part II** (slides 3–8 and 15–17), presented by AP Ts Dr Nurazzah Abd Rahman.

- At CS230 degree level, Chapter 4 covers the implemented algorithm, the system interfaces, and the findings. Show representative preprocessing results where they explain the algorithm. Include a short, genuine code excerpt where it helps the reader understand the result. Use a text box with Courier New when typesetting code in Word.
- Present evidence with suitable tables, graphs, figures, and screenshots. Introduce each exhibit by number and explain the result it establishes or the pattern it makes visible. Use present tense for what the figure shows and past tense for what you ran or observed. Put detailed rows and logs in the appendix when available. Verify appendix references before using them.
- Arrange interface screenshots in the order the user encounters them. Explain the task or evidence shown in each. Use separate user subsections only if the implementation has genuinely different roles.
- Results establish what was observed. Discussion explains what the observation means, whether it was expected, why surprises may have occurred, how it relates to relevant prior work, and what can reasonably be inferred. Use either separate Results and Discussion sections or pair them by metric. For this chapter, pair them by metric and keep the final synthesis short.
- Use the Week 8 contents page as an example of structure. Its budget visualisation headings are specific to that example.

## Use the current build and its evidence

Read the current `docs/CONTEXT.md`, `docs/PROGRESS.md`, `docs/WIRING.md`, and the existing `docs/chapter4_results.md`. The duplicate draft, report exports, and charts are in `chapter4/`. Use `docs/reference/All Chapter Super Final.pdf` to confirm the project objectives and the evaluation definitions, especially Section 3.2.5. The lecturer asked for the previous chapters to be aligned to the implemented system. Where the old PDF describes three LEDs, seven responses, a built-in webcam, or single-character Arduino commands, check and describe the actual implementation. Verify what was deployed in the runs you are reporting, especially if newer code has since been added.

| Evidence to check | What it supports |
|---|---|
| `camera.py`, `live_system.py`, `scene_activity.py`, `moondream_vlm.py` | The input source and preprocessing, activity inference, decision logic, and deployment configuration |
| `arduino/room_node/room_node.ino`, `docs/WIRING.md`, saved hardware photos | Serial actuation, the five simulated outputs, and demonstrated physical behaviour |
| `web-dashboard/`, `awaero-app/`, `state_server.py`, available screenshots | The implemented interface and where the displayed data comes from |
| `trials.csv`, `stats_report.py`, `state_server.py` | Trial labels, scoring, per-path performance, and logged timing definitions |
| `eval_two_models_results.csv`, `eval_two_models_findings.md`, `docs/EVAL_two_models.md` | The separate offline model comparison and its method |
| `docs/SCENARIO.md`, `archive/scenario_run1.csv`, `scripts/simulate_scenario.py` | The scripted live comparison, actual scoring window, and modelled comparison |

Run `venv/bin/python stats_report.py` and `venv/bin/python stats_report.py scenario archive/scenario_run1.csv` if available. The scenario CSV is Git-ignored and may be missing from a clean checkout. If it is unavailable, identify the recorded source supporting the existing result and mark recomputation as pending. Treat the values below as a verified snapshot to reconcile with the evidence at drafting time. Explain discrepancies before changing figures. If a cited screenshot or physical observation is missing, record the specific capture needed in the handoff.

## Suggested chapter structure

### 4.1 Introduction

State which outputs and tests are reported, their relationship to the three project objectives, and the single-room prototype scope. Keep design rationale and detailed test procedures in Chapter 3 and cross-reference them where appropriate.

### 4.2 Implemented algorithm and processing results

Show one real, traceable example from camera frame through preprocessing, inference, decision, and output. Where available, use the source frame, its processed representation, and the corresponding recognised activity or gesture and appliance state. Explain what MediaPipe Pose contributed to presence detection, what Moondream2 contributed to activity interpretation, and how MediaPipe Hands supported gesture mode. Verify the transition logic, appliance mapping, and current serial protocol in the code. Keep this section focused on what the implemented algorithm produced.

Select one or two short excerpts that clarify the result, such as `scene_activity.interpret()` or `live_system.drive_vector()`. Label the source file and function, and explain the visible behaviour the code accounts for. Use a genuine example of a correct output or a logged failure where the supporting frame and decision can be matched.

### 4.3 System interfaces

Use representative, current screenshots in workflow order. For example, the live camera and recognition state, the appliance status, trial capture and scoring, and the resulting statistics. The local web dashboard and iPhone app can share a subsection if they support the same workflow. Show the mobile interface where it demonstrates a distinct task or adds useful evidence. Describe which values come from the state server. Check that screenshots with older datasets are clearly dated or replaced. A feature screenshot demonstrates that workflow. A measured usability claim requires its own evaluation.

### 4.4 Evaluation results and discussion

**Recognition.** The December 7 dataset contains 90 labelled trials across four passive profiles and five gestures, with 10 per path. The current scorer gives 79/90 (87.8%, Wilson 95% CI 79.4–93.0), with 35/40 passive trials and 44/50 gesture trials. State that scoring compares the logged decision to the expected label, which gives system recognition accuracy. Use a per-path table and a labelled confusion matrix if each answers a distinct question. Explain that five of the eleven errors were gesture trials recorded as a passive profile, showing where the system fell back to activity recognition. Treat any additional explanation of why a gesture was missed as a hypothesis unless the evidence shows the cause. Disclose the reported 5/10 first rock-gesture set that was deleted without archival and the 8/10 repeat included in the table. Explain the risk of optimistic selection without reconstructing missing rows.

**Response latency.** Report the existing figures as logged software processing and serial-write time. Passive mean 2,390.44 ms (sample SD 740.67 ms, n=23) combines VLM, decision, and serial-write timings for complete rows. Active mean 69.77 ms (sample SD 55.11 ms, n=43) combines decision and serial-write timings for complete rows. Preserve the sample counts and use consistent units in each comparison. The report script’s internal label “trigger-to-hardware” overstates the measured interval. Explain which intervals were outside these measurements, including the physical LED response, gesture confirmation, and the full passive transition delay. Report physical trigger-to-LED timing separately only if raw observations are available. For any new physical test, report the start and end events, gestures or transitions tested, timing method, attempts, failures, mean, and sample standard deviation. Otherwise mark Section 3.2.5’s physical latency measure as pending.

**Simulated Appliance Activation Reduction.** Describe the fixed-on baseline, the scripted passive session, and the scored 593-second window from one live run. Report the per-appliance results and both aggregates. The five-output mean was 63.2%. The light, fan, and desk lamp mean was 38.6%. TV and AC were inactive throughout the passive script, contributing 100% reductions relative to their always-on baseline and raising the five-output mean. State that the metric measures simulated appliance on-time. Use the model-based ideal timing figures, 64.0% across five outputs and 40.0% for light, fan, and lamp, as a separate comparison. If including the lagged simulation, label its assumptions and results independently. Explain what the single live run supports, and disclose the three unscored earlier attempts and their recorded reasons.

**Offline model comparison.** Label this as a separate 40-frame evaluation. Moondream scored 39/40 at 1.87 s/frame mean and Qwen scored 37/40 at 12.85 s/frame mean under the recorded offline protocol. Describe the observed speed difference and the limits of inferring an accuracy advantage from this small set. Use these results to support the choice of the deployed model in this setting. Keep these numbers distinct from the live system accuracy and both latency measures.

**Interpretation and prior work.** For each major result, answer what happened, whether it was expected, what the evidence supports about why, and what the finding means for the project objective. Compare with verified Chapter 2 references on equivalent tasks or metrics when possible. If a study used a different task, dataset, hardware, or timing interval, compare the relevant approach or trade-off and state the difference in scope. Cite real sources from the thesis bibliography or verified originals. Keep one-room testing, the small sample, gesture fallback, and the absence of power measurement visible in the conclusions. Use measured comparisons to support claims and qualify proposed explanations.

### 4.5 Summary

Summarise what the implementation and evaluation establish for each objective and identify any open validation. Keep the synthesis brief and point forward to Chapter 5.

## Final checks before delivery

- Verify all captions, table totals, figure references, units, and sample sizes. Use consistent chapter numbering. Mark placeholders clearly and list missing visual evidence for Amir.
- Give each paragraph a job. For example, after citing the confusion matrix, explain what the five gesture trials recorded as passive tell the reader about the source of the errors. Avoid narrating each cell in order.
- Tie the final claims to the actual build and the actual dataset. Preserve the retest and excluded-attempt disclosures. Use **Simulated Appliance Activation Reduction** throughout and reserve physical trigger-to-LED claims for direct measurement.
