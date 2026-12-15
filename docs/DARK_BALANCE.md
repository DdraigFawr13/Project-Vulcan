# Dark paths balance (6E)

Detail for "6E balance and review" in `docs/phases/PHASE_6E.md`. The checks are V-251 (spec form q9) and V-252 (variety target). Decision row: V-359.

## Measured (2026-12-15)

Main `1da6ea1` (with `tools/same-run.mjs` now keeping dark path rows and ledger counts), default levers, the six picker valleys side by side, stopped at two hours: Anvil and Glen 10 years, Ledger 5, Crow, Smoke and Tallow 4 (towns of 30 or more run over 20 minutes a game year on a shared 4-core box). Data: `/mnt/project-files/vulcan/6e-balance/` (one JSON a valley, `same-table.md`).

| Valley | Years | Living at end | Paths begun (kinds) | Ended | Town paths | Killings |
| --- | --- | --- | --- | --- | --- | --- |
| Anvil | 10 | 20 | 28 (12) | 25 | cult (year 10) | 0 |
| Glen | 10 | 15 | 31 (11) | 31 | cult, then pilgrim | 0 |
| Ledger | 5 | 33 | 24 (9) | 20 | cult | 0 |
| Crow | 4 | 26 | 33 (9) | 31 | cult, then pilgrim | 0 |
| Smoke | 4 | 23 | 21 (9) | 21 | cult, then pilgrim | 0 |
| Tallow | 4 | 39 | 62 (11) | 58 | free valley, then lawless | 0 |

- **Met:** a path begun on every valley (first by day 28 to 94); one ended on all six; no two valleys with the same set of paths and town paths (6 of 6 differ); 16 different person paths (target 10) and 4 town paths (target 3).
- **Missed: killings, 0 (target 2 to 8).** Under the default laws only a brawl that cuts deep (`defy.brawl.deep` 10%; tavern brawls never cut deep, 6B) leaves a wrong heavy enough to open the avenger: flogging, branding, casting out and the blood price need harsher laws or a first killing. Three avengers opened, all in Smoke and Tallow's brawling years; each ended at its first stage, talked round by a peacemaker or its foe gone. A probe of Glen's first three years found nobody holding any of the avenger's eight wrongs. Two runs changing dials (brawls cut deep 30%; the avenger waits after 3 low days, not 7) gave no killing in Crow 3 years and Tallow 3 years, so both were put back. Decision card in the thread; the recommended fix is a fresh thread that widens the wrongs that can open the avenger.
- **Never seen:** the jealous rival (2 contest rivalries in all runs, each grudge gone in 56 days); the hard, tight-fisted, feuding, emptying and witch-hunt towns. The cult opened in 5 of 6 valleys, followed by the pilgrim town in 3: the commonest town story.
- **Sameness (`npm run same -- --table 4`, six valleys):** story order match 0.83 at worst (6U target 0.6, still the Phase 6 review's open miss), failed in life 57% over four years (target 23 to 43), nothing to do 11% at worst.

## Changed (V-359)

- **One at a time:** a dark path opened by history or luck stays shut to anyone else for `dark.apart` (28) days. Crow once opened three grave-robbers on one day, and Tallow opened 13 cowards in four years in waves. Run 2 with it: Tallow 5 cowards in three years, Crow one grave-robber.
- **The carved stone skips everyday tales** (`marks.stone.skip`: the hall supper, a full plate, the old hours). Two of three valleys first carved a hall feast, which everyone at the supper holds.
- **The jealous rival's grudge lasts a year** (`contest-rival` 336 days, was 56), so the one beaten twice at the harvest home can still turn rival before the next one (V-252: a path never seen has its opening loosened).

## Notes from the builds, checked

- Town paths numbers (cult share, strangers on a path, lord favour): the cult and pilgrim towns begin; the free valley began in Tallow year 2 and the lawless town in year 4. Left as they are.
- Grave-robbers: Smoke 5, Anvil 3; none seen at a grave or selling to the pedlar in these runs (the path goes dry before the cart). Left to the 6E review.
- The witch-hunt town: still never begins; witch-hunters opened in Ledger (4) and Tallow (11) but no accusation was agreed. Left to the 6E review.
