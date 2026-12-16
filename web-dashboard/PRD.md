# PRD - web-dashboard: the local smart-home web app and demo fallback

> **Original spec.** Current state and the web file map are at the top of `../docs/CONTEXT.md`.
> Added since: Start/Stop (`/live`), appliance switches (`/override`, phone only), latency by
> session, and the presentation site with its Evaluation tab.
> **Look replaced 2026-12-08:** `design/ventriloc.md` (type and shapes) with the phone app's
> colours. It supersedes every visual rule below, including Sections 7, 10 and 11.

Single source of truth for building `web-dashboard/`. Written 2026-11-15 against
the real code in `~/fyp-prototype/`. This folder has its own Claude Code session.

**Status (2026-11-15): v1 is built.** Section 11 lists where the build departs
from this spec (a Trials tab, web-first layout, a restyle). Where they disagree,
the code wins and Section 11 is the correction.

**Precedence.** This document does not outrank the running Python. If this
document and `live_system.py` or `state_server.py` disagree, the code wins and
this document gets corrected. The three project objectives outrank everything,
including this document. `../app-monitor/PRD.md` is the sibling spec for the
native phone app and remains the authority on the shared data contracts.

---

## 0. MASTER PROMPT (paste this first in the web-dashboard session)

> You are building `web-dashboard`, a React + Vite web app in
> `~/fyp-prototype/web-dashboard`. It serves a final year project: a
> context-aware vision-based smart power management system running on a Mac,
> driving an Arduino over USB serial.
>
> It is two things at once: a **polished smart-home web app**, and the
> **can't-fail demo fallback** for the viva. The native phone app
> (`../app-monitor`) depends on the phone reaching the Mac over a network. On a
> borrowed or hostile WiFi that fails. This dashboard runs in the **Mac's own
> browser** with zero networking involved, so the demo always has a face.
>
> For project state, start with the [handoff](../docs/CONTEXT.md). Sections 11
> and 12 record the dashboard as built. Earlier sections preserve the original spec.
>
> Hard rules:
> 1. **Every feature must trace to a project objective.** Section 1 lists the
>    three. If a feature maps to none of them, do not build it, and say so.
> 2. **Never invent a number.** Every figure on screen traces to a row in a data
>    file served by `state_server.py`. If a metric is not computable, render
>    "not yet measured", never a zero or a guess. Section 5 is the authority.
>    Fabricated evidence in a graded project is unrecoverable at viva.
> 3. **Only ONE file outside this folder may be edited**, and only once:
>    the static-serving route in `../state_server.py` (Section 6.2). Never touch
>    `live_system.py`, `moondream_vlm.py`, `serial_actuator.py`, `camera.py`, or
>    anything in `../app-monitor/`.
> 4. **No cloud. Ever.** No hosting, no CDN for runtime data, no analytics, no
>    external API calls at runtime. RO2's claim is that everything is local, and
>    the thesis problem statement argues against cloud cameras. Violating that
>    hands an examiner a weapon. npm packages at build time are fine.
> 5. **No em dashes** anywhere: UI copy, code comments, chat replies.
> 6. **The Python server serves the BUILT output**, never the Vite dev server.
>    `npm run dev` is for development only. See Section 6.1, the build rule.
> 7. Run `npm run build` and `npx tsc --noEmit` before calling any task done.
>
> Work the phases in Section 8, one at a time. Stop at each boundary and report.
> Give the owner one clear next step, never a long walkthrough.

---

## 1. The three objectives, and how this dashboard satisfies them

Verbatim from the thesis, section 1.3:

> **RO1.** To design a context-aware decision logic layer that maps detected
> activities to power control actions via IoT.
>
> **RO2.** To develop an occupant activity detection module using computer
> vision deployed on a single edge device.
>
> **RO3.** To evaluate the accuracy of activity detection, the response latency,
> and the energy saving performance of the proposed system.

### Coverage matrix

| RO | What the dashboard contributes | Where | Done when |
|---|---|---|---|
| **RO1** | Makes the decision layer visible: detected activity to profile to appliance vector, rendered live | Home, Live | Every stage renders from real rows, and the appliance tiles match `FUSED_APP` |
| **RO2** | Exposes the detection module's internals and proves the edge claim | Live | People count, pose label, VLM label, fusion outcome, presence gate, and a local-only statement all render from real rows |
| **RO3** | Presents accuracy, response latency, and Simulated Appliance Activation Reduction with their sample sizes | Stats | All three render with n, provenance, and honest "not yet measured" where data is absent |

