what 

# Graph Report - fyp-prototype  (2026-11-29)

## Corpus Check

- 125 files · ~77,789 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 22 file(s) not represented in the graph (top: .csv 8, .ino 5, (none) 4)

## Summary

- 786 nodes · 1510 edges · 54 communities (47 shown, 7 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 34 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)

- State Server API
- Qwen Classifier
- Phone Trials Screen
- Dashboard Dependencies
- Model A/B Eval
- Live System Core
- Phone Controls and Home
- App Icons Config
- Dashboard Types
- Phone Connection
- Dashboard App Shell
- Dashboard Stats
- Pose Engine
- Dashboard TS Config
- Phone Dependencies
- Phone Layout
- Dashboard Trials
- Phone Stats
- VLM Evaluation Findings
- Phone Settings
- Camera Pinning
- Frame Capture Utils
- Awaero App Rules
- Project Context and Hardware
- Architecture and Engine Decision
- Minor Cluster 25
- Minor Cluster 26
- Minor Cluster 27
- Minor Cluster 28
- Minor Cluster 29
- Minor Cluster 30
- Minor Cluster 31
- Minor Cluster 32
- Minor Cluster 33
- Minor Cluster 34
- Minor Cluster 35
- Minor Cluster 36
- Minor Cluster 37
- Minor Cluster 38
- Minor Cluster 39
- Minor Cluster 40
- Minor Cluster 41
- Minor Cluster 42
- Minor Cluster 43
- Minor Cluster 44
- Minor Cluster 45
- Minor Cluster 46
- Minor Cluster 47
- Minor Cluster 48
- Minor Cluster 49
- Minor Cluster 50
- Minor Cluster 51
- Minor Cluster 52

## God Nodes (most connected - your core abstractions)

1. `main()` - 23 edges
2. `useSystem()` - 18 edges
3. `FYP Checklist (built vs not built)` - 18 edges
4. `_selftest()` - 16 edges
5. `react-native` - 15 edges
6. `compilerOptions` - 15 edges
7. `RESUME: where we left off` - 14 edges
8. `web-dashboard PRD (Awaero local web app and demo fallback)` - 14 edges
9. `expo` - 13 edges
10. `metrics()` - 13 edges

## Surprising Connections (you probably didn't know these)

- `No cloud, ever (RO2 edge claim)` --semantically_similar_to--> `Architecture rules (only live_system owns serial, server never writes live_log, LAN-local)`  [INFERRED] [semantically similar]
  web-dashboard/PRD.md → awaero-app/PRD.md
- `Persistent replay banner` --semantically_similar_to--> `Replay fixture and persistent replay banner`  [INFERRED] [semantically similar]
  web-dashboard/PRD.md → awaero-app/PRD.md
- `Can't-fail demo fallback in the Mac's own browser` --semantically_similar_to--> `Decisions locked (local web app backup, not Vercel; passive = Moondream)`  [INFERRED] [semantically similar]
  web-dashboard/PRD.md → docs/RESUME.md
- `Web dashboard UI pass and DESIGN.md hybrid restyle` --implements--> `DESIGN.md Style Reference (clinical blueprint on frosted paper)`  [EXTRACTED]
  docs/RESUME.md → DESIGN.md
- `Policy table as live in code` --implements--> `Recommended appliance decision table`  [EXTRACTED]
  docs/WIRING.md → FYP_Room_Activity_and_Appliance_Decision_Profiles.md

## Import Cycles

- None detected.

## Hyperedges (group relationships)

- **Passive fusion: pose presence plus VLM posture to profile** — docs_checklist_layer4_fusion, docs_vlm_vs_pose_division_of_labour, docs_eval_passive_vlm_pose_phantoms, awaero_app_prd_presence_gate [INFERRED 0.85]
- **RO3 evaluation: trials, metrics and stats dashboards** — awaero_app_prd_trials_tab, awaero_app_prd_trials_csv, awaero_app_prd_stats_tab, web_dashboard_prd_as_built, docs_checklist_ro3_trials [INFERRED 0.85]
- **VLM engine selection evidence (prompt study, A/B, decision)** — docs_eval_passive_vlm_prompt_wording, docs_eval_two_models_results, docs_checklist_moondream_default, docs_context_moondream_decision [INFERRED 0.85]

