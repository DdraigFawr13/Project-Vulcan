# Magic balance (Phase 7)

Detail for "Balance and review" in `docs/phases/PHASE_7.md`; the checks are in `docs/MAGIC.md` "Balance (Slice 10)". Decision row: V-369. Data: `/mnt/project-files/vulcan/p7-balance/` (one JSON a valley, `table.md`, `before/`).

## Before (main `a75f52f`, 2026-12-18)

The six picker valleys side by side at default levers, stopped at 2 to 3 years once the cause was found in the code.

- **No Gifted born or raised in a valley was ever taught.** A hedge-witch asks the colony for a bed for a season, and an ask nobody answers passes on its day. At default levers nobody answers, so every hedge-witch walked on. With no first teacher there is no taught Gifted to take a pupil or write a book, so the circle (it needs a grown, taught Gifted), the still, the bargain-witch, the weather-caller and the burnt-out (all need a taught grown-up) could not happen. The gift's earlier runs took her ask up by hand (`docs/LEARNING_MAGIC.md` "Measured"), which hid this (LESSONS 2026-12-18).
- **Magic paths seen: 3 of 8** (the false Gifted, hunting the Gifted, the fey-touched), none of them needing a spell.
- **The necromancer's grief was never written.** Its bar needs a fresh `lost-spouse`, `lost-parent`, `lost-sibling` or `lost-friend` memory. Only a spouse's, a parent's and a child's grief exist in play; `lost-sibling` and `lost-friend` have no writer (searched `src/engine` for both ids: only content and tests). In Ledger two deaths left nobody with any of them.

## Changed (V-369)

1. **A hedge-witch nobody answers is kept by her pupil's household.** On her ask's day, unanswered, the household of a living Gifted she could teach takes her in for the season (`witch.kept`, citing her ask): the pupil if grown, else a parent, else a grown-up of the child's household (a newcomer's child can have no parent on record; Glen's ten-year run saw five hedge-witches walk on for that reason). Not under Drive out, and never when the ask was let pass. The player's Take up and Let pass still decide first.
2. **Her pupil's household speaks for her.** Talked over at her season's end, each grown-up whose household holds someone she taught weighs `strangers.weigh.taught` (4) for her, "taught {name} the gift". Glen's first hedge-witch was turned away with the pupil's mother speaking against her.
3. **The necromancer reads a housemate's grief.** `dark.dead.close` gains `grief` (health `mourn.close`: those who shared the dead's home); the band's passing `grief-band` does not count.
4. `tools/same-run.mjs` keeps each valley's Gifted (tier, school, born here or came, taught, spells, casts, path) and the magic tables' row counts.

## After (branch, 2026-12-18 and 19)

Default levers, side by side on 4 shared cores, stopped at 01:00 UTC. Anvil, Glen and Ledger ran with changes 1 to 3 but before change 1's household fallback; Tallow, Crow and Smoke with change 1 alone, before its fallback. Glen also ran ten years with changes 1 and 2, before the fallback (the run that found it). The fallback has its test (`asks/witch.test.ts`) and no valley run.

| Valley | Years | Living | Gifted living at the end | Hedge-witch came / kept | Circle | Magic paths (how they ended) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Anvil (orc) | 5 | 8 | none | 0 / 0 | no | false Gifted (open) |
| Smoke (dwarf) | 4 | 19 | none | 0 / 0 | no | none |
| Ledger | 4 | 15 | none (one woken by a relic left) | 0 / 0 | no | none (its Gifted walked the quack) |
| Glen (orc) | 7 | 7 | a fire child, taught; a newcomer's exceptional mind child, untaught | 4 / 1 | no | none |
| Tallow | 5 | 38 | life, taught; earth, untaught | 3 / 1 | day 994 | hunting the Gifted 8, fey-touched 2 (home, gone), bargain-witch 2 (dry, rich), hungry stone 11 (all dry) |
| Crow | 5 | 32 | strong earth and mind, taught; air, untaught | 2 / 2 | day 1378 | false Gifted 3 (exposed), hungry stone 9 (8 dry, 1 open) |

- **Met: 5 of the 8 magic paths seen** (target 5): the false Gifted, hunting the Gifted, the fey-touched, the bargain-witch and the hungry stone.
- **Met: valley-born and grown Gifted taught.** Glen's fire child Thura learnt kindle and warm a room from a hedge-witch kept by her mother (days 814 to 851); Tallow's hedge-witch taught grown Gifted of life, Crow's of earth and mind.
- **Met: stone circles.** Tallow (life, day 994) and Crow (earth, day 1378) chose and raised one at the moot once a taught grown Gifted lived there; both then fed a hungry stone (27 and 18 offerings; 25 and 12 blessed rows or lambs).
- **Met: curses fire.** Tallow's bargain-witch sold 2 curses after 5 paid cures; both were traced back to their buyers, and she ended rich.
- **Met: the Gifted leave different marks.** Tallow: life, curses, the Fair Folk (one taken, one came home changed), a circle and a hungry stone. Crow: a strong earth Gifted who cast 51 times, 12 carved wards, a circle and a hungry stone. Glen: a fire child who warms the house, and hedge-witches turned away at the talking-over. Ledger: a Gifted woken by a relic who turned quack and left. Anvil and Smoke: no Gifted, no magic.
- **Met: rare.** 0 to 3 living Gifted a valley; the dwarf and orc valleys saw none in 4 to 5 years.
- **With and without a Gifted differ** (`npm run same -- --table`, five years at most): the two valleys with circles share 0.70 of their story order and 0.61 of all kinds; Anvil (none) beside Tallow 0.73 and 0.61, beside Crow 0.72 and 0.86. Story order stays the Phase 6 review's open miss (0.87 at worst, target 0.6).
- **Missed: the necromancer, the weather-caller and the burnt-out, never seen.** A probe of Ledger with change 3 found two who qualified on grief and gift in four years: one a child, one already on the light-fingered path (one dark path a person). Estimate (not measured): with a housemate's grief counting, about one opening a valley-decade. No drought or hard frost met a taught Gifted of water or air, and no grown taught Gifted overcast.
- **Found, left to the phase review:** the hungry stone opens again and again and ends dry at its first stage (Tallow 11, Crow 9). Its turning point "the stone's luck failed" (a misfortune within 14 days, 50 in 100) eases a new keeper while the same kind of misfortune opens the next one. Proposal: let that turn ease only past the first stage, or lower its odds.

## Not measured

Ten full years on every valley (towns of 30 run about 20 minutes a game year here); the playtest done-when (a Gifted child taught by a hedge-witch warms the hall through a hard winter while a Skarn-born faction wants her banished), which is Morgan's.
