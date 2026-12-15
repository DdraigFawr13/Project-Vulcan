# Phase 6 review (6U and 6F), 2026-12-14

The `phase-review` for the last two Phase 6 tracks, 6U (every valley its own) and 6F (water and weather), run as a design thread: findings, numbers and proposals only, no fixes in this PR (VR-74). Earlier Phase 6 tracks had their own reviews (6A, 6B, 6C, 6D, 6W). Data: `/mnt/project-files/vulcan/p6-review/`. Morgan's page: https://claude.ai/artifact/2TekdJhHKZWj2npLVLSvx5. Round: `questions-p6-review-1` on the form inbox. Decision row: after the round is answered.

## 1. Not finished: 6E Slices 6 to 8

`docs/phases/PHASE_6E.md` Status has four open lines, and no PR or branch exists for them (search: `git log origin/main` for "6E", open PRs): Slice 6 town paths and the world (grave-robber; miser, lawless and pilgrim towns), Slice 7 the dead law and marks on the land, Slice 8 dark paths on screen part 2, and 6E's balance and review. The plan's 6E row says "later slices wait on 6D"; 6D finished on 2026-11-29 and nothing restarted them, so Phase 6 is not done. Phase 7 leans on Slice 7 (the dead law decides what a necromancer can raise, `docs/DARK_PATHS.md`).

## 2. Measured

Main `840e48a`, `npm run same -- 3` on anvil/1, smoke/2, tallow/1, ledger/1 (snapshot worktree; table in the data folder as `same-3y.md`), beside the 6U Slice 1 baseline (`9acc7a4`, 2 years, crow/1 in place of ledger/1) and the 6U Slice 9 run (`9abb94b`, crow/1).

| Check | Before 6U (`9acc7a4`, 2 yrs) | 6U S9 (`9abb94b`) | Now (`840e48a`, 3 yrs; Smoke 2) | Target |
| --- | --- | --- | --- | --- |
| Most alike pair, story order | 0.90 (all kinds) | 0.81 Smoke~Tallow | 0.88 Smoke~Ledger | 0.6 or less |
| Lean kinds across the four | 0 | 8 | 8 | 3 or more |
| Ambitions failed in life | 0% | 15% | 5% (Tallow 0 of 28 ended) | 23 to 43% |
| Nothing to do in work hours, worst valley | 47% | 10% | 4% | under 15% |
| Turning points a year, fewest | - | 1 | 1.3 | 1 or more |
| Factions a year, Tallow | 3.5 | 5.7 | 6.3 | - |

Year times in this run (four processes on 4 cores): Anvil 105 to 191 s a year (5 living); Ledger 135 to 548 s (11); Tallow 142 to 1,027 s (22); Smoke 150 s, 729 s, then its third year (16 living) was stopped unfinished after 29 minutes. Smoke's great work, a standing stone, took 64 days (129 in the S9 run).

## 3. Playtest at 390 px (production build, no `?debug`)

smoke/2 settled and jumped two years by the jump tray with every stop set to Note: the River sheet, Build, Laws, Asks, Ledger and a person sheet opened with no page error. A year's jump took 98 to 182 s for year 1 and 673 s for year 2 (16 living), measured with four sim processes sharing the 4 cores, so slower than a phone alone but in the same order. Seen on the way: the five founders' portraits are one face; the Laws sheet reads Standing 33 (Low) from three unanswered factions in year 1, two of them with names other valleys also use (each trouble has two names in `colony.json`).

## 4. Misses carried from the balance slices

- Story order: most alike pair 0.81 (Smoke and Tallow, `docs/VALLEY_BALANCE.md`); target 0.6 or less.
- Ambitions failed in life 15% (target 23 to 43%); the wanderer calling comes in every valley (its bar is absolute hill hours).
- Floods reach homes or fields only on Smoke; no drought withered a row in 16 colony-years (`docs/WATER_BALANCE.md`). Rivers that move: only Smoke of six start maps has ground for a turned river. Bad air rare, no cave-in or knocker seen in the balance runs.
- Speed: a big valley's colony year takes 10 to 35 min in the container once 20 to 40 live; Smoke's third year here ran over 25 min.

## 5. Whole-diff review (18,844 lines added under `src`, 407 files)

`design-reviewer` and `shepherd:reviewer` (no lens agents could start; read by hand). Checked against the code before listing; rejected: "gales and thunder cannot fire" (the S9 weather runs counted gales and lightning as commonest in four valleys).

