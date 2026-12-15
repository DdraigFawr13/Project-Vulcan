# The gift (Phase 7 Slice 1)

Detail for Slice 1 of `docs/phases/PHASE_7.md`; the design is `docs/MAGIC.md` "The gift (Slice 1)" (V-320). This file holds the mock-up's measurements and answers (V-325).

## Mock-up (2026-12-14)

Round `questions-p7-s1-1` on the form inbox https://claude.ai/artifact/3uwwnUzqDvnZWWLa2XxfAv; mock-up page https://claude.ai/artifact/JzjH6sNKDZwNPPxmzjmScf. Every recommendation, confirmed by Morgan 2026-12-14 21:29 UTC; round closed. Source and data: `/mnt/project-files/vulcan/p7-s1-mockup/` (`data/run.mjs` the runner, `data/model.py` the estimate, `gen.py`, `lines.py`, `pics.py` the page, `round.py` the round).

- **Measured (main `ade758d`):** Anvil, Glen, Ledger 4 years; Smoke, Tallow, Crow 3 (about 35 minutes, six at once). 120 people lived in the six valleys over 21 valley-years: 30 founders, 10 born, 80 came. Every hour each living person's job, and their 2 am place (trip camps more than 25 tiles from the town's middle left out).
- **Aura spots:** 2 to 4 surface spots a valley (air peak, water spring, life wood, mind lake); earth and fire spots only on the deepest level. A spot's aura reaches 5 tiles (`terrain.json` `aura.radius`), the background is 15 at most against a spot's 70 to 100. Only 2 of 120 people slept within 5 tiles of a spot (both in Glen, 1 tile from the spring); 24 slept within 30 tiles, all in Glen and Tallow. Under 1 night in 100 was spent below ground.
- **100 births by people** (one draw, odds from `races.json`): each count within normal luck of its odds; the build's test rolls many more with a stated margin.
- **Estimate on the run people (proposed rules below):** 5.2 Gifted or stronger expected, 38 faint; at one knack per 80 hours of linked work, 38 faint people in one draw had about 375 knacks in 21 valley-years.
- **Found:** the spec's "aura at the home" (`auraAt`) almost never fires; `races.json` already holds each people's `affinityWeights` for schools, unused until now; few births in the first years, so a Gifted line shows only after about year five.

## Answers (V-325)

- **q1 Near a spot means a morning's walk.** A child born in a home within 30 tiles of a surface spot gets twice the odds of Gifted or stronger, and half the time that spot's school. Founders and newcomers roll by their people only. Replaces "the home's `auraAt`" (MAGIC.md).
- **q2 A Gifted parent triples the odds** of Gifted or stronger (a human child 1 in 20 to about 1 in 7; both raises about 3 in 10).
- **q3 Knack lines:** a line at the first knack, then at most one a season per person; every knack counted on the person sheet.
- **q4 School:** half the time a Gifted parent's school; else, for a child born near a spot, half the time the spot's; else by the person's people's `affinityWeights`.

## Defaults (the round's veto list; blank means each stands)

- Strong and exceptional at the content's odds; legendary is never born. Never more than two in three Gifted or stronger, whatever raises the odds.
- A birth or arrival gets a line only when Gifted or stronger, naming why (a Gifted parent, a spot); the line is the player's, the valley does not know (V-320). A faint gift's first line is its first knack.
- A knack: something made comes out one quality step better (`tools.json` quality steps); something gathered or grown gives one more; building and other work finishes a little sooner.
- Jobs by school: fire cook, bake, cure, smith, smelt, charcoal, limeburn, potter, chandle, tend; water fish, brew, mill; earth quarry, mine, mason, build; air scout, hunt, fell, thatch; life farm, herd, forage, heal, beekeep, tan; mind teach, bard, innkeep, weave, tailor, carpentry, craft-tools, craft-wares, cooper. Haul has none.
- About one knack per 80 hours at a linked job (a guess to tune).
- A long read at the schoolroom (168 days) may wake a faint gift at 8% a month (`awakenings.json` `long-study`); waking from a kept item (`bound-item`) waits for artifacts (Slice 7).
- Earth and fire never come from the land; only a parent or a person's people give them.

## Build (V-328)

Engine module `src/engine/gift` (contract in its `MODULE.md`), `gift.json`. Choices made in the build, each a small default:

- **Home** is where the child's bedroll was laid at birth, at the mother's side (births come at 6 am, mostly at home).
- **Knacks for every tier from faint up**, since nobody casts until Slice 3. In a made trade (carpentry, smith) the next piece is a step finer; in any other linked job the next 60 minutes of that work run at twice the pace (the job's minute runs again), which is how "gathered gives one more" and "finishes sooner" are built. The line comes when the knack first shows.
- **Rolling** (moved from the module contract, P7 Slice 3): each hour every living member of the valley without a gift row gets one (founders, the newborn, a newcomer once let stay; never a waiting stranger). Tier by the race's weights with `never` tiers left out; for a child born in the valley the weights of `raised`-or-stronger tiers are times `parent.times` with a Gifted parent and times `spot.times` when their laid bedroll (put at their mother's side) is within `near` tiles of a surface aura spot, multiplied, then held never over `cap.most` in `cap.of` of all. School: a Gifted parent's `parent.school`% of the time, else (near a spot) the spot's `spot.school`%, else by the race's `affinityWeights`; power within the tier. Earth and fire spots lie only below.
- **Long study** counts days read at the schoolroom; waking from a kept item waits for Slice 7.
- **Measured** (2 years on anvil/1, glen/1, smoke/2, tallow/1, run before the review fixes): 37 people, 2 Gifted (Tallow, both came in), 13 faint, 47 knacks, 18 knack lines; about 77 to 196 s a year per valley with four at once, not compared with main.