## Communities (54 total, 7 thin omitted)

### Community 0 - "State Server API"

Cohesion: 0.06
Nodes (30): capture_counts(), captured_files(), decision(), delete_capture(), delete_last_trial(), frame_fresh(), gate_active(), Handler (+22 more)

### Community 1 - "Qwen Classifier"

Cohesion: 0.06
Nodes (20): ask(), main(), parse_label(), parse_phone(), true_label(), find_port(), LcdDisplay, _selftest() (+12 more)

### Community 2 - "Phone Trials Screen"

Cohesion: 0.09
Nodes (32): dotFor(), GESTURES, POSTURES, RecordButton(), styles, Trials(), APPLIANCE_LABELS, GESTURE_LABELS (+24 more)

### Community 3 - "Dashboard Dependencies"

Cohesion: 0.08
Nodes (29): @types/node, @types/react-dom, vite, @vitejs/plugin-react, allowScripts, esbuild@0.25.12, dependencies, react@^19.1.0 (+21 more)

### Community 4 - "Model A/B Eval"

Cohesion: 0.12
Nodes (18): agreement(), check_data(), describe(), engines(), main(), rescore(), run(), _selftest() (+10 more)

### Community 5 - "Live System Core"

Cohesion: 0.10
Nodes (15): control_hand_debug(), debounce_vlm(), decide_mode(), drive_vector(), exclusive_cooling(), _fake_hand(), fuse_label(), _gesture_hand() (+7 more)

### Community 6 - "Phone Controls and Home"

Cohesion: 0.14
Nodes (23): ROWS, styles, ago(), APPLIANCE_UI, Home(), mmss(), styles, CameraFeed() (+15 more)

### Community 7 - "App Icons Config"

Cohesion: 0.08
Nodes (25): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, typedRoutes, expo, android (+17 more)

### Community 8 - "Dashboard Types"

Cohesion: 0.12
Nodes (23): APPLIANCE_LABELS, Appliances, Decision, Health, Metrics, Mode, Profile, Stat (+15 more)

### Community 9 - "Phone Connection"

Cohesion: 0.14
Nodes (21): Settings(), Controls(), Decision, candidateHosts(), checkWifiPath(), Health, learn(), Learned (+13 more)

### Community 10 - "Dashboard App Shell"

Cohesion: 0.15
Nodes (12): App(), CaptureBanner(), ConnLine(), Dashboard(), NAV, svg, Tab, isSignedIn() (+4 more)

### Community 11 - "Dashboard Stats"

Cohesion: 0.20
Nodes (18): ACC_PATHS, AccuracyByPathCard(), AccuracyCard(), ActivationCard(), AnimatedBar(), big, DistributionCard(), InsightModal() (+10 more)

### Community 12 - "Pose Engine"

Cohesion: 0.16
Nodes (5): analyse(), bbox_of(), _overlap(), posture_of(), _selftest()

### Community 13 - "Dashboard TS Config"

Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, jsx, lib, module, moduleResolution, noEmit, noFallthroughCasesInSwitch (+8 more)

### Community 14 - "Phone Dependencies"

Cohesion: 0.13
Nodes (15): dependencies, expo-glass-effect@~58.0.5, expo-linking@~58.0.16, expo-router@~58.0.30, @expo/vector-icons@^15.0.2, react@19.3.0, react-dom@19.3.0, react-native@0.88.1 (+7 more)

### Community 15 - "Phone Layout"

Cohesion: 0.18
Nodes (11): TabLayout(), CaptureBanner(), Glass(), IconName, ICONS, LIQUID, PillTabBar(), styles (+3 more)