**This dashboard does not collect new evidence.** It presents what
`state_server.py` computes. The Trials instrument that will close the RO3
accuracy gap lives in `../app-monitor` (its PRD Phase 5). If Trials data later
appears in `/metrics`, this dashboard renders it. (As built, the Trials recorder
itself was built in this dashboard; see Section 11.)

---

## 2. The system being monitored (ground truth)

Entry point `../live_system.py`. Five layers, one loop, two modes. The
authoritative description is `../app-monitor/PRD.md` Section 2 and
`../docs/CONTEXT.md`. The short version this dashboard needs:

**Fusion, settled by evidence:** pose = PRESENCE only. The VLM = POSTURE
(T/A/B). While no VLM answer exists the profile is HELD, never guessed. The VLM
also confirms presence within 10 s, which overrides pose's phantom people on
furniture.

**The four passive profiles and their appliance vectors** (`FUSED_APP` in
`live_system.py` is authoritative):

| Profile | Meaning | light | fan | tv |
|---|---|---|---|---|
| `T` | transitional (standing/walking) | 1 | 0 | 0 |
| `A` | active (sitting) | 1 | 1 | 1 |
| `B` | resting (lying) | 0 | 1 | 0 |
| `C` | unoccupied | 0 | 0 | 0 |

**ACTIVE, gestures.** Open palm toggles TV, peace toggles lights, fist is
all-off. Active mode **never sets the fan**. Do not render a fan state in active
mode.

**Known scope limit to respect in the UI:** the system is single-room,
single-occupant. With several people in frame it reads whoever is sitting. Do
not present a people count above 1 as if the profile describes all of them.

---

## 3. Architecture

```
  camera -> live_system.py (pose + VLM fusion) -> serial -> Arduino
                   |
            writes | live_log.csv + live_frame.jpg
                   v
            state_server.py  (port 8000)
             |            |
     JSON API |            | serves web-dashboard/dist/ at /
             v            v
        same-origin fetch from the browser
        (Mac's own browser, or the phone over the LAN/cable)
```

Three rules that keep this safe:

1. **The dashboard is read-only in v1, except the Trials recorder (Section 11).** It never writes `live_log.csv`, never
   opens the serial port, never commands appliances. Controls come later and
   only through the decision layer (`override.json`), never direct to serial.
2. **Same origin.** Because the Python server serves the built files, the API
   is at the same host and port. No CORS, no mixed content, no configured IP.
   This is the main reason Section 6.1 chooses served-build over dev-server.
3. **Everything is local.** No cloud, no account, no telemetry. That is RO2's
   edge claim and the thesis problem statement names cloud cameras as the thing
   being avoided.

---

## 4. Data contracts

The server already publishes everything. Do not invent new endpoints in v1.
Mirror these types in `src/lib/types.ts` exactly. They are the same shapes
`../app-monitor/PRD.md` Section 4.6 defines; change both sides together.