- `weather/events.ts` drought starts only when the dry run equals `drought.days` inside its months, so a dry spell begun before Seedmonth never becomes one; part of why no row withered.
- Cause gaps (V-006): `colony.mootAway` has no causes (`colony/moot.ts` `sayAway`); a trouble joining a standing faction adds members with no line (`colony/trouble.ts`); `people.sweptAway` can cite line 0 (`people/wade.ts`); tiles a moved river leaves dry get no tile cause (`weather/corridor.ts` `forgetCorridor`).
- Two chance routes to the same near-miss dark path: `dark.luck` daily and the turning point's nudge (`dark/open.ts`).
- Turning-point kinds branch on ids in the engine (`turning/causes.ts`, `marks.ts`); the brawl event list is kept three times (`dark/blood.ts`, `dark/hear.ts`, `turning`). GAME-04, SRC-01.
- Lightning always takes the highest lone tree (`weather/sky.ts` `tallest`).
- The map's flood line is resent only when the line moves, not when more land is known (`worker/riverview.ts`).
- Tidy: exports only tests read (`ditch/want.ts` `fieldWords`, `build/storms.ts` `stormDamage` and others); `weather/MODULE.md` misses six exports.

## 6. Overruns (thread-times, 6U and 6F lines)

`npm run check` ran 42 to 65 s against its 40 s budget in most 6U and 6F threads (40.8 s on main after #318 with nothing alongside). Two CI browser failures were real slowdowns (#308, #310). Reading caps were hit five times (PHASE_6E 85.9 of 86 KB, PHASE_6F and 6U at 9,000 bytes).

## 7. Answers (V-318)

Morgan answered the round on 2026-12-14: magic is designed now, with 6E's last slices finished beside it (not the recommendation); every other recommendation taken, all five magic dark paths ticked, no default vetoed. Order of work: the fix bundle, then the speed pass; the Phase 7 design thread and the 6E Slice 6 mock-up start beside them; then the divergence pass.

## 8. Fix bundle built (V-319)

The defaults of section 7 in one PR, measured 2026-12-14:

- Droughts: start from any dry run of 21 days or more inside their months. Weather alone, 10 years on anvil/1, ledger/1, tallow/1 and smoke/2: the same 16 droughts as before (no dry run crossed into Seedmonth); unwatered rows could wither on 14 days at Ledger and 17 at Smoke, none at Anvil or Tallow. Whether farmers lose rows is for the divergence pass.
- Causes, lightning among the five highest lone trees, the flood line on newly known land, faction names from a member or the valley, turning kinds in content: as V-319; each has a test that fails on the old code.
- Wanderer: unchanged. The bar was never absolute: 50 hours and twice the next walker (`callings.json`, V-293), so only the valley's top walker can hold it.
- Quick check: 45 to 60 s before; 35.6, 35.9 and 38.2 s after, with the fifteen slowest quick-tier files moved to the full tier (`vitest.config.ts`).


## 9. Speed pass (V-318 q2)

Part 1, same stories (V-322), measured 2026-12-14 in a thread container with `npm run speed` (main 0e7644b's engine against the branch, one run at a time):

| Run | Living | main ms a day | branch ms a day | digest |
| --- | --- | --- | --- | --- |
| smoke/2 days 1-60 | 5 | 205-206 | 194-205 | same |
| smoke/2 year 3, 20 days | 14 | 1,315 | 911 | same |
| smoke/2 year 4, 10 days | 18 | 2,436 | 1,532 | same |

Smoke's third whole year took 943 s (15.7 min) on main. The profile has no single hot spot: people looking for work take 47% of a late day, and each look runs every job kind's test, most of them reading every item or colony-wide wants; 78% of looks find nothing and are tried again 30 minutes later. Looking again after 60 minutes instead was 24% faster on its own in one trial (not kept: it changes stories). The Story Generator world built on a loaded world's first stranger month costs about 2 s once.

Part 2, a small recorded change (V-323, Morgan's card): grown-ups who find no work look again after 60 minutes instead of 30; children still after 30. Measured with `npm run speed` from the same saved worlds (part 1's engine against part 2's):

| Run | Living | part 1 ms a day | part 2 ms a day |
| --- | --- | --- | --- |
| smoke/2 year 3, 20 days | 14 | 967 | 854 |
| smoke/2 year 4, 10 days | 18 | 1,558 | 1,362 |

Grown-ups' share of their own work hours (`npm run timeuse`, 2 years each; Smoke's part 2 run stopped after year 1):

| Valley-year | idle before | idle after | work before | work after |
| --- | --- | --- | --- | --- |
| anvil/1 y1 | 9.0% | 2.8% | 58.8% | 56.4% |
| anvil/1 y2 | 0.0% | 5.2% | 89.3% | 81.2% |
| smoke/2 y1 | 5.6% | 3.5% | 35.1% | 37.0% |
| tallow/1 y1 | 2.0% | 2.3% | 33.9% | 31.6% |
| tallow/1 y2 | 1.4% | 0.5% | 63.8% | 76.0% |
| crow/1 y1 | 1.7% | 1.2% | 51.9% | 62.7% |
| crow/1 y2 | 5.4% | 4.4% | 56.3% | 53.7% |

Mean idle 3.6% before, 2.8% after; the runs diverge from day 1, so each row is a different story. Together the two parts take a late Smoke day from 2.44 s to 1.36 s here: about 7.6 minutes for a year at 18 people (an estimate: 336 days at the 10-day rate), against Morgan's aim of about 2 minutes. Reusing colony wants for an hour was not built (under 5% of a late day after part 1); what is left is spread over many systems that each read whole tables.


## 10. Divergence pass (V-318 q3, q4; V-326)

Built in one PR: hard years and the lord's demands give up an ambition with no step closer in 84 days (`self.json` `blows`); a rival holding a grudge loses a skill ambition to the one who gets there first (`rivals`); a trouble tied to a lean the valley holds is heard at a lighter bar (2 people, 10%, 7 days; `troubles.land`; new troubles "the dark below" for ore, salt and stone and "the uncanny" for a holy spring; fear for game and timber, the cold for wool); the wanderer's hours count only 30 m or more above the green; in a long drought the streams shrink to pools and stop watering the rows beside them (`farFromWater`), as they already stopped serving as drinking water.

Measured with `npm run same -- 2` on anvil/1, smoke/2, tallow/1 and ledger/1 (snapshot worktrees, data `/mnt/project-files/vulcan/p6-div/`):

| Check | Main `32d1acd` | Final | Target |
| --- | --- | --- | --- |
| Story order, most alike pair | 0.93 Smoke~Ledger | 0.95 Smoke~Ledger | 0.6 or less |
| Ambitions failed in life | 0% (0 of 34) | 31% (11 of 36) | 23 to 43% |
| By valley: Anvil, Smoke, Tallow, Ledger | 0, 0, 0, 0% | 17, 29, 29, 40% | |
| Wanderer | Smoke, Tallow | Smoke, Tallow | not every valley |
| Nothing to do, worst valley | 4% | 5% | under 15% |
| Withered rows | none (3 droughts) | none | |

- Not kept: offering the open leans for a great work from the first fed winter put all four valleys' choice on day 342, the same day, so it was taken out; the works already answer each valley's lean (forge, well-house, standing stone or bridge).
- Story order did not move. Of the 37 story kinds Smoke and Ledger both see, 16 first fall within 3 days of each other: the first turning point (day 84), the hall, town stage and feast, the mill (93 to 98), the shrine's ask, the hall feast and the lord's naming (142), the tavern (149), the first stranger (176), the lord's plea, tithe and ask (506), and the first ambition given up at the first winter's end (336). These follow the calendar, not the land; a follow-up has to move them.
- No drought in the two years ran 7 days past its start inside Harvestmonth, so no row withered either way; the rule stands for a long one.

## 11. Story order follow-up (V-326 card; V-331)

The divergence pass left 16 of the 37 story kinds Smoke and Ledger share on the same calendar days. Two of those clocks now follow the valley instead:

- **Turning points** are looked at every day at the hour, not on a season's first day, once 12 lines a recap would tell have come since the last (colony.json `turning.heap`); the three-season gap and two a year stand. A valley where people are hurt, wed, quarrel or fall sick turns sooner: first turning point on days 85, 94, 56 and 91 (Anvil, Smoke, Tallow, Ledger; all 84 before). The hard year's give-ups follow it.
- **The first stranger** comes by the month's odds (food to spare, beds, the valley's name), like every later one, once the hall stands (strangers.json `draw.first.hall`), not on 9 Leaffall: days 392, 112, 168 and 168 (all 176 before).

Measured with `npm run same -- 2` on anvil/1, smoke/2, tallow/1 and ledger/1 (snapshot worktrees; data `/mnt/project-files/vulcan/p6-order/`):

| Check | Main `0ab6f55` | This PR | Target |
| --- | --- | --- | --- |
| Story order, most alike pair | 0.93 Smoke~Ledger | 0.85 Smoke~Ledger | 0.6 or less |
| Other pairs | 0.55 to 0.78 | 0.67 to 0.78 | |
| Ambitions failed in life | 29% | 24% | 23 to 43% |
| Nothing to do, worst valley | 5% | 8% | under 15% |
| Turning points a year, fewest | 1.5 | 1.5 | 1 or more |
| Living after 2 years (A, S, T, L) | 4, 9, 16, 8 | 6, 14, 22, 6 | |

- Still a miss. What is left is not the calendar: the hall, mill, harvest home, the lord's first word, the tavern and the schoolroom come in that order in every valley because each needs the one before, and the seasons (the cold trouble, the hard winter) are the same seasons everywhere. A what-if on the run's own numbers: moving Ledger's whole harvest-home cluster 10 to 40 days changed the match by under 0.01, as nothing falls between; leaving the build chain out of the measure gives 0.75.
- Not built (card, recommended option taken): the lord learning of a valley only when word reaches him (estimated 0.81 by the same what-if; it would change the 6C lord rule).
- More people: an earlier or luckier first stranger who stays brings more after them (Tallow 16 to 22, Smoke 9 to 14 after two years); Ledger, whose first was later, has 6. Bigger towns run slower (section 9).
- `npm run timeuse -- smoke/2 1`, grown-ups' samples over the year: work 41% to 34%, pastime 44% to 48%, idle 5.8% to 8.0%, herding 2,822 to 611 samples. Smoke's first stranger now came on day 112 and was turned away; the one who stayed on day 176 before led a nanny goat in, so year one had 5 living instead of 6 and no goat to herd.