### Community 16 - "Dashboard Trials"

Cohesion: 0.18
Nodes (13): AnimatedNumber(), reduceMotion(), DELAYS, GESTURES, LABELS, PathRow(), POSTURES, RecordButton() (+5 more)

### Community 17 - "Phone Stats"

Cohesion: 0.23
Nodes (13): Card(), clock(), day(), dur(), Lane(), LatencyRow(), NotMeasured(), PROFILE_ORDER (+5 more)

### Community 18 - "VLM Evaluation Findings"

Cohesion: 0.19
Nodes (13): Activity-based redesign Phase 1, scene_activity.py description to activity parser, GPU contention: MediaPipe vs Ollama (44 s vs 10 s), Prompt wording decides whether no person mentioned means empty (Run 12), Capture tab data collection from mounted iPhone, Two-VLM activity A/B methodology and results, A/B limitations (single room, offline latency lower bound, prompt-sensitive), Sequential same-frame same-prompt comparison method (+5 more)

### Community 19 - "Phone Settings"

Cohesion: 0.19
Nodes (10): styles, Wifi, styles, Profile, Accent, CARD_SHADOW, COLORS, NEUTRAL (+2 more)

### Community 20 - "Camera Pinning"

Cohesion: 0.32
Nodes (7): allowed_indices(), find_index(), main(), enhance_if_dark(), main(), main(), Actuator

### Community 21 - "Frame Capture Utils"

Cohesion: 0.26
Nodes (5): main(), next_index(), main(), main(), working_indexes()

### Community 22 - "Awaero App Rules"

Cohesion: 0.18
Nodes (11): EAS build and CNG rules, Expo Router navigation convention, Expo SDK rules (read versioned docs, never trust memory), app-monitor (old app, untouched), Awaero phone app (com.amiryzat.awaero), state_server.py JSON contract (port 8000), app-monitor PRD (FYP instrument and smart home app), Master prompt hard rules (trace to objective, never invent numbers, surgical edits) (+3 more)

### Community 23 - "Project Context and Hardware"

Cohesion: 0.18
Nodes (12): Five appliance LEDs (pins 9,10,11,8,7), Demo decisions (static camera, cardboard house, 5V only), FYP Context for a new chat, Project: Context-Aware Vision-Based Smart Power Management, How Amir likes to work, FYP hardware handoff (historical), Original 3-LED wiring and arduino-cli upload steps, Physical wiring map (+4 more)

### Community 24 - "Architecture and Engine Decision"

Cohesion: 0.21
Nodes (11): Moondream default engine decision, Dual-mode five-layer architecture (passive T/A/B/C, active gestures), Thesis conclusions (prompt over model size, benchmark must match job), Datasets (old webcam with mislabelled C frames, new iPhone room frames), Passive engine evaluation: Moondream2 vs Qwen3-VL, Live Moondream runs 13 and 14 (leaving to C in 10-18 s), Pose phantoms on furniture at ~1.00 confidence, Qwen3-VL is a thinking model (do not cap num_predict) (+3 more)

### Community 25 - "Minor Cluster 25"

Cohesion: 0.32
Nodes (10): signIn(), field, Login(), submit(), approach(), clamp01(), noise(), signed() (+2 more)

### Community 26 - "Minor Cluster 26"

Cohesion: 0.18
Nodes (11): Simulated Appliance Activation Reduction (mandated term), Allowed live_system.py edits (override, latency fields, frame relay), Computable vs not-computable metrics, RO3 evaluate accuracy, response latency and activation reduction, Stats tab (RO3 report), Mandated and banned terminology, Fixes from 2026-11-15 live run (debounce, fist latch, PASSIVE row), RO3 trial results (94.5% before, 89.6%/98.0% after fixes) (+3 more)

### Community 27 - "Minor Cluster 27"

