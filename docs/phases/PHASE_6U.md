# Phase 6U: Every valley its own

Runs feel the same (Morgan, 2026-11-23: "not really unique in any way", not enough to do or to work toward). This phase makes each valley go its own way from its land, its troubles and its people's lives. From the runs-same review form https://claude.ai/artifact/5NDcUms5ZjRaUA2veSit3Z (answered 2026-11-23, every recommendation, V-266) and the 6D review of 2026-11-30 (pastimes next, then this spec). The layout slice that review asked for (q7) went into 6D and the 6D fix thread, so it is not here. The spec's own forks were settled on the spec form (V-267).

What runs show today (6D review runs, main `c7480c4`, six picker valleys, 4 to 5 years, default levers): the order things first happen matches between valleys at 0.69 to 0.94 (1 is the same order); 95 of 103 ambitions met, only three kinds; grown-ups idle 17 to 60% of work hours; factions form on 5 of 6 valleys, all asking a moved law back to its custom.

## Status

- [x] Runs-same review answered, 2026-11-23, every recommendation (V-266)
- [x] Spec form answered, 2026-11-30, every recommendation (V-267, https://claude.ai/artifact/4aRrTzKkzXYRuojjaKMajs)
- [x] Slice 1, the sameness check (tool): `npm run same`, built 2026-12-02 (baseline in its PR)
- [x] Slice 2, pastimes and home projects (engine): mock-up form 2026-12-02, https://claude.ai/artifact/EHVUGsowci41TANxX2kVSs answered 2026-12-02, every recommendation (V-273); built 2026-12-02, nothing to do 2 to 8% of work hours (V-274)
- [x] Slice 3, valley leans, part 1 (engine): mock-up form 2026-12-02, https://claude.ai/artifact/GGPgpoQcWovRq7TAm6AyVD answered 2026-12-02, every recommendation (V-276); built 2026-12-03, three leans known across four valleys in four years (V-280)
- [x] Slice 4, valley leans, part 2 (engine): mock-up 2026-12-03, every recommendation (V-279); built 2026-12-03, every kind opens somewhere and 12 leans known on six valleys in three years (V-281)
- [ ] Slice 5, ambitions through life and new callings (engine): mock-up 2026-12-03, every recommendation (V-282)
- [ ] Slice 6, troubles and turning points (engine): mock-up 2026-12-03, every rec (V-285)
- [ ] Slice 7, big works (engine)
- [ ] Slice 8, every valley on screen (screens)
- [ ] 6U balance and review

## The rule all of this keeps (V-041, V-049)

The player never picks a valley's trade, a person's ambition, a pastime or a big work. The land offers, people choose, and the player shapes conditions with the levers they know: priorities, stock levels, the Build sheet's rows, laws, feasts. Every new thing has a line naming its cause. A valley that fails at its lean, or falls apart over a big work, is a story (north star, 2026-11-20).

## Design (VR-62)

Detail, with what each system owns, reads, gives, fails on and tests: `docs/EVERY_VALLEY.md`.

- **Pastimes (q5).** A grown-up with nothing to do, in work hours or leisure, takes a pastime from traits, memories and ambitions that leaves something (a mended home, a garden, fish or a snared rabbit, a carving, a skill step, a courtship, a visit, a walk in the hills, a hand for a neighbour); children play and tag along. Content entries.
- **Valley leans (q1).** Fish, wool, timber, stone, ore, game, salt, a holy spring: each a content entry with what land opens it, the trades, building, goods, carts and strangers it draws, and a "known for" word. Leans mix; one can fail and the valley turn to another.
- **Ambitions through life (q4).** About 12 kinds, taken at life's turns (grown, married, widowed, old), that can fail or clash; a failure is a bitter memory, a clash a rivalry. New callings: hunter, healer, wanderer, troublemaker.
- **Troubles and turning points (q2, q3).** A trouble felt by enough people starts a grievance and a faction even at a law's custom; about one turning point a year, drawn from the valley's state, each leaving a lasting mark (grudge, wanted law, ruin, newcomer family, tale). Takes over 6E's pushes; floods and hard winters wait for 6F.
- **Big works (q6).** Once fed a year, the valley chooses one great work from its lean and troubles; the player feeds it through stock and priorities; it shows on screen; left unfed it is abandoned and becomes a ruin.
- **The sameness check (q8).** One tool that compares four picker valleys (first-time order, story moments a year, leans, ambitions met and failed, time use) and holds the phase to numbers.

Left out on purpose: a lever that picks a lean or a big work; leans the land cannot give; storms and floods (6F).

## Slices and order

Each slice gets a mock-up form, then a fresh build thread (VR-74); over 1,200 lines it splits (VR-58). Balance runs use picker valleys (`seed/N`, which have a region and a lord, q8).

### Slice 1: the sameness check

`npm run same`: four picker valleys, N years, one table. No game change and no mock-up form; its first table is the baseline the later forms quote. Done when: it reports first-time order match per pair, story moments a year, ambitions set, met and failed, factions and their cause, leans (blank until Slice 3) and time use split into work, pastime and nothing; it finishes 2 years on four valleys in the background.

- Waits for: nothing; touches `tools/` only, so it can build beside the 6D fix thread.
- Reading list: `tools/timeuse.mjs`; `tools/decade.mjs`; `tools/engine-entry.ts`; `docs/EVERY_VALLEY.md` "Sameness check"

### Slice 2: pastimes and home projects

Mock-up: Engine (two years on four valleys: work, pastime and nothing in work hours; pastimes by kind; what they left). Done when: a pastime's line names the trait or memory that chose it; a pastime gives way the minute work appears; nothing-to-do minutes under the spec form's q9 number; a child never works a pastime alone far from home.

- Waits for: the 6D fix thread (both change `people` idle time and slack-season work).
- Reading list: `docs/DECISIONS.md` V-162 V-248 and the 6D fix thread's row; `src/engine/people/MODULE.md`; `src/engine/needs/MODULE.md`; `src/engine/self/MODULE.md`; `docs/EVERY_VALLEY.md`

### Slice 3 and 4: valley leans

Mock-up: Engine (five years on six valleys: which leans opened and why, goods made, carts and strangers drawn, the "known for" word, a lean that failed). Part 1: the frame and fish, wool, timber, stone. Part 2: ore, game, salt, the holy spring, failing and turning, and the word in the town's name list. Done when: a lean opens only from land the valley has, with a line; four picker valleys show at least three different leans; a failed lean's line names its cause.

- Waits for: Slice 1; Part 2 waits for Part 1 and the fix thread's names.
- Reading list: `docs/DECISIONS.md` V-244 V-257 V-259; `src/engine/market/MODULE.md`; `src/engine/town/MODULE.md`; `src/engine/region/MODULE.md`; `docs/EVERY_VALLEY.md`

### Slice 5: ambitions through life and new callings

Mock-up: Engine (ten years on four valleys: ambitions by kind and life stage, met, failed and clashed, the new callings taken). Done when: a failed ambition's line names what ended it; a clash names both people and becomes a rivalry; ambitions met between the spec form's q5 numbers.

- Waits for: Slice 1; not built beside 6E work on `calling`.
- Reading list: `docs/DECISIONS.md` V-170 V-201 V-207; `src/engine/self/MODULE.md`; `src/engine/calling/MODULE.md`; `docs/APPRENTICES_AND_CALLINGS.md`; `docs/EVERY_VALLEY.md`

### Slice 6: troubles and turning points

Mock-up: Engine (ten years on four valleys: troubles felt, factions they started and what they asked, turning points a year and the mark each left). Done when: a faction from a trouble cites it and the share who feel it; at most two turning points a year, none without a cause in the ledger; 6E's 84-day push no longer fires on its own.

- Waits for: nothing (V-285 q7: town paths join later).
- Reading list: `docs/DECISIONS.md` V-159 V-250 V-264; `src/engine/colony/MODULE.md`; `src/engine/dark/MODULE.md`; `docs/DARK_PATHS.md`; `docs/EVERY_VALLEY.md`

### Slice 7: big works

Mock-up: Engine (ten years on four valleys: which work each chose, when, why, how far it got, abandoned and ruined). Done when: a big work's choice line names its lean or trouble; it appears as a Build sheet row the player can raise or lower; one left unfed `abandon` days becomes a ruin with a line.

- Waits for: Slices 3, 4 and 6.
- Reading list: `docs/DECISIONS.md` V-049 V-259; `src/engine/build/MODULE.md`; `src/engine/town/MODULE.md`; `docs/EVERY_VALLEY.md`

### Slice 8: every valley on screen

Mock-up: UI at 390 px (the "known for" word by the town's name, pastimes in the person sheet, ambitions by life stage and failed ones, turning points in recaps, the big work's Build row and its site on the map). Done when: every new row works while paused; `npm run test:browser` passes with the new checks in their own spec.

- Waits for: Slices 2 to 7.
- Reading list: `docs/UI_STYLE.md`; `src/ui/MODULE.md`; `src/render/MODULE.md`; `docs/ART.md`

### 6U balance and review

Five years on four picker valleys against the Slice 1 baseline, held to the spec form's q9 numbers. Then the `phase-review` skill.
