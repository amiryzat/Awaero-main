# Awaero (FYP): rules for coding agents

Read first: `docs/CONTEXT.md` ("Handover 2026-12-09"), `docs/LINKS.md`, then `git log -8` and
`git status`. The phone app has its own `awaero-app/AGENTS.md`.

- For the original six-tab iPhone app with the login gate, see [the recovery checkpoint](CLAUDE.md#recovery-checkpoint).
- Amir is a final-year student. Be direct, one next step at a time, no em dashes.
- Before editing, create a separate branch from up-to-date `main` for each new feature
  (`feature/<name>`) or bug fix (`fix/<name>`). Continue related work on that branch.
  Keep unrelated local changes separate. Test the branch and get Amir's approval
  before merging into or pushing to `main`.
- Before any bug fix or feature improvement, read `Fable SKill.md` and follow its method.
- Verify by running and looking. Say what is NOT verified.
- Never invent or alter results. Do not edit `trials.csv`.
- Do not change `live_system.py`, the firmware or `state_server.py` unless Amir asks.
- This repo is PUBLIC. Never commit `live_pin.txt` or camera images of people.
  Exception, Amir's decision on 2026-12-16: the 40 `eval_frames/` pictures (only Amir is in them). Look at any
  new frame before committing it.
- Dashboard look: `web-dashboard/design/ventriloc.md` for type and shapes, phone app colours.
- Web: `web-dashboard/` is served from `dist/`, so `npm run build` after every change. Publishing
  the presentation makes it public: `python3 scripts/publish_presentation.py`.
- Checks: `venv/bin/python state_server.py --selftest`, `venv/bin/python live_system.py selftest`,
  `venv/bin/python manual_override.py`, `venv/bin/python stats_report.py --selftest`,
  `(cd web-dashboard && npx tsc --noEmit)`, `(cd awaero-app && npx tsc --noEmit && npx expo lint)`.
