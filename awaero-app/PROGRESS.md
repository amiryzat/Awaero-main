# Progress: awaero-app

Read with `CONTEXT.md`. Last updated 2026-12-16.

## Status
Built and installed on the iPhone 17 as **Awaero**, next to the old
`app-monitor`. Everything on screen comes from `../state_server.py`.

## 2026-12-16 Stats: ring chart, and charts that play on scroll

- **Profile distribution** is the web's ring chart (`PieChart.tsx`, react-native-svg, no new package). It
  sweeps in when scrolled to; tap a slice or its row to single it out, tap again to let go. Sizes come
  from the seconds, and the list prints the server's own percentages.
- The strip that was in the same card is now its own **Session timeline** card, as on the web.
- **Every chart on Stats starts when it is scrolled to**, once per visit to the tab (`useSeen.ts`): the ring,
  the accuracy columns, the line charts and the big numbers. Before, they played when the tab
  opened. Use the hook for new charts.
- Checked in the iPhone 17 and SE simulators with a copy of the real numbers: the sweep, two slices
  picked through the tap code, Session and All. Not checked: a finger on the ring.

## 2026-12-16 Capture redesign

- The black preview box became the Home room card: status line, then the camera with its loading
  ring and fades (`RoomStatus.tsx`, `CameraFeed.tsx`). The two text paragraphs are gone, and
  "Saved" appears beside the "Capture a frame" title so nothing moves.
- **Removing a frame now asks first.** The red X deleted the file from the Mac on one tap. Tap a picture to see it large, swipe through that label
  (`FrameViewer.tsx`), then Remove frame, then confirm. The viewer keeps the list it opened with,
  so Remove always means the picture on screen.
- Capturing is blocked as soon as the system goes offline; before, the last frame could still be
  saved for about 5 s after a stop.
- Checked with made-up frames on a stand-in server (iPhone 17, and the main states on the SE): live,
  stopped, save, open, page to another frame, the question, remove. No real frame was touched. The web
  Capture page keeps its X buttons and now asks first too.

## 2026-12-16 Trials redesign

- **Tiles** (`ProgressTile.tsx`, used by Trials and Capture): a ring with the name beside it. The
  ring is both the colour key and the progress: the count sits inside and becomes a tick at 10. It
  replaced the colour dots and the "10 recorded, target met" line. "-" means not loaded.
- Gestures use the same colours as the Stats chart (`pathColor` in `theme.ts`).
- The top card is the Home status line (`RoomStatus.tsx`). Not running, it says "Not ready to
  record" and why, once; the instruction paragraph, the "RO3 instrument" caption and the orange
  warning are gone. Replay still says that trials need the live system.
- "Accuracy so far" is the overall figure only. Accuracy per path is on Stats.
- Recording, the countdown, scoring and Undo are unchanged. Checked against a stand-in server in the
  iPhone 17 and SE simulators: two trials recorded (7 to 8, and 9 to 10 with the tick), stopped,
  and Capture. No trial was recorded on the real system. The web Trials page is unchanged.

## 2026-12-16 Home: room card and appliance tiles

- **Order on Home:** Start/Stop, room card, appliances, pipeline, recent decisions.
- **Room card:** the current state and the camera picture in one card. Running: the profile ring,
  the state, then "Passive mode · updated 3s ago" as plain text (this replaced the mode pill beside
  the "Room" title). Not running: a video icon, "Live video", and the reason in small text. Below
  it the 16:9 picture (`CameraFeed.tsx`), or "No camera picture". The polling is unchanged.
- **Start and stop morph** (`RoomStatus.tsx`): the icon and the ring share one 48 pt circle, so one
  turns into the other in 0.38 s and back again on stop. Core `Animated` on the native driver,
  opacity and transform only, no new package. Reduce Motion gets a plain fade. Keep the transforms
  attached under Reduce Motion: removing them froze the letter at 70% size.
- **Camera box** (`CameraFeed.tsx`): a turning ring and "Loading video" while the system starts, the
  picture fades in when it arrives and out on stop. After 30 s with no picture it says "No camera
  picture" and keeps trying.
- **Fixed: frozen picture after Stop.** `state_server.py` goes on serving the last frame for 5 s and
  the app then waited for three misses, about 6.5 s in all. `useLive.ts` now holds one running
  state for the button, the status line and the camera, so the picture leaves about 0.2 s after
  Stop. It also ignores the "still running" answers while the process closes, waits out the old
  frame on a quick restart, and treats online then offline as a stop (Mac or web).
