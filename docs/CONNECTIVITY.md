# Connecting the phone app and the dashboard to the Mac

Written 2026-12-03. The system itself needs no network: camera, models, Arduino and the
state server all run on the Mac. Only the link from a phone or browser to the server does.

## Local sign-in

The web dashboard and iPhone app show the Awaero mark, the Mac connection status,
and a **Server password** field. The dashboard uses the server at the browser's
current address. On iPhone, **Change Mac address** lets you enter the address manually.

The Mac generates a random password on first server startup. Run `open ~/.awaero/password.txt`
on the Mac. Sign in once on each browser and in the updated iPhone app. The existing control
PIN still applies. Old app builds need updating before they can read live data.

- The phone discovers the Mac before sign-in. Only discovery and dashboard/presentation assets
  are public. The password goes to the selected host only when you press Sign in.
- The browser uses an HttpOnly cookie tied to the hostname. Stick to the same hostname to stay
  signed in. The phone stores its session in SecureStore and can change paths automatically.
  Sessions last 90 days and survive restarts. Sign out in Settings on the phone or in the
  dashboard. Signing out offline forgets the phone session locally.
- To change the password, replace the file contents with a unique password of 12 or more
  characters and restart the server. Keep the folder private. Local test scripts read
  `~/.awaero/automation.key`. Neither file belongs in the repository.
- Use only trusted private Wi-Fi or USB. HTTP traffic is unencrypted. Discovery identifies
  the Mac by a public ID and cannot prove its identity against impersonation.
- Sign in at `http://localhost:8000/` before using the local presentation on that hostname.
  The public presentation uses the saved results.

## What can and cannot be guaranteed

No software can make a phone reach a Mac when the network blocks devices from seeing each
other (borrowed, campus and many public WiFi networks do this), or when they share no network.
So the design has two parts:

1. A way to connect that needs no shared network: the USB cable, or a network we control.
2. Data that survives the connection: every time the phone connects once, it saves the logs
   and the statistics, so they can still be read and shared afterwards.

## Ways to connect, best first

| Way | Needs a shared network | Status |
|---|---|---|
| The dashboard in a browser on the Mac itself, `http://localhost:8000` | No | Always works while the server runs. Use this on viva day |
| USB cable, iPhone to Mac | No | Tested 2026-12-03 by `scripts/test_usb.sh`: PASS twice, with the Mac reachable only over the cable |
| Your own router or pocket router, both devices joined to it, no internet needed | Yes, one we control | The app finds the Mac by itself. Not tested with a real pocket router |
| Normal WiFi both devices share | Yes | Tested 2026-12-03: phone found the Mac and synced logs |
| Phone Personal Hotspot with the Mac joined to it | Yes | Failed on 2026-12-02 (see below). Use the Connection check to see why |
| Public or campus WiFi that isolates devices | Yes | Does not work. This is a network rule, not a bug |

Not set up: remote access from outside the room. See Future work at the end of this file.

## What the apps do by themselves

- **Two or more connections at once (2026-12-03).** The phone app probes every address all the
  time: the USB cable, the WiFi address and the Mac's name. It uses the best live one (the typed
  address, then the cable, then WiFi, then names) and asks the runner-up at the same moment. If
  the best path has not answered within 0.35 s, the runner-up's answer is used, so pulling the
  cable does not wait for a timeout. A path stays "live" for 3 s after its last answer, so one
  dropped packet never blanks the screen. If nothing answers, it keeps searching and sweeps the
  phone's own network every 10 s. Settings, Connections shows every path live.
- **The screen stays on.** A locked iPhone stops answering on WiFi and pauses the app, which
  looked exactly like a dead network (13 minutes of silence on 2026-12-03). The app keeps the
  screen awake while it is open. Keep it open and unlocked during the demo.

- **Finding the Mac.** The app tries, in order: the address you typed, the Mac's addresses
  learned from `/health` (every WiFi, cable and hotspot address, not only one), the Bonjour
  name `Amirv-Mac.local`, and finally a scan of the phone's own /24 network for `/health`.
  The scan took 1.4 s against the real server.
- **Saving data.** While connected, the phone saves every CSV log (live log, trials,
  archived runs) once a minute, and keeps the last copy of the statistics. Files over 400 KB
  (the 1 MB VLM descriptions) are saved on request.
