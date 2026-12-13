# Big works (6U Slice 7)

Detail for Slice 7 of `docs/phases/PHASE_6U.md` (spec form q8, V-267), moved out of `docs/EVERY_VALLEY.md` to keep that file's reading lists under cap.

- **Owns:** one big work at a time (form q8): kind, site, stage, fed, since, line. It appears as a Build sheet row (V-049) the player can raise or lower but not remove; colonists site it. Left unfed `abandon` days, it is abandoned and becomes a ruin.
- **Test:** the choice line names its lean or trouble; an abandoned work is a ruin with a line.

## Slice 7 mock-up (2026-12-03)

Form https://claude.ai/artifact/DVpFHMZH7dbPsRZz3e6TLq (collection `work7`, q1 to q6 and `else`; every recommendation, by Morgan's 2026-12-03 "finish off phase 6 as you recommend for all", V-288). Source and scripts: `/mnt/project-files/vulcan/6u-s7/` (`python3 -I data/sum.py <repo>/tmp/s7 > data/sum.json && python3 -I build.py`; sampler `data/measure.mjs`). Runs on main `dff25c6`, Anvil 1, Smoke 2, Tallow 1, Crow 1, 2 years each; leans and troubles from the Slice 6 runs.

- **Today (measured):** in year 2 grown-ups spent 29% (Anvil, 4 grown-ups) to 57% (Smoke, up to 16) of work hours on pastimes or nothing: 4,639 to 24,930 spare hours. Year 1 building: 386 to 427 parts, 1,001 to 1,145 logs and stone, 1,019 to 1,834 builder hours. Every home built by day 87 to 109; the first `fedWinter` standing line on day 336 in all four.
- **Kinds (q1):** eleven, one a lean and three from troubles: weir (fish), fulling mill (wool), great barn (timber), stone bridge where a crossing is busy else a standing stone (stone), great forge (ore), salting house (salt), hunting lodge (game), well-house (spring), great granary (hunger), wall round the homes (fear of the wild), barrow for the dead (grief). Cold has none: the Hearths law answers it.
- **When (q2):** after a winter nobody went hungry (the `fedWinter` line), at the first moot once a lean is known or a trouble has been felt by enough people (V-159's bar) 4 weeks in the last season; at the second fed winter at the latest. Voices: each grown-up speaks for the known lean they work, else the trouble they feel, else an open lean they work; most voices win, the elder breaks a tie; the line names who spoke for what.
- **Size (q3):** about what a valley built in its first year, some 400 parts of logs and stone, in three stages (footing, body, crown), each a line.
- **Abandon (q4):** `abandon` 168 days with nothing laid, a warning line at 84.
- **Finished (q5):** answers its cause a little (about a fifth; the build tunes it): fish come back faster, cloth takes less work, less carrying of logs and hay, a dry crossing (the stone is pride only), iron and salting cheaper, more meat a kill, pilgrims more often, food spoils slower, fear fades sooner inside the wall, grief fades sooner; plus a tale and standing.
- **After (q6):** the next work may be chosen a year after one ends; a ruined work can be chosen again, keeping what was laid.
- **Defaults:** the row starts at step 2 of 4; colonists site it near what it serves with a reason line, sent back once before anything is laid; logs and stone through the Stock levels, waiting like any plan when short; the moot's slack season may raise its row as it raises Roads, unless the player set it; finishing a tale and standing, abandoning a fall in standing and a bitter memory for those who spoke for it; named for the valley and its kind; a lean failing mid-work does not stop it; map and Build sheet look in Slice 8.
- **Estimate:** first works Anvil a weir (fish known day 532, about a year and a half), Tallow a barrow (Thornar's death, year 2), Smoke and Crow at the second fed winter from open leans; no ruins at step 2 (longest strain Smoke's 77 hungry days); 2 to 3 works a valley in ten years.
- **For the builder:** `fedWinter` is the colony's standing cause; slices 4 (salt, game, spring) and 6 (troubles) may not be built first, so build their kinds as content that only opens when their lean or trouble exists.

## Slice 7 as built (2026-12-13, V-299)

- **Content:** `works.json` (row, `felt` 28, `after` 336, `abandon` 168, `warn` 84, `answer` 20%, `size` 10 by 8, `retry` 28, three stages, 12 kinds); six floor parts in `buildings.json`, each stage in two materials, laid in whichever has more in reach (`plentiful`). A footprint is 240 parts, about 960 logs and stone (the form said about 400 parts; bigger parts on fewer tiles fit the ground known early).
- **Module `bigwork`:** chosen at the first held moot after a fed winter (the latest the second), one offer a lean, the first in works.json's order; sited by `build/bigsite.ts`; `sendBackWork` once before anything stands. A chosen work no ground takes for `abandon` days is let go (`bigwork.dropped`, no ruin, no standing lost).
- **Answers:** state keys read by band tools (`quick:<job>`), lean fish (`more:fish`), wild kills (`more:meat`), pilgrims (`more:pilgrim`, the extra pilgrim cites the well-house), keep (`less:spoil`); fear and grief memories cut by a fifth once; the stone bridge sets every wooden bridge older than the work in stone, and the mason waits while one is chosen or building.
- **Probe** (snapshot `c73966d`, 3 years, data `/mnt/project-files/vulcan/6u-s7/build/`): Anvil a Great Forge for open tin (chosen day 678 at the second fed winter, finished 810); Smoke a Barrow for grief (377 to 423) then a Standing Stone (762 to 811); Tallow a Well-House (510 to 574); Crow a Great Forge (510), its crown stalled at 11 of 80 with no logs, a ruin on day 734 at 171 of 240, standing to 29. Crow had 1,583 trees known and axes for all, yet nobody felled: likely the lord's forest or reach (not traced, time box). For Slice 9: works finish in 46 to 132 days, faster than "a year's labour".