- Point and Rock now read "Point (desk lamp)" and "Rock (AC)" instead of the raw log word.
- **Appliances** are tiles in two columns, with AC across the last row: icon, small switch (native
  switch scaled to 0.8), name, On or Off. "Set by you" shows only on a switch set by hand, and
  "Back to automatic" sits beside the Appliances title only then. No "Automatic" labels. This
  replaced the one-card list built earlier the same day. The switch logic is unchanged.
- Each tile is a `DeviceCard.tsx`.
- Checked against a stand-in server in the iPhone 17 and iPhone SE simulators: passive, gesture,
  manual, override, no camera, stopped, Mac unreachable, and all four tabs. Not checked: a real
  switch press, and the real camera picture in the new card.
- The web dashboard still has its older tiles.

## 2026-12-16 sign-in screen

The dashboard now follows the iPhone sign-in layout. Both screens removed the
password-file and session-duration hint. Those details are in the
[local sign-in guide](../docs/CONNECTIVITY.md#local-sign-in).
The web build succeeded and the updated app installed and launched on the iPhone 17.

## 2026-12-15 iPhone navigation and sign-in

- **Home** has Start/Stop, the decision, five PIN-protected appliance switches, Back to automatic, the camera and pipeline, and Recent decisions. The Home camera polls only while Home is focused.
- **Stats** still has Session, Today and All. **Trials** has a Trials / Capture switcher. The countdown and result appear above the bar across all tabs. **Settings** now has its own tab, and Saved logs still opens a modal.
- The iPhone uses Expo Router's native tab bar. The flicker fix in `a7f8724` stops the screen from fading from transparent on every tab switch. Mac discovery and polling run independently of the transition.
- The sign-in gate for iPhone and web and the iPhone's animated splash were added in `5b99371`. That commit is also the [six-tab recovery checkpoint](../CLAUDE.md#recovery-checkpoint).
- The redesign passed simulator checks on the iPhone SE and 17 Pro Max using test data. The release build with the flicker fix installed and launched on Amir's iPhone 17. The final touch check was left to Amir. An upward swipe starting on the Fan switch toggled it in the SE simulator. Physical behavior for that gesture is unverified.

## 2026-12-03: connection, saved data, new screens
- **Two or more connections at once.** `src/lib/useSystem.ts` probes every address all the time (USB
  cable, WiFi, Bonjour name, plus every Mac address the server reports in `/health`) and keeps a live
  table, shown in Settings, Connections. Data comes from the best live path (typed address, cable,
  WiFi, names); the runner-up is asked at the same moment and used if the best has not answered in
  0.35 s. A path stays live 3 s after its last answer so one dropped packet never blanks the screen.
  If nothing answers it keeps searching and sweeps the phone's own network every 10 s.
- **Screen stays on** (`expo-keep-awake` in `src/app/_layout.tsx`). A locked iPhone stops answering on
  WiFi and pauses the app, which looked like a dead network.
- **Saved data** (`src/lib/offline.ts`). While connected it saves every CSV log once a minute and the
  last statistics. Stats shows the saved copy with its time when the Mac is out of reach; Settings,
  Saved logs (`src/app/logs.tsx`) opens and shares the files. A live decision is never replayed.
- **Settings:** a Connection check explains in plain words why it cannot connect, and the keyboard no
  longer covers the Mac address box.
- **New screens and cards:** Capture tab, Point and Rock trial paths, animated numbers, vertical bar
  chart and line chart (`react-native-svg`), Response time (trials), Model latency, Scripted session,
  confidence interval, SD on the latency rows, web palette, page fade-in, and an info icon with a
  plain-language explanation on every card of the Stats tab (`src/lib/info.ts`, same wording as the
  web). The other tabs have none, by request.
- **Tests:** `npm run test:connection` runs 5 files in `scripts/connection-tests/` against the real
  `useSystem.ts` and `offline.ts` with a fake Mac: failover with a hanging cable, no blinking under
  20% packet loss and 15% hanging requests, a changed Mac address, a new USB address, the offline cache.
- **Install without a cable:** `npm run ios:phone` builds, installs over WiFi and relaunches. If the
  launch is refused the phone is locked: unlock and retry.
- **Measured on the real phone:** plug-in to data over the cable 1.2 s to 2.3 s (one slow case of
  about 29 s after the Mac chose a new USB address, cause unproven); unplug leaves at most 0.76 s of
  silence and WiFi data arrives within 0.58 s. See `../docs/CONNECTIVITY.md`.

## What changed versus app-monitor (2026-11-16)
The app was brought up to the data the web dashboard already shows.

- **Five appliances** (light, fan, TV, desk lamp, AC) on Home, Live, Stats and
  Controls. The old app only knew three.
- **Trials tab** (new, 4th of 5 tabs): the RO3 recorder. Tap what the system
  SHOULD read, get into position, and the server scores its own decision when
  the countdown hits zero. Same `/trials` endpoints and the same `trials.csv`
  as the web dashboard, so a trial recorded on either shows on both.
- **Stats**: Trial accuracy is now the real figure from `trials.csv`, with a
  bar per response path (4 postures, 3 gestures). It used to be hard-coded to
  "Not yet measured".
- **Live**: a note when more than one person is in frame (the system is scoped
  to one occupant).
- **Fan in gesture mode**: shows the logged value. The fused `live_system.py`
  logs the full appliance vector on gesture rows, so the old "unknown in ACTIVE"
  rule no longer applies.

## Structure
```
src/app/_layout.tsx            Sign-in gate, launch logo, tabs and Saved logs modal
src/app/(tabs)/_layout.tsx     Four native tabs and the shared CaptureBanner
src/app/(tabs)/index.tsx       Home: Start/Stop, decision, controls, pipeline and history
src/app/(tabs)/stats.tsx       Stats: the RO3 report
src/app/(tabs)/trials.tsx      Trials and Capture switcher
src/app/(tabs)/settings.tsx    Connections, diagnostics, address, Saved logs and sign-out
src/components/ApplianceControls.tsx  Appliance switches and Back to automatic
src/components/RoomStatus.tsx  Top line of the room card, with the start/stop morph
src/components/CameraFeed.tsx  Live camera picture inside the room card
src/lib/useLive.ts             Is the system running, and the Start/Stop press (one copy for Home)
src/components/DeviceCard.tsx  One appliance tile: icon, switch, name, status
src/components/Pipeline.tsx    Decision pipeline
src/components/Capture.tsx     Frame capture and label review
src/components/FrameViewer.tsx  Captured frames, large, with Remove behind a question
src/components/PieChart.tsx    Ring chart on Stats
src/lib/useSeen.ts             Has this chart been scrolled to?
src/components/ProgressTile.tsx  Ring tile to record a trial or capture a frame
src/components/CaptureBanner.tsx  Trial countdown / result, shown on every tab
src/lib/state.ts               The server's JSON shapes + labels
src/lib/useSystem.ts           The one poller + Mac auto-discovery
src/lib/trials.ts              Trial countdown store (survives tab switches)
```

## Talking to the Mac
`src/lib/useSystem.ts` finds the server by itself on port 8000. It tries, in
order: an address typed in Settings, the Mac's network IP learned from
`/health`, the Bonjour name learned from `/health`, then `Amirv-Mac.local`.
After 3 failed polls it searches again. Plain HTTP on the local network is
allowed by the app (`NSAllowsLocalNetworking`); nothing leaves the LAN.

On the Mac: `source venv/bin/activate && python state_server.py`.
Settings in the app has a "Wireless check" that says whether the USB cable is
carrying the link. On a network that isolates clients the cable is required;
for the viva use one network we control.

## Safety rules built into Trials
- Recording is blocked while the system is offline and on replay data. A trial
  is only evidence when it scores the live system.
- "Undo last" asks for confirmation: it deletes a row of the RO3 dataset.
- A countdown is dropped if the app goes to the background (iOS freezes timers,
  so it would fire late and score the wrong moment).
- The phone buzzes at the capture instant, since it is set down while you pose.

## Build and run
```bash
npm run ios:sim     # Release build on the Test iPhone 17 simulator, no Metro
npm run ios:phone   # Release build, installs on the iPhone 17
xcrun devicectl device process launch --device 00008150-00021CC836F3C01C com.amiryzat.awaero
npx tsc --noEmit && npx expo lint    # before calling anything done
```
Both scripts build Release on purpose: the JS is compiled into the app, and
never mixing Debug and Release avoids the prebuilt-pods flavor trap that hit
app-monitor. `npm install` needs `--legacy-peer-deps`.

Navigate the simulator without tapping: `xcrun simctl openurl <udid> awaero:///trials`
(also `stats` and `settings`).

## How it was verified (2026-11-16)
- Simulator: all five tabs rendered against a 5-appliance log, camera frame shown.
- One full trial driven end to end (arm, countdown, switch to Live, capture,
  count 11 to 12, undo) against an isolated copy of the server, so the real
  `trials.csv` was never written.
- Not yet done on real hardware: a trial recorded from the phone while
  `live_system.py` is running.

## Not built
- (Built 2026-12-07) Controls switches each output through `POST /override`; `GET /override`
  says which are set by hand. Not yet retested on hardware after the desk lamp fixes.
- No session runner or CSV export for trials (PRD 7.4 extras).

## 2026-12-08
Stats: "Latency by session" line chart on All; offline 12-frame figure removed; timeline strips fixed
on All. Installed on the iPhone 17.