- **Reading it later.** Offline, Stats shows the saved copy with the time it was saved, and
  Settings, Saved logs lists and opens every saved file and can share it. A live decision is
  never replayed from the saved copy.
- **Why it can't connect.** Settings, Connection check lists the phone's network and address,
  what each saved address answered, and a plain hint.

## Measured on the real phone, 2026-12-03

`python3 scripts/live_failover_test.py` stays in the shell, detects the cable plugged in and
pulled out by itself, and reports timings from the server's millisecond request log.

- Seven plug-ins measured in total. Six had data over the cable within 2.3 s (1.2 s to 2.3 s).
  One was slow: when the Mac chose a new USB address (169.254.216.229 became 169.254.102.48), the
  cable carried data only after about 29 s, and WiFi kept the screen live meanwhile. A simulated Mac
  with a changing address is found in 1.7 s, so the app logic is not the slow part. The cause is not
  proven. It did not repeat in the last 3 plug-ins, where the USB link was usable after 1.4 s and
  the app then needed 0.8 s to 0.9 s.
- Seven unplugs measured. The longest silence in the phone's data was 0.67 s to 0.76 s each time,
  and WiFi data arrived 0.23 s to 0.58 s after the cable went away (limits 1.5 s and 2 s).
- One earlier run failed on a second plug-in (no cable data for 15 s) and could not be explained;
  my own test script also had a bug that missed one plug, now fixed.
- The simulated tests (`cd awaero-app && npm run test:connection`) cover: failover with a cable that
  hangs instead of failing, no blinking under 20% packet loss and 15% hanging requests, recovery
  after a changed Mac address, and the offline cache.

## The server stays up

`scripts/server_autostart.sh install` makes macOS start `state_server.py` at login and
restart it within a second if it dies (tested by killing it). `status` shows it,
`uninstall` removes it. It logs to `/tmp/awaero-state-server.log`.

## Server endpoints added

- `GET /logs` lists the CSVs. `GET /logs/<name>` downloads one. Only `.csv` files in the project
  folder and `archive/` are reachable, matched by exact name. Tested against `../`, encoded
  slashes and absolute paths: all return 404.
- `GET /health` now also lists every address of the Mac (`ips`).
- `GET /clients` shows which devices last reached the server and which paths they asked for.
  Use it to confirm the phone really connected.

## Tests that need a person (run these before the viva)

1. **Offline copy.** Phone connected, open Stats. Then run
   `scripts/server_autostart.sh uninstall`. Reopen Stats on the phone: it must show a note
   "Showing the copy saved ..." and the numbers. Run `install` again afterwards.
2. **Saved logs.** With the server stopped, Settings, Open saved logs: files listed, one opens,
   Share offers the share sheet.
3. **Cable with WiFi off.** Automated: plug in the cable, unlock the phone, run
   `scripts/test_usb.sh`. It restarts the server so it listens only on the cable's address,
   launches the app, and passes only if the phone connects from the cable's address
   (169.254.x.x). It restores the normal server afterwards. Exit 0 pass, 1 fail, 2 no cable.
4. **Changed network.** Move the Mac and phone to another WiFi (or a pocket router). The app
   should reconnect without typing anything within a few seconds. If not, run Connection check
   and note what it says.
5. **Hotspot.** Phone hotspot on, Mac joined, run Connection check on the phone. Write down
   what it reports. This is the case that failed before.

## Future work: remote access

A real smart-home product has to work from anywhere, not only inside the room. This project
does not do that, on purpose:

- The thesis scope (Chapter 3) is a controlled tabletop prototype, one node in one room, not a
  production release.
- Privacy is part of the design. Signed-in devices can view camera frames over the local network.
- The server uses local authentication over HTTP. Never forward its port to the internet.

How remote access could work later:

- **Private VPN (Tailscale).** Install it on the Mac and the phone and sign in with one
  account. The phone then reaches the Mac from anywhere that has internet, and the traffic is
  encrypted. The app would work with one change: type the Mac's Tailscale address into the
  existing "Mac address" box in Settings. It needs an account and internet on both devices.
- **A cloud relay with a login.** This is the proper product route, but it is real work and it
  breaks the "all local" claim.

Suggested wording for the viva: it is local-first on purpose, for privacy and so it works
without internet. Remote access would go through an encrypted private connection with a login,
and that is the next step.
