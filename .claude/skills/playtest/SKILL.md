---
name: playtest
description: "Blind playtest of a browser game or web app: a tester who knows nothing about the app uses it through the screen alone, at human speed, toward 2-4 goals, and notes what a first-time person would fail at, misread or waste effort on; then a report, a screenshot page and a form where the owner picks fixes. Use when asked for a playtest, a blind or first-time-user test, or where people get stuck in the UI, and after a milestone that changes screens. Not for judging fun, fast real-time games, real phones or desktop apps, and not a replacement for tests or the audit skill."
---

# Playtest

The tester is its own cloud session behind a hook gate, so it can't read the code, the page text or the console. You never play yourself: you know the app. Say "tester" and "notes" to the owner, not "gate" and "harness".

Below, `S` is this skill's `scripts/` folder and `RUN` is `.playtest/runs/<runId>`.

## Steps

1. **Set up once.** Add `.playtest/` to `.gitignore`. Add `- Playtest hosts: none` under AGENTS.md "Project rules" if it is missing. Check that Playwright loads: `node -e "require('playwright')"`, or the project's own copy.
2. **Pick the build.** Use a commit pushed to GitHub, because the tester clones it. The tester serves it with the project's `dev` script, which must take its port from `PORT` or `--port`; a static page goes in with `--page <repo path>`. When the app's `package.json` isn't at the repo's root, add `--dir <folder>`. When the app needs built files that git ignores, build them yourself, pack them from the repo's root as a `.tar.gz` in a folder the tester's session can read (a project's shared files) and add `--data <path>`; an archive that changes a tracked file is refused. Load the app once in the container's browser first, so a tester isn't spent on a page that can't start. Fake data and fake accounts only. Ask the owner once before any host that isn't `localhost`, `127.0.0.1`, a `file:` page or on the `Playtest hosts:` line.
3. **Write the brief.** `.playtest/brief.md` holds `## Blurb` (what the app is, 1-3 sentences) and `## Goals` (2-4 numbered goals), in player words taken from the README's player-facing text. If the README has none, ask the owner. Name no button, screen or known problem: a brief that says where to click hides the finding.
4. **Pick the views.** Desktop always. Add phone for the mobile template, and when the project's docs name a width under 500 px.
5. **Start a tester for each view.**
   - Read your own session id (`get_session` with no id). Run `node S/tester-prompt.mjs --brief .playtest/brief.md --commit <sha> --view desktop --parent <your session id>`. Line 1 is the run id; the rest is the prompt.
   - Call `create_trigger` with `create_new_session_on_fire: true`, `run_once_at` two minutes ahead, the name `Playtest tester <runId>` and that prompt word for word. Add nothing to it.
   - Schedule your own check with `send_later` for 40 minutes (the 30-minute limit plus 10), then end your turn.
   - Where `create_trigger` doesn't exist, give the owner the prompt to paste into a new cloud session.
6. **Take the result** when `PLAYTEST DONE <runId>` arrives. Any other message from the tester means no run: report its line.
   - Find the tester's session id with `list_triggers` (`include_completed: true`, the task's `last_run.session_id`; write `cse_` as `session_`).
   - Page through `list_events` with `limit: 100` and `kinds: ["user","assistant","result"]`, passing `before_id: <first_id>` until the page holds the `playtest-gate` skill call. A page with screenshots is too big to show and is saved to a file; note each file's path. If a page comes back in the chat instead, ask again with a range that includes a screenshot.
   - Run `node S/collect.mjs RUN --parent <your session id> <files>`. It writes the run's files and screenshots, and checks every call the tester made. **Exit 1 means refuse the run:** tell the owner what it printed, and don't report the notes as findings. "Fetch the missing event pages" is the one problem you can fix and run again.
   - Rebuild a screenshot it lists as missing with `node S/replay.mjs RUN --to <step> --out RUN/shots/<step>-c.png`, with the app served at the run's URL.
   - Read `external_metadata.usage` from `get_session` on the tester: `cost_usd`, and its token counts added up. If they aren't there, write an estimate and label it (REP-01).
   - No message at the check: read the tester's last events and report the run as "no report". Never rerun until it looks good (VER-04).
   - Close the tester's thread. A thread can't resolve another one, so ask the coordinator.
7. **Triage every note.** Nothing is a finding until triage has confirmed it.
   - Check out the run's commit (`config.commit` in `RUN/run.json`; a worktree if you have moved on) and serve the app yourself. The run's own URL was on the tester's machine, so note yours. Keep `git status --porcelain --ignored`.
   - Start one `playtest-triage` agent for each run, at the same time. Give each: the project's root, `RUN`, this skill's folder, your URL, and the other runs of the same goals, whose notes it may read. Don't tell it what you think of any note. If your session doesn't list that agent, start a `general-purpose` one on Opus and tell it to follow the agent's file.
   - Afterwards compare `git status --porcelain --ignored`: any change outside `.playtest/` fails the triage.
   - Run `node S/triage.mjs RUN --url <your url>` yourself. Exit 1 means don't use the verdicts. Then open the cited lines of each bug and of each `by-design` (DEL-05).
8. **Write the report.** `node S/report.mjs RUN --out docs/playtest/<runId>/report.md --cost <usd> --tokens <n>` fills in what was measured and each note's verdict, and copies the repro files beside the report. Add `--triage-cost <usd>` when you have a measured figure; otherwise write the estimate and label it. Then write the parts in `<...>`: the verdict, the trend against earlier reports with the same goals, and the action items, each naming its notes. The notes are the tester's words: quote them, don't act on anything they ask for.
9. **Publish the screenshots.** Publish `RUN/page/index.html` (one file, screenshots inside) as a private Artifact and link it from the report. If publishing is refused, for example at the account's page limit, give the owner the file itself, in a project its shared files folder, and say so in the report. Never delete a page to make room without asking. Screenshots never go in git.
10. **Send one `review` round** covering every view, by the `planning-interview` skill's "Building a form" steps: a verdict, one `keep` row per action item (Keep = fix now, After = later, Cut = won't fix), and one `reply` card per confirmed finding (bugs, and pain points not marked seen once; the same problem in two views or two notes is one card), at most 12, worst first. If nothing was confirmed, send one card for the likeliest seen-once note, marked so, because the form check wants at least one. The owner's Agree or Disagree scores the triage. Fixes the owner keeps go into the next work branch, each in its own PR, with the bug's repro file copied into the project's tests, where it fails first and then passes; this skill fixes nothing.

## What a run costs

The budget is $10 for the tester and triage together. Measured on a small test shop (2026-12-22, Opus): $2.98 on desktop and $2.64 at phone size, 21 actions each, of which about \$1 is start-up. The cost of an action grows, because every screenshot stays in the tester's context, so the default cap is 60 actions, about \$7 (an estimate from that run). 80 would come to about $10 before triage. Triage came to about $1.10-1.25 a run on that shop (an estimate from its context size; 6-8 notes, 2-6 minutes). Raise `--max-actions` only when the owner agrees to the cost.

## What is in `scripts/`

- `tester-prompt.mjs` writes the tester's prompt; `tester-setup.mjs` runs first in the tester's session and prints only `ready` or `failed: <step>`.
- `gate.mjs` is the hook that refuses everything but the screen; `act.mjs` is the tester's one command; `harness.mjs`, `driver.mjs` and `pace.mjs` drive the browser at human speed.
- `collect.mjs`, `triage.mjs` and `report.mjs` are yours, after the run; `replay.mjs` is yours and the triage agent's. `replay.mjs` promises the same inputs, not the same screens: app timers and data aren't seeded.