```ts
type Profile = "T" | "A" | "B" | "C";
type Mode = "PASSIVE" | "ACTIVE" | "MANUAL";
type Appliances = { light: boolean; fan: boolean; tv: boolean };

type Decision = {
  at: string;                  // ISO 8601
  date_inferred: boolean;      // the log has no date column, see 4.2
  mode: Mode;
  profile: string;             // Profile | gesture name | "OVERRIDE"
  people: number | null;
  pose: string | null;
  vlm: string | null;
  phone: string | null;        // metadata only, never affects control
  vlm_latency_s: number | null;
  decide_latency_ms: number | null;
  actuate_latency_ms: number | null;
  appliances: Appliances;
};

// GET /health
type Health = { ok: boolean; source: "live" | "replay"; rows: number;
                log_path: string; lan_ip: string; local_name: string | null };

// GET /state
type SystemState = {
  online: boolean;             // false when the log is missing or stale
  stale_seconds: number;
  source: "live" | "replay";   // replay MUST be visible in the UI
  current: Decision | null;
  gate_active: boolean;        // pose and VLM disagreed and pose won
  override: { active: boolean; expires_in_s: number } | null;
};

// GET /history?limit=200   -> Decision[], newest first
// GET /metrics?window=session|today|all
type Stat = { n: number; mean: number; p50: number; p95: number };
type Metrics = {
  window: { from: string; to: string; seconds: number };
  activation: {                // Simulated Appliance Activation Reduction
    reduction_pct: number;
    per_appliance: Record<keyof Appliances,
      { on_seconds: number; baseline_seconds: number; reduction_pct: number }>;
  } | null;                    // null when the window holds a single row
  latency: {
    decide_ms: Record<"PASSIVE" | "ACTIVE", Stat | null>;
    actuate_ms: Stat | null;
    vlm_s: Stat | null;
  };
  profile_distribution: Record<Profile, { seconds: number; pct: number }>;
  timeline: { at: string; seconds: number; mode: Mode; profile: string;
              appliances: Appliances }[];   // oldest first
  accuracy: {
    live: { n: number; correct: number; pct: number;
            per_profile: Record<Profile, { n: number; correct: number; pct: number } | null> } | null;
    offline: { n: number; correct: number; pct: number; captured_at: string } | null;
  };
};

// GET /frame.jpg -> the annotated camera frame, 404 unless under 5 s old
```

### 4.1 Defects to handle, not paper over

1. **`date_inferred` is true.** The log has no date column; the server infers it
   from file mtime. Never claim precision the data lacks. Show relative time
   ("updated 4s ago") rather than absolute timestamps where possible.
2. **Change-triggered, not sampled.** Gaps are dwell time, not missing data.
3. **A quiet log does not mean a dead system.** `online` already accounts for
   the camera frame as a heartbeat. Trust `online`, do not re-derive it.
4. **`/frame.jpg` 404s when no fresh frame exists.** That is the correct
   "camera offline" state, not an error to retry aggressively.

---

## 5. What is and is not computable

Build Stats from this table, not from optimism.

### Computable now
- **Simulated Appliance Activation Reduction** from `metrics.activation`. Report
  per appliance and as a mean. Always state the window length. Label it as
  simulated over LED proxies. Never a watt claim.
- **Response latency** from `metrics.latency.decide_ms` (per mode) and
  `actuate_ms`. This is machine time, label it as such.
- **VLM latency** from `metrics.latency.vlm_s`.
- **Profile distribution** from `metrics.profile_distribution` (dwell time).
- **Offline accuracy** from `metrics.accuracy.offline` (n=12 as of writing).
  Always print n beside the percentage.

### Not computable, render "not yet measured"
- **Live accuracy.** `metrics.accuracy.live` is null until the app-monitor
  Trials instrument writes `trials.csv`. Render the absence honestly. Never 0%.
- **End-to-end camera-to-LED latency.** `decide_ms` is machine time only.
- **Watts, kWh, cost, carbon.** Three LEDs. Any such figure would be invented.

### Caveats the UI must carry
- Every stat card shows its **source and sample size**. A number without
  provenance does not ship.
- When `source` is `"replay"`, a persistent banner says so. Not optional. A demo
  that looks live but is not would be dishonest in front of an examiner.

---

## 6. Build and serving

### 6.1 The build rule (read twice)

The Python server serves the **built output**, `web-dashboard/dist/`. The Vite
dev server is for development only and must never be part of a demo.

```bash
npm run dev     # development only: localhost:5173, proxies /api calls to :8000
npm run build   # produces dist/ ; the Python server serves this
```

**The failure mode this creates:** you change code, forget `npm run build`, and
the demo shows a stale dashboard. Mitigations, all required:

1. `npm run build` is part of "done" for every phase.
2. The server returns `Cache-Control: no-store` for `index.html` so a reload
   always picks up a new build.

Vite config requirements:
- `base: "./"` so asset paths are relative and work when served from Python.
- `build.outDir: "dist"`.
- dev `server.proxy` maps the API paths to `http://localhost:8000` so `fetch`
  code is identical in dev and production (always same-origin relative paths).

### 6.2 The ONE allowed edit outside this folder

In `../state_server.py`, `Handler.do_GET`, add a static-file branch. The API
routes keep priority; anything else falls through to the dashboard.

Requirements:
- API paths (`/health`, `/state`, `/history`, `/metrics`, `/frame.jpg`) are
  matched FIRST and are unchanged.