Cohesion: 0.20
Nodes (11): live_log.csv schema and known defects, Replay fixture and persistent replay banner, state_server.py endpoints, Smart Power Dashboard HTML entry page (loads src/main.tsx), Serve built dist/, never Vite dev server; build stamp in footer, Shared data contracts (Decision, SystemState, Metrics), web-dashboard PRD (Awaero local web app and demo fallback), Cosmetic login gate (demo gate, not security) (+3 more)

### Community 28 - "Minor Cluster 28"

Cohesion: 0.24
Nodes (9): devDependencies, @types/react@~19.3.0, typescript@~6.0.3, @types/react, typescript, main, name, private (+1 more)

### Community 29 - "Minor Cluster 29"

Cohesion: 0.24
Nodes (3): _camera_names(), probe(), _yields_frame()

### Community 30 - "Minor Cluster 30"

Cohesion: 0.24
Nodes (8): Card component (hairline plus faint elevation), Monochrome color tokens (Canvas, Paper, Ink, Hairline, Ember), Geist typography scale, Pill buttons (filled, ghost, outline), Radius hierarchy (18px interactive, 24px containers), DESIGN.md Style Reference (clinical blueprint on frosted paper), Three-tone surface stack (canvas, sidebar, card), Visual language (original smart-home reference, superseded by DESIGN.md hybrid)

### Community 31 - "Minor Cluster 31"

Cohesion: 0.20
Nodes (8): Revised decision policy with HOLD sentinel, Appliance policy FUSED_APP (5 appliances), Activity-based redesign pivot and A/B result, First full 5-appliance camera-to-LED live run (2026-11-22), Air conditioner temperature-dependent policy (27C on, 25C off), Bedroom plus study room scope, FYP Room Activity and Appliance Decision Profiles (supervisor spec), Activity detection, context interpretation, appliance decision layers

### Community 32 - "Minor Cluster 32"

Cohesion: 0.24
Nodes (5): apply(), classify_gesture(), fingers_up(), hand_is_upright(), led_state()

### Community 33 - "Minor Cluster 33"

Cohesion: 0.22
Nodes (4): Geo, reduceMotion(), RubberSegment(), TechTextProps

### Community 34 - "Minor Cluster 34"

Cohesion: 0.22
Nodes (9): scripts, android, ios, ios:phone, ios:sim, lint, start, typecheck (+1 more)

### Community 35 - "Minor Cluster 35"

Cohesion: 0.36
Nodes (5): box(), build(), cyl(), mat(), reset_scene()

### Community 36 - "Minor Cluster 36"

Cohesion: 0.22
Nodes (9): Camera pinned to index 1 (iPhone 12), FYP Checklist (built vs not built), Known limitations for Q&A, Layer 2 mode selection (raised hand above face enters ACTIVE), LCD on the same Arduino; random-symbols resolved, Cardboard model house demo build, Stepper fan parked (too slow), DC motor on order, Borrowed WiFi isolates clients; bring one controlled network to viva (+1 more)

### Community 37 - "Minor Cluster 37"

Cohesion: 0.25
Nodes (8): Gesture override per appliance (held 60 s), Model comparison Qwen 2b/4b/8b vs Moondream, FYP Progress tracker, Gesture toggle double-fire limitation, Hardware: 5 LEDs + LCD + OLED on one Uno, Next steps (model house, DHT22, DC motor, chapters), Qwen vs Moondream configuration table, LCD hardware I2C and OLED software I2C buses

### Community 38 - "Minor Cluster 38"

Cohesion: 0.25
Nodes (7): Recommended appliance decision table, Profile A Active (sitting), Profile B Resting (lying), Profile S Sleeping (extension), Profile T Transitional (standing), Profile C Unoccupied, Transition handling and delay logic

### Community 39 - "Minor Cluster 39"

Cohesion: 0.29
Nodes (6): { defineConfig }, expoConfig, eslint@^9.0.0, eslint-config-expo@~58.0.4, eslint, eslint-config-expo

