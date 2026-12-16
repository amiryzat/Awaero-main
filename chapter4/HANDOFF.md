# Chapter 4 (revised): open items

Use `chapter4_results_revised.*`. The older `chapter4_results.*` says no gesture was registered
for the five gesture errors; the log shows that is wrong for three of them.

## Evidence still needed
1. Screenshot of the web Home page with the system running (placeholder in Section 4.3.1). The Live page
   was merged into Home on 2026-12-16, so one new picture can replace Figure 4.4 and the placeholder;
   the text around them then needs a small edit. Take it only
   when you are alone in view: the first attempt showed other people and was not used.
2. Optional: iPhone app screenshot with the 90-trial data (the saved one shows the older 78 trials).
3. Physical trigger-to-LED timing (film movement and LED together), or leave it stated as open.
4. Confirm you were alone in the scored scripted run (the log never counted more than one person).
5. Confirm the camera model: the docs say iPhone 12, a comment in `camera.py` says iPhone 12 Pro.
6. Open the cited papers (Savvidis & Papakostas; Hobbs & Ali; Lopes et al.). I relied only on
   what your Chapter 2 says about them.
7. Check page layout against the UiTM thesis format.

## Added after testing
App switches (manual override from the iPhone) were built after the 90 trials and the scripted
run. If Chapter 4 mentions them, say they were not part of the evaluated build.

**Desk lamp logging limit in the scored run:** an automatic lamp change without a profile change
was not logged. The log gives 246 s lamp on-time; rebuilding from `vlm_descriptions.csv` gives
about 239 s (estimate, not a re-score). Recorded results are unchanged. Later the same night the
code was changed to log these changes and to require two agreeing "at desk" reads.

**Screens changed on 2026-12-08:** the dashboard and phone Stats pages gained a latency-by-session
chart, and the phone card no longer shows the offline 12-frame figure. Screenshots taken before
then show the earlier layout.

**Web dashboard restyled 2026-12-08:** new fonts, shapes and Home layout (same figures and features).
Earlier web screenshots show the old look; retake any that Chapter 4 uses.

**Web Trials page redesigned 2026-12-16:** Figure 4.5 shows the old layout. Retake it, or say it shows
the version used for the trials.

**Web Stats changed 2026-12-16:** Profile distribution is a ring chart. Figure 4.6 shows the accuracy
part of that page, so check whether its screenshot includes this card.

**Desk rule and firmware changed after the trials and the scored run** (committed 2026-12-16): with
several people in view, a person at the desk now wins over one on the bed, and the firmware gained
fan and screen protection. Not part of the evaluated build. No one-person description in the saved
log reads differently.

**iPhone Home and Trials redesigned 2026-12-16** (Home: state and camera in one card, appliance
tiles; Trials: ring tiles). App screenshots taken before then show the old layout.

**`live_system.py` changed 2026-12-09**, after the trials and the scored run: it now logs its
starting state. Say it was not part of the evaluated build if Chapter 4 mentions it.

## Chapters 1 to 3 that no longer match the build
| Where | Says | Build |
|---|---|---|
| 1.3(c), 3.2.5 | energy saving, "Simulated Energy Reduction" | Simulated Appliance Activation Reduction |
| 1.4 | three classes (sitting, sleeping, absent) | four profiles |
| 1.5 | dims the light when sleeping | switches it off, no dimming |
| 3.2.4, 3.2.5 | seven response paths, 70 trials, three gestures | nine paths, 90 trials, five gestures |
| 3.4 | built-in webcam | iPhone camera |
| 3.4.1, 3.4.2 | one frame every three seconds, hand confidence routing | model called at least 1 s apart; hand raised above face |
| 3.4.3 | long classification prompt | "Describe the people in this image." plus a keyword parser |
| 3.4.4, 3.4.5 | single-character commands (V, L, X) | one line of five 0/1 values |
| 3.5 | check hardware list | five LEDs, LCD, OLED, DC fan (wiring unfinished) |
| References | same entries repeated with a, b, c | merge duplicates |