- Otherwise serve from `web-dashboard/dist/`. `/` serves `index.html`.
- **Path traversal guard.** Resolve the requested path and confirm it stays
  inside `dist/`. Reject anything that escapes. This is a trust boundary and is
  not optional, even on a LAN.
- Correct MIME types via the stdlib `mimetypes` module (js, css, svg, woff2,
  png). A wrong type silently breaks module loading.
- SPA fallback: a path that is not a real file serves `index.html`.
- Missing `dist/` is a normal state before the first build: return a plain
  readable message saying to run `npm run build`, not a stack trace.
- `python ../state_server.py --selftest` must still pass, and the existing
  JSON endpoints must be byte-identical in behaviour.

### 6.3 Developing without hardware

`state_server.py --replay ../fixtures/replay_log.csv` serves a fixture with the
real schema. Build and verify every screen against it. The replay banner must
appear. The camera feed correctly shows "offline" on replay.

---

## 7. Screens

The dashboard has five screens (Home, Live, Stats, Trials, Capture). The original intent was
phone-width first; the owner switched it to web-first (Section 11). It still
collapses cleanly to phone width for the phone over the cable.

### 7.-1 Visual language (originally LOCKED to the reference; superseded in part, see Section 11)

The design is `design/reference-smarthome.png`. Match it closely. It is a clean
light smart-home app, and it maps onto this system almost one to one, which is
exactly why it was chosen. Study the image before writing any component.

**Design tokens** (approximate from the reference; refine against the image,
define once as CSS variables, never hard-code per component):
- Primary green `#4F9E70` (buttons, selected cards, on-toggles, active tab).
  A lighter tint `#E8F3EC` for soft green fills.
- Heading navy `#1E3A5F` (all headings and strong numbers).
- Body text muted slate `#8A94A6`; subtle `#AEB6C2`.
- App background `#F3F5F7`; cards pure white `#FFFFFF`.
- Card radius ~18px, soft shadow (low opacity, ~8px blur, small y offset).
- Pill buttons, fully rounded. Bold navy headings, generous whitespace.

**Keep the FYP profile accents for the four state cards**, so T/A/B/C stay
distinguishable (the reference's four state cards are a single green, but ours
carry meaning): A green `#15803D`, T blue `#3B82F6`, B amber `#F59E0B`,
C slate `#94A3B8`. The CURRENT profile's card is filled with its accent and
white text, like the reference's selected "I'm Home" card; the others are white
with the accent as a dot or label. Everything else (chrome, buttons, toggles,
nav) is the primary green above.