### Community 40 - "Minor Cluster 40"

Cohesion: 0.29
Nodes (7): trials.csv (server-owned RO3 instrument data), Trials tab (RO3 instrument, countdown, settle gap, randomised session), Release-only build scripts (avoid prebuilt pods flavor trap), Mac auto-discovery and Wireless check, Awaero app status and changes versus app-monitor, Trials safety rules (offline block, undo confirm, background drop), Where results live (trials.csv, archive, live_log.csv)

### Community 41 - "Minor Cluster 41"

Cohesion: 0.29
Nodes (6): compilerOptions, paths, strict, extends, include, expo/tsconfig.base

### Community 42 - "Minor Cluster 42"

Cohesion: 0.52
Nodes (6): ApplianceStage(), Arrow(), CameraFeed(), Live(), PipelineStrip(), Stage()

### Community 43 - "Minor Cluster 43"

Cohesion: 0.33
Nodes (6): Live tab (pipeline strip, edge indicator, camera feed), Presence gate (pose authoritative over VLM B/C when upright), RO2 activity detection on a single edge device, Layer 4 fusion: pose = presence, VLM = posture, How the live system works (960 px detection, VLM presence confirm, modes), Screens Home, Live, Stats, Trials

### Community 44 - "Minor Cluster 44"

Cohesion: 0.33
Nodes (4): RESUME: where we left off, Dashboard server as launchd service, OLED SH1106 TV display on software I2C, Web dashboard UI pass and DESIGN.md hybrid restyle

### Community 45 - "Minor Cluster 45"

Cohesion: 0.40
Nodes (3): log_row(), vlm_worker(), vlm_read()

### Community 46 - "Minor Cluster 46"

Cohesion: 0.50
Nodes (3): Architecture rules (only live_system owns serial, server never writes live_log, LAN-local), Controls tab (manual override, RO1 manual path), Not built: Controls override, trial export

## Knowledge Gaps

- **44 isolated node(s):** `expo/tsconfig.base`, `Geist typography scale`, `Profile B Resting (lying)`, `Profile S Sleeping (extension)`, `Profile C Unoccupied` (+39 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 283 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions

_Questions this graph is uniquely positioned to answer:_

- **Why does `react-native` connect `Phone Controls and Home` to `Phone Trials Screen`, `Phone Connection`, `Phone Dependencies`, `Phone Layout`, `Phone Stats`, `Phone Settings`, `Minor Cluster 28`?**
  _High betweenness centrality (0.016) - this node is a cross-community bridge._
- **Are the 5 inferred relationships involving `main()` (e.g. with `.close()` and `.show()`) actually correct?**
  _`main()` has 5 INFERRED edges - model-reasoned connections that need verification._
- **What connects `expo/tsconfig.base`, `Geist typography scale`, `Profile B Resting (lying)` to the rest of the system?**
  _44 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `State Server API` be split into smaller, more focused modules?**
  _Cohesion score 0.05701592002961866 - nodes in this community are weakly interconnected._
- **Why does `FYP Checklist (built vs not built)` connect `Minor Cluster 36` to `Minor Cluster 37`, `Minor Cluster 43`, `Minor Cluster 44`, `VLM Evaluation Findings`, `Project Context and Hardware`, `Architecture and Engine Decision`, `Minor Cluster 26`, `Minor Cluster 31`?**
  _High betweenness centrality (0.012) - this node is a cross-community bridge._
- **Should `Qwen Classifier` be split into smaller, more focused modules?**
  _Cohesion score 0.06390977443609022 - nodes in this community are weakly interconnected._
- **Why does `RESUME: where we left off` connect `Minor Cluster 44` to `Minor Cluster 36`, `Minor Cluster 37`, `Minor Cluster 40`, `Awaero App Rules`, `Project Context and Hardware`, `Minor Cluster 26`, `Minor Cluster 31`?**
  _High betweenness centrality (0.012) - this node is a cross-community bridge._
