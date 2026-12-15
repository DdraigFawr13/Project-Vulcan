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

## The avenger's wrongs (V-364)

The card after V-359 (widen the wrongs) and a second card in the thread (wait while the wrong is raw), both recommendations taken under Morgan's 2026-12-14 "Continue with your recommendations", open for veto. Data: `/mnt/project-files/vulcan/6e-avenger/run1` to `run4`.

- **Six new wrongs open the avenger, each held about the one who did it:** beaten again by one they were already cowed by (`blows.shamed`, `shamed-by`); a kin named a witch at the moot and agreed (`accuse.kin`, `kin-accused`); called a witch at the moot (`shunned`); a slander found out, now about the liar (`lied-about`); a kin's grave robbed by one seen at it (`marks.robbedBy`, `grave-robbed-by`); a feud between houses (the turning point's `feud`).
- **The peacemaker talks an avenger round one day in ten** (`odds` 10, as for the zealot and the witch-hunter), not on the first day the hold allows.
- **The avenger waits in the dark while the wrong is still raw** (any of its wrongs still moving mood), or after 7 days in low spirits as before.

| Run (main 83dda8b + change) | Valley-years | Avengers | Reached waiting | Killings |
| --- | --- | --- | --- | --- |
| 1: five wrongs | 20 | 3 | 0 | 0 |
| 2: + feud | 22 | 5 | 0 | 0 |
| 3: + peacemaker odds | 18 | 4 | 0 | 0 |
| 4: + waits while raw | 38 | 11 | 6 | 4 |

- Run 4 per valley (years, killings): Anvil 9, 0; Glen 10, 1; Ledger 6, 3; Crow 5, 0; Smoke 4, 0; Tallow 4, 0. All four by avengers. V-251's 2 to 8 in all is met (4); Ledger's three in six years cluster in one valley, which the north star allows. Two brawl deaths (`dark.blood`) besides, in Crow and Tallow. Stopped short of ten years, like V-359's runs (towns of 30 run slowly on four shared cores).
- Runs 1 to 3 every avenger ended at the first stage: 7 days running near leaving (`defy` misery) almost never comes while someone broods. Foes dead or gone ended a third of them.
- Review notes left as they are: the waiting stage counts any raw wrong, not only one about the foe; the cunning curse and the stone's `grudges` lists do not take the six new wrongs (P7's to choose); a killing can start a feud that opens avengers in both houses (Ledger's three), which the 6E review should watch over ten years.
- After review: the robber never holds `grave-robbed-by` against themselves and a child finder never holds it; the killing line cites a heavy wrong too (`life.memory.heavy`), so a slander or a witch's name shows as the cause.
- Measured before P7 Slices 7 and 8 merged (#365 to #368); the magic paths add their own deaths, not avenger ones.
