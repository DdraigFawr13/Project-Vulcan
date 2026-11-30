# 6D review fixes

The 6D town review's fixes as built (2026-11-30, V-268); the town is `docs/GROWING_TOWN.md`, the phase `docs/phases/PHASE_6D.md`.

Review form https://claude.ai/artifact/ST4GDpeYcgu6BRxCZcvWi4, every recommendation.

- **Bugs.** Build `slack.ts`: the Roads row has slack work only while a road it builds (kind '' or `high`) is planned; roads end `built`, never `laid`. Build `lanes.ts` `planRank`: the new hall's plans and the rooms the hall adds rank by the Hall row. Build `marketworks.ts`: a stall stands on the square's paved tile nearest the green (furniture never touches `map.built`), the line says "by the square" only when none is free; a work that finds no ground keeps its market day for the next. Market `swap.ts`: a stock good's keep adds what waiting plans still need of it.
- **Smaller.** The square and the cart yard take no street name and do not count as the Village's road to the green; a fall clears the left stage's `r<n>`; the moot's "since" is the last moot held.
- **The town pulled in (q2).** Tavern `siteHall` (the hall, tavern, schoolroom): within `town.hall.edge` (3, 5, 8) tiles of the green in turn, then anywhere, the line saying "on the green's edge". `streetFit`: each tile from the green costs `town.street.green` (3). Lanes (`byLane`, `planLane`): off the High Street first once one is planned.
- **The hall's room first (q6).** `town.hall.outside` 2 at `running` 1 moot brings a room at any stage; `planNewHall` waits for a room the hall added to stand and a moot since to overflow it.
- **Names from the land (q7).** Town `name.ts`: `names.land.range` (the valley's range word and an end, pull `friend` for all) and `names.land.trade` (the trade `least` 2 or more live by, pull `kin` for them); lists are drawn by the valley's seed hash; a neighbour's name is dropped.
- **Ruins on screen (q9).** Worker `goods.ruins` (tile indices of each ruin's rows); render `build.ts` tints walls ash, draws every third at 0.35, drops the door leaf, tints floors moss.
- **Smoke's growth (q1).** Traced on f792678 and b711c67, three years: in 6C a feud wave from Azgahold brought 6 groups in year 3 (9 to 16); now all 9 newcomers come from sickness and all are turned away. A story difference, not a bug.
