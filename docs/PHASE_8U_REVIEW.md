# Phase 8U review (Firelit cloth), 2026-12-23

The `phase-review` for Phase 8U, run as a design thread: findings, numbers and proposals only, no fixes in this PR (VR-74). Data, scripts and pictures: `/mnt/project-files/vulcan/8u-review/`. Morgan's page: https://claude.ai/artifact/L48dDGGkt5XUHFATuBNgrd. Round: `questions-8u-review-1` on the form inbox. Decision row: V-419.

## 1. State

All eight slices are merged and live (main `d04f5a6`; V-400 to V-416). The game under the look did not move: the 30-day world digests of `tools/speed.mjs` match between `6893b56` (after Slice 3) and `d04f5a6` on anvil/1, smoke/2, tallow/1 and ledger/1, and the phase's engine and content diffs are type widening, a re-export, comments and place wording. So time use and sameness were not run; the 8P review measures them.

## 2. Done-whens

Met or recorded in each slice's row, with these gaps:

- Slice 4's 60 people as one line a home: seen working at 41 people, not at 60.
- Slice 5's dark path, stranger, taken and dead pages, and Slice 6's item and grave taps: covered by the browser specs, not opened by hand here.
- Slices 7 and 8's frame time at 18 people: no save of that size; measured at 5, 11 and 41 instead (section 3).
- Not run before the round: the blind `playtest` (done after it on the phone view, see section 7), and any try on a real phone.

Played at 390 px on the production build, on fresh valleys and saves of 11 and 41 people: every menu page and a person's six tabs. No page error, no tap under 44 px, no sideways overflow. 390 by 664 and 1280 by 800 hold too.

## 3. Measured

Headless Chromium, 390 by 844 at 2x, frame cap off, noon, average ms a frame over three rounds. Before is `0dbaa56`; after Slice 3 is `6893b56` (the older build cannot load the saves).

| Valley | Before | After Slice 3 | Now | Change (limit 10% slower) |
| --- | --- | --- | --- | --- |
| 5 people | 15.2 | 15.0 | 17.9 | +18%, over |
| 5 people, snow | 14.6 | 14.6 | 17.8 | +22%, over |
| 11 people | - | 20.5 | 21.4 | +4% |
| 41 people | - | 31.4 | 28.3 | -10% |

- First load: JS 638.4 to 673.7 KB, CSS 8.05 to 12.96 KB (gzipped); the old people sheet (777 KB) is no longer loaded.
- Night with no fire lit, mean brightness of the map (0 to 255), Slice 3 against now: snow 83 to 29, clear 66 to 20.

## 4. Findings, for the fix thread

Seen in the browser unless marked (code).

1. The "All" thread sends nothing when the kinds differ and it already shows the picked level: `src/ui/thread.ts` skips a pick equal to the shown bead, and the shown one is the best of them (`commonLevel` in `src/ui/workheads.ts`). By work and a person's Work tab. The old stepper did it.
2. A phone held sideways (844 by 390) gives a page 89 px, its title only (`cloth-main.css`).
3. The season recap covers an open decision card when Decisions are on Slow or Note (`cloth-time.css` z-index; `panel.ts` leaves the recap out of folding). (code) Carry on may then answer it "Say nothing".
4. Stray dashed boxes on the Ties tab: the cord kind `home` (`tiestab.ts`) picks up `.home` from `cloth-homes.css`.
5. The right 12 px or so of a figure in the band opens the next person: 104 px canvases in 78 px slots (`cloth-band.css`).
6. The gift mark covers the end of a need word in the band.
7. (code) Bleeding and healing crosses on the Health figure differ by colour alone (`cloth-person.css`), against UI_STYLE.
8. Tidy-ups (code, but for the first): "−0" for "Sick or hurt" on the valley's page; figure canvases never cleared (`folkfigure.ts`); band text rewritten every snapshot and the Miserable limit written in the page (`band.ts`), which the worker should send; unused `versionTag` (`version.ts`); stale lines in UI_STYLE, FIRELIT_CLOTH "Between Slices 3 and 4", MAP_PEOPLE and the worker's MODULE.md.

Kept as they are: Low mood shows in the band by its thread alone, as before; home names missing on a small village's cloths match the approved drawing.

## 5. Overruns

From thread-times: `npm run check` 47 to 123 s against 40 s, `check:all` 303 to 382 s against 300 s, CI core 6.5 to 8.2 min against 5 in Slices 6 and 7, all put down to container load. No one has timed them on a quiet container, so the cause is not proven (VR-47).

## 6. Proposals (the round)

1. Nights away from a fire: lift them part of the way.
2. Brown and orange dresses on bare earth: a thin light outline, only when zoomed out.
3. `art/final/sprites-people` (1,425 files, 5.7 MB, not loaded): delete; git history keeps it.
4. How it runs on Morgan's phone: asked.
5. Next: one fix thread, then 8P Slice 5.

Defaults, vetoable: fix findings 1 to 8; small valleys back within 10%; time the checks on a quiet container, then trim; close `questions-8u-s8-1` on its recommendations; no full audit now (VER-09 offer).

## 7. Answers (V-419)

Morgan, 2026-12-23: "Go with all as recommended". Every recommendation, no default vetoed, nothing added; for question 4 that means a real phone is still untried. One fresh thread builds:

- section 4's findings 1 to 8, each bug with a regression test that fails first;
- nights lifted part of the way: show Morgan a before and after picture in the PR;
- the zoomed-out outline, checked for frame time;
- a frame within 10% of the old look at 5 people, clear and in snow (15.2 and 14.6 ms before; scripts in the data folder);
- `art/final/sprites-people` deleted, with its lines in the art and provenance docs;
- `npm run check` and `check:all` timed on a quiet container, then trimmed without removing a test.

All done 2026-12-24 (V-422, V-423).

Then 8P Slice 5.

The blind phone tester finished all four goals in 36 steps. Its report, `docs/playtest/2026-12-23-2358-phone/report.md`, adds two bugs to this list (its F3 and F4, each with a repro file); its F9 is finding 4 above. Its other four action items (F2, F6, F7, F11) join the list too: Morgan's "Go", 2026-12-24, on round `review-playtest-8u-1`.
