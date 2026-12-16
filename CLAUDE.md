# Awaero

Follow [AGENTS.md](AGENTS.md) and, for phone work, [awaero-app/AGENTS.md](awaero-app/AGENTS.md).
The [current iPhone handover](awaero-app/PROGRESS.md#2026-12-15-iphone-navigation-and-sign-in) covers the four tabs, flicker fix, and sign-in.

## Recovery checkpoint

The Git tag `awaero-pre-four-tabs` points to commit `5b99371edd9fe8bf66ae98974d42acf3ab728da6`.
This is the last commit before the iPhone navigation redesign. It has six tabs, Settings behind the Home gear, the iPhone and web login gate, and the animated splash logo.

To open that version in a separate checkout and keep current work intact, run this from the repo root. The full commit ID also works in clones without the tag.

```sh
git worktree add -b recovery/pre-four-tabs ../awaero-recovery 5b99371edd9fe8bf66ae98974d42acf3ab728da6
```