**The mapping from the reference to our real data** (this is the whole point,
build these, do not copy the reference's fake content):

| Reference element | Our real, honest version |
|---|---|
| "Welcome, Christina!" hero + "Get started" | The **login** screen (7.0): same calm hero feel, then Sign in. Header greeting can read "Welcome" + the product name. |
| "Current state" cards: I'm Home / Leaving / Sleeping / Vacation, each "X% activity" | The **four detected profiles**: Active (A) / Transitional (T) / Resting (B) / Unoccupied (C). The current one is highlighted. The "% activity" slot shows that profile's **dwell share** from `metrics.profile_distribution[p].pct`, a real number. Never invent it; if the window is empty show a dash. |
| "Rooms" cards with room photos | One room. Use the **live camera frame** (`/frame.jpg`) as the room card image, with "Camera offline" when no fresh frame. This doubles as the Live view's feed. |
| Device cards with toggles: Lights / Wifi / Air / Fans | The **appliances**: Light, Fan, TV, each a card showing on/off from `current.appliances`. In v1 the toggles are **read-only / reflect state** (a tap does nothing, or shows "automatic" copy), because Controls is v2. A toggle that lies is forbidden (rule 2). The fan shows "auto" in ACTIVE mode. |
| Bottom tab bar: Main / grid / calendar / profile | Our three routes: **Home / Live / Stats**, plus a profile/sign-out item. Green active tab, same floating style. |

Do not render fake rooms, fake devices, temperatures, a robot vacuum, or any
reference content that has no backing data. The look is copied; the content is
always real.

### 7.0 Login (cosmetic demo gate)

A real-looking sign-in screen that gates the UI. **It is a demo gate, not
security**, and a `ponytail:` comment in the code must say so. No server-side
auth, no stored credentials, no hashing theatre. A local flag in
`localStorage` remembers the session; a visible Sign out clears it. Wrap every
storage read and write in try/catch so a private window cannot break the app.

Rationale: it gives the "real product" feel the owner wants with zero security
surface and zero backend work. It traces to no RO, so it stays this thin.

### 7.1 Home - the smart-home face

- Current profile: large letter, label, accent colour, "updated Xs ago".
- Mode chip (PASSIVE / ACTIVE / MANUAL).
- Three appliance tiles: light, fan, tv, on/off. In ACTIVE mode the fan shows
  as unknown, because active mode never sets it.
- Last five decisions.
- When `online` is false: dim the card and say "System not running". Never
  present a stale profile as current.
- When an override is active, show the remaining hold time.

### 7.2 Live - the pipeline, for RO2

The screen that explains the system to an examiner. Legibility over polish.

- **Camera feed** from `/frame.jpg`, polled about twice a second with a
  cache-busting query. Real or absent, never faked. When no fresh frame exists,
  including on replay, show "Camera feed offline".
- Pipeline strip: `people -> pose -> VLM -> fused profile -> appliances`, each
  stage showing its current value from the latest decision.
- When `gate_active`, mark the VLM value overridden and label it "presence gate:
  pose authoritative". This is the headline reliability claim, made visible.
- Phone flag tagged "metadata only, does not affect control".
- Edge statement: "All inference local on this Mac. No cloud. Video stays on
  this machine." This is RO2's deployment claim.
- VLM latency of the last call.
- If `people > 1`, show a quiet note that the system is scoped to one occupant.

### 7.3 Stats - the RO3 report

Ordered to mirror RO3's own clauses. Window selector: session / today / all.

1. **Accuracy.** Live trial accuracy with n when it exists, otherwise "not yet
   measured" with a line explaining that the Trials instrument in the phone app
   produces it. Offline figure beneath as comparison, labelled with its date
   and n.
2. **Response latency.** Per mode, from `decide_ms`, plus `actuate_ms`, labelled
   as machine time, with the note that end-to-end camera-to-LED timing is
   measured separately.
3. **Simulated Appliance Activation Reduction.** Headline percentage, per
   appliance breakdown bars, window length, simulated-proxy label.
4. **Profile distribution.** Hand-built bars, dwell time, with seconds and
   percentage.

Charts: hand-built with CSS and SVG. **Do not add a charting library.** The
shapes needed are horizontal bars and a simple timeline strip.

### 7.4 Global

- Persistent **replay banner** whenever `source` is `"replay"`.
- Polling: `/state` and `/history` every 2 s, `/metrics` every 10 s,
  `/frame.jpg` about every 500 ms on the Live screen only. Pause polling when
  the tab is hidden (`document.visibilitychange`).

---

## 8. Phases

Stop and report at each boundary. Run `npm run build` and `npx tsc --noEmit`
before declaring any phase done.

| # | Phase | Done when |
|---|---|---|
| 1 | **Scaffold + serving.** Vite + React + TS app, `base: "./"`, dev proxy. The one allowed edit to `state_server.py` (6.2) with the traversal guard. | `npm run build` then loading `http://localhost:8000/` shows the app; `--selftest` still passes; a traversal attempt is rejected |
| 2 | **Data layer + login.** `types.ts` mirroring Section 4, a single polling hook, replay state, the cosmetic login gate. | All three states (live, replay, server down) render correctly against the fixture |
| 3 | **Home.** Profile hero, mode chip, appliance tiles, recent decisions, offline handling. | Every value traceable by hand to a fixture row |
| 4 | **Live.** Camera feed, pipeline strip, presence-gate marking, edge statement. | Gate case renders correctly on the fixture row where pose and VLM disagree |
| 5 | **Stats.** The four cards, window selector, honest "not yet measured". | Every number traceable by hand to fixture rows, each with n and source |
| 6 | **Demo-proofing.** Keyboard-free full-screen layout for the viva, dark-mode check, slow/stale behaviour, a final pass for invented numbers and em dashes. | A cold run: build, start server, open browser, everything correct with no console errors |

Phases 1 to 5 need no hardware. Verify everything against the replay fixture.

---

## 9. Terminology

| Use | Never use |
|---|---|
| Simulated Appliance Activation Reduction | energy saving, energy saved, power saved, Simulated Energy Reduction, kWh, cost, carbon |
| Profile T / A / B / C | the green/yellow/red traffic light (dead model) |
| Appliances: light, fan, tv | LEDs as colours |
| Presence gate | hallucination filter |
| Trial accuracy (n=N) | accuracy, unqualified |
| Machine latency / end-to-end latency | latency, unqualified |

---

## 10. Open questions for the owner

1. ~~Product name.~~ **RESOLVED: Awaero.**
2. ~~Visual direction~~ **RESOLVED.** Follow `design/reference-smarthome.png`,
   specified in Section 7.-1: light theme, primary green, navy headings, white
   rounded cards, with the four FYP profile accents kept for the state cards.
3. **Does this replace the phone app in the viva, or sit beside it?** Changes
   how hard Phase 6 pushes on full-screen presentation.
4. ~~Controls in v2?~~ **RESOLVED (2026-12-16): built.** The five Home tiles are now live switches
   that POST `/override` with the PIN, poll `GET /override` for "Set by you" / "Automatic", and
   expose a "Back to automatic" button. The `override.json` path was already wired by the
   2026-12-07 phone work, so no `live_system.py` change was needed. See Section 14.

---

## 11. As built (2026-11-15), and where it departs from this spec

v1 is built. It was verified against the replay fixture, and the Trials and Stats
screens have been used on live runs. Where this section and an earlier section
disagree, this section is the correction (the code wins).

1. **Four routes, not three.** A Trials tab (the RO3 live-accuracy recorder) was
   built in this dashboard, not only in the phone app. You declare the ground truth,
   `state_server.py` snapshots its own live decision and scores it server-side, and
   appends `trials.csv` (POST/GET `/trials`, DELETE `/trials/last`; live accuracy in
   `/metrics.accuracy.live`). The dashboard sends only the label. Because of this,
   `state_server.py` carries more than the one static-serving edit that 6.2 allowed:
   it also hosts the trials endpoints. Results: 73 trials at 94.5% before the
   posture fixes, 77 trials at 89.6% raw after (98.0% once operator timing settled).
2. **Web-first layout, not phone-first (owner decision).** At 900px and wider: a
   fixed left sidebar (232px) with line icons and Sign out, content up to 1600px
   wide. Below 900px: the original topbar plus floating bottom tab bar, now a
   shared rubber (stretch then settle) segmented control; the sidebar's active pill
   uses the same component in vertical mode. CSS-driven, so resizing
   the window flips between them.
3. **Visual language superseded in part.** The locked smart-home reference (green
   primary, navy headings) was replaced, at the owner's request, by `../DESIGN.md`
   in a hybrid form. Chrome is monochrome: canvas `#f5f5f5`, white borderless cards
   with a soft two-layer shadow, near-black headings, dark pill buttons, sidebar
   `#fafafa`. Semantic colour is kept because it carries meaning: profile accents
   (A green, T blue, B amber, C slate), live green and down red, correct green and
   miss red. Cards are borderless on purpose (owner preference over DESIGN.md's
   hairline). Geist is not used: loading it from a CDN would break the no-cloud
   rule (RO2), so the system font stack stays.
4. **Stats additions.** Session timeline strip (one block per decision, width =
   dwell, reveals on load); Accuracy by response path (animated bars with n per
   path, from `/trials`); a 2 column equal-height card grid; a latency "Explain" modal (portaled to body, blur only, no
   tint); a rubber Session/Today/All selector.
5. **Live.** The camera preview shows at the frame's native aspect (no 4:3 crop),
   capped at 480px.
6. **No new runtime dependencies.** A React Bits RubberSegment, a 21st.dev ChartLine
   and BoardUI were reviewed and not installed (they need `motion`, Tailwind or
   shadcn). The rubber control and the charts are hand-rolled CSS/SVG
   (`src/ui/RubberSegment.tsx`, `src/ui/Stats.tsx`). One exception, which needs no
   npm package: the React Bits TechText (JS-CSS) is vendored unmodified as source
   (`src/ui/TechText.jsx`, `.css`, plus a `.d.ts` for strict TypeScript) and draws
   the Awaero logo on the Login screen and the web sidebar. It adds about 19 KB to
   the bundle and makes no network calls (checked: no fetch, eval or storage).

## 12. Viva dashboard update (2026-12-02)

Implemented in `bd16b8d`. This section supersedes earlier descriptions of
demo entry and trial reporting. The Stats headline number animation was removed in
`bd16b8d` and restored afterwards (it flickers for 950 ms, then lands on the exact
server value).

- **Demo entry and layout.** Open dashboard enters the local demo with one click.
  The dashboard uses the browser's fullscreen controls. Its own fullscreen
  button was removed from both layouts. The dashboard keeps its light palette
  when the operating system prefers dark mode. The mobile tab bar fits the
  five screens, and Capture thumbnails scroll within their own rows.
- **Trials and Stats.** Stats owns per-path accuracy for all four profiles and
  five gestures, including Point and Rock. Trials shows recording counts,
  countdowns, recent outcomes, and Undo last. Recording requires a current
  decision from a live source. A pending countdown is cleared when the client
  detects that the source is offline or unavailable.
- **Evidence and styling.** Headline percentages end on the exact server value.
  Missing measurements display “Not yet measured” in the reporting surfaces.
  Simulated Appliance Activation Reduction bars and the Live edge statement use
  neutral colours. Profile and status colours retain their meanings.
- **Stale and offline behaviour.** Home and Live stop presenting the last decision
  as current. The connection status reports the last update age when supplied
  by the server. Live and Capture skip camera image requests when their
  respective status indicates the feed is unavailable. Recorded results and
  thumbnails remain available from the running server.
- **Verification.** Vite build, TypeScript, and server self-tests passed. A fresh
  Chrome session loaded all five screens from the Python server at desktop
  and phone widths with light and dark preferences, respectively. The served
  HTML matched `dist/index.html`. The stale-data run had zero console errors
  and zero external requests. Simulated server loss and recovery also passed.
  Live camera capture and trial writes were outside this verification.

~~Controls (`override.json`) remains v2.~~ Built 2026-12-16, see Section 14.

## 13. Evaluation cards and plain-language help (2026-12-03)

- **Stats cards added:** Response time (trials) with mean and SD per mode, Model latency with a line
  chart of the two models per frame, Scripted session, Logs (download links), a 95% confidence
  interval on accuracy, SD on the Response latency cards. The old Detection accuracy card was removed
  by request. Accuracy by response path is a vertical bar chart with a hover tooltip.
- **Trials:** the capture delay is a segmented control; each record card shows ten ticks for the ten
  trials RO3 asks for.
- **Info buttons:** every card on the Stats page has an "i" button that opens a short plain-language
  explanation (`src/lib/info.ts`, shared wording with the phone app). Other pages have none, by request.
- **Server endpoints used:** `/trials` (now with `latency` and confidence intervals), `/models`,
  `/scenario`, `/logs` and `/logs/<name>`. Verified in headless Chrome with no console errors.

## 14. Sign-in gate and web appliance switches (2026-12-15 and 2026-12-16)

- **Real sign-in (2026-12-15, Codex).** Both the dashboard and the iPhone now
  need the Mac's server password. `state_server.py` writes `~/.awaero/password.txt`
  on first start. The dashboard sets an HttpOnly cookie, the phone stores its
  token in SecureStore. The sign-in UI matches the phone's and the password
  file and session hint were removed from the page. Local sign-in details:
  `../docs/CONNECTIVITY.md#local-sign-in`.
- **Web appliance switches (2026-12-16).** The five Home tiles went from
  display-only to live switches: tap a tile to toggle it, enter the PIN once,
  and the dashboard posts to `/override` through the decision layer, exactly
  as the phone's Controls do. GET `/override` is polled every 1.5 s so each
  tile labels itself "Set by you" or "Automatic". A "Back to automatic" button
  clears every manual override. Switches disable themselves on replay, offline,
  or with no current decision. The PIN is stored in `localStorage.awaero_pin`
  (same key as Start/Stop). The ACTIVE mode "Auto" label on the fan tile was
  dropped: the tile now reads its logged state, same as the phone, so an
  override is never hidden behind "Auto". Source:
  `src/ui/ApplianceSwitches.tsx`, replacing the read-only tiles in
  `src/ui/Home.tsx`. Server, phone app and firmware unchanged.
- **Capture asks before deleting (2026-12-16).** The X on a captured frame deleted it from the Mac at
  once. It now asks first (`window.confirm` in `src/ui/Capture.tsx`).
- **Fixed: appliances shown as on while stopped (2026-12-16).** Since the tiles became switches, Home
  kept the last decision after a stop, for example Fan On. With no live decision each tile now shows
  "-" and off, as before the switches. Checked in headless Chrome on a copy, stopped and running.
- **Profile distribution is a ring chart (2026-12-16).** `src/ui/PieChart.tsx`, hand-built SVG, no new
  package. It sweeps in when scrolled into view, slices slide when the window changes, and hover,
  focus or tap singles one out. Sizes come from the seconds; the list beside it prints the server's
  own percentages. The phone app has the same chart (`awaero-app/src/components/PieChart.tsx`).

## 15. Trials and Capture redesign (2026-12-16)

The phone app's design in the web's Ventriloc shapes; the two stay separate pages.

- **Ring tiles** (`RingTile.tsx`): the ring is the colour key and the progress, with the count inside and
  a tick at 10. Replaced the ten ticks, the colour dots and the counts in words.
- **Status line** (`StatusLine.tsx`) in the cut-corner panel on both pages. It morphs on start and stop and
  says once why nothing can be recorded. The instruction paragraphs and "RO3 instrument" are gone.
- **Trials:** Capture delay sits beside the status; Recent and Logs share a row on a wide screen.
  **Undo last now asks first**; it deleted a row of `trials.csv` on one click.
- **Capture:** the camera (`CameraBox.tsx`) has loading, picture and no-picture faces and leaves as soon as
  the system stops. Click a captured frame to see it large (`FrameViewer.tsx`: Previous, Next, arrow
  keys, Esc), and remove it there after a question. This replaced the X on each picture.
- Scoring, the countdown and the server are unchanged. Checked in headless Chrome on a full copy at
  laptop and phone widths with real clicks: record, undo, capture, page, remove, each with Cancel
  and OK. The running state was simulated in the page; not checked with the live system.

## 16. Stats animations play on scroll (2026-12-16)

Every chart entrance on Stats (bars, columns, lines, the session strip, the ring and the big numbers)
starts when it is scrolled into view, through one shared hook, `src/lib/useSeen.ts`. Before, all but the
ring played on page load, so anything further down had finished before it was seen. Use the hook for new
charts. Checked in headless Chrome by scrolling the real page slowly at laptop and phone widths: none of
the 22 chart animations had started while off screen, and all of them finished.

**Logo (2026-12-16).** The sidebar and the phone-width top bar show the mark beside a smaller AWAERO.
It is `src/ui/Logo.tsx`, vector paths with no background, shared with the sign-in page.

## 17. Home and Live are one page (2026-12-16)

The Live page is gone; the sidebar is Home, Stats, Trials, Capture. Old `?tab=live` links open Home (the
presentation and its publish script still use them).

- **Top:** status line and camera in the cut-corner panel, Start/Stop and the appliance switches beside it.
  On a phone: Start, camera, switches.
- **How it decided** (`Pipeline.tsx`): People, Pose, VLM, Decision, Turned on. It marks an overridden VLM
  answer, and shows hand sign, decision and appliances in gesture mode. Dashes while stopped. Under it,
  two cards: VLM latency and Phone flag, both from the row of the shown decision. The log has "yes" or a
  blank for the phone, so a blank reads "Not mentioned", never "no". With several people in view the People
  step says "one is read". The local-only statement was removed from this page at Amir's request.
- **Below:** Time in each state and Recent activity.
- **Switches:** "Set by you" only on a switch set by hand, and "Back to automatic" only then. The
  "Automatic" labels, the mode chip and the colour dots are gone.
- `useLive.ts` is the phone app's shared running state for the web: the page follows the Start/Stop button at
  once, ignores late answers, and never shows the last run's frame after a restart.
- Names and colours of profiles and gestures live in `src/lib/profiles.ts`.
- Checked in headless Chrome with real clicks against a simulated Mac with the real delays: start,
  switch by hand, back to automatic, gesture, override, two people, stop, quick restart, stopped from
  elsewhere, phone width. Not checked with the live system.
