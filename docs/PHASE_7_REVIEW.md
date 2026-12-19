# Phase 7 review (magic), 2026-12-19

The `phase-review` for Phase 7, run as a design thread: findings, numbers and proposals only, no fixes in this PR (VR-74). Data: `/mnt/project-files/vulcan/p7-review/`. Morgan's page: https://claude.ai/artifact/8bSKwz2qgMGbxMuThbGie3. Round: `questions-p7-review-1` on the form inbox. Decision row: V-372.

## 1. State

All ten slices are merged and live (main `4e7b82c`, v7.375; 20 PRs from #328 to #375). The Status box for Slice 5 was never ticked: its rows that waited on Slice 4 (how many fear a Gifted, namings at the moot, the Drive out grace year, the Rest row) were built by Slice 4 (`src/worker/giftview.ts` `viewWords`, `namedWords`, `graceWords`), so it is ticked here (LESSONS 2026-10-17 "process", count 2; the rule is VR-17). The 6E review is separate (its fixes merged as #377, V-371); its balance run still saw no witch-hunt, tight-fisted, emptying or feud town, so the witch-hunt town stays a 6E question even though Phase 7's witch-hunters are common (Tallow 10).

## 2. Done-whens

| Slice | Done when | Checked by | Result |
| --- | --- | --- | --- |
| 1 the gift | tier counts match race weights; a Gifted parent and an aura spot raise the odds with a line; faint never casts | `gift` unit tests; balance runs | pass |
| 2 learning | untaught child casts nothing; every teaching names its teacher; hedge-witch comes only on word or near an aura spot | unit tests; Glen's fire child taught by a kept hedge-witch (V-369) | pass, after V-369 (before it no valley Gifted was ever taught) |
| 3 spells | warmed room shows in temperature and rest; no cast past the day's uses unless overcast; overcasting can end burnt-out; no child overcasts | unit tests | pass in tests; no overcast in any real run (section 4) |
| 4 magic seen | Skarn-born belief moves after a spell; no child accused; hunt and false Gifted end three ways | unit tests; hunting the Gifted and the false Gifted seen in Tallow and Crow | pass |
| 5 screens 1 | 390 px, taps 44 px; no rule recomputed; secret Gifted shown to the player only | `gift.spec.ts` on main, 2026-12-19 | pass |
| 6 still, wards | enchanted item names materials; warded door names carver and threat; every curse names its buyer; no curse on a child | unit tests; Tallow's two curses traced to their buyers | pass |
| 7 circle, sky | every artifact's cost fires; circle only by an aura spot; called rain cites caller and drought; found well never dry | unit tests; circles in Tallow and Crow by aura spots | pass in tests; no real call of the sky (section 4) |
| 8 dead, fey | under Burn nothing to raise; nobody under grown taken or raised against; each path ends three ways | unit tests; fey-touched in Tallow; necromancer in Tallow, Crow, Ledger (section 3) | pass |
| 9 screens 2 | each new thing shows at 390 px and its why? walks to its cause | `magic2-4.spec.ts` on main | pass |
| 10 balance | 5 of 8 paths seen; with and without a Gifted differ; no two valleys' Gifted leave the same mark | `docs/MAGIC_BALANCE.md`; section 3 | 6 of 8 on main; marks differ |
| Playtest | a Gifted child taught by a hedge-witch warms the hall through a hard winter while a Skarn-born faction wants her banished | Morgan's | not played; reachable only when warm a room is the child's first spell (section 3) |

Browser suite on main, 2026-12-19, 390 px: 48 passed, 0 failed (6.8 min, beside four sims). Screenshots in `p7-review/shots/`.

## 3. Measured on main

Main `4e7b82c`, `tools/same-run.mjs` at default levers on tallow/1, crow/1, glen/1 and ledger/1, four at once from a snapshot worktree, 2026-12-19 00:43 to 01:41 UTC. Glen and Ledger ran 6 years; Crow and Tallow were stopped after year 5 (Tallow's year 5 took 24 min at 42 living). Data and `table.md`: `p7-review/`. This is the first run with all of V-369 (the household fallback had no valley run before).

| Valley | Years | Living | Gifted (taught) | Casts, most by one | Magic paths seen (how they ended) |
| --- | --- | --- | --- | --- | --- |
| Tallow | 5 | 42 | 8 came (6) | 3 | witch-hunter 10, fey-touched 3 (home 2, gone), necromancer 2 (gone), bargain-witch (dry), hungry stone 9 (8 dry, 1 gave the stone a life) |
| Crow | 5 | 29 | 4 came (4) | 57 | false Gifted 3 (exposed), necromancer 1 (open, 2 raised), hungry stone 6 (dry) |
| Glen | 6 | 5 | 2 born, 3 came (4) | 1 | none |
| Ledger | 6 | 20 | 2 came (0) | 0 | necromancer 1 (open) |

- **6 of the 8 magic paths seen** (target 5): the balance run's five and now the necromancer, in three of four valleys, once a housemate's grief counted (V-369). Never seen: the weather-caller and the burnt-out.
- **No overcast in 22 valley-years** (no `gift.overcast` line), so the burnt-out cannot start (section 4).
- **Spells are rare in the day's work.** Of 19 Gifted, one (Crow's strong earth caster, 57 casts, 12 wards) cast often; the rest cast 0 to 3 times in 5 to 6 years. Tallow's two taught water Gifted cast nothing. Glen's taught fire child cast once in the years since she was taught: a child casts only their first spell (`gift/cast.ts` `castable`, V-332), hers is kindle, and only a taught grown-up takes up the work of the gift (`gift/job.ts`). So the playtest as written (a child warms the hall) can happen only where warm a room is the child's first spell.
- **The hungry stone** opened 15 times in Tallow and Crow; 14 ended dry at the first stage, and one Tallow keeper climbed to the last and gave the stone a life (section 5).
- **Circles:** Tallow day 976, Crow day 1373, as in the balance run.

Against the Phase 6 review (`840e48a`, 3 years, anvil/smoke/tallow/ledger) and the balance run (`MAGIC_BALANCE.md`, six valleys):

| Check | Phase 6 review | Now (4 valleys) | Target |
| --- | --- | --- | --- |
| Story order, most alike pair | 0.88 Smoke~Ledger | 0.76 Crow~Ledger (balance run: 0.87 Smoke~Ledger) | 0.6 or less |
| Ambitions failed in life | 5% | 52% (Glen 25%, Ledger 58%) | 23 to 43% |
| Nothing to do in work hours, worst valley | 4% | 8% | under 15% |
| Turning points a year, fewest | 1.3 | 1.2 | 1 or more |
| Leans across the valleys | 8 | 8 | 3 or more |

Failed in life swung from under the band to over it: the divergence pass's give-ups (V-326) and the hard years now end more ambitions than are met in three of four valleys. Not a magic change; carried as a finding.

## 4. Why two paths never open, and the necromancer (code read, 2026-12-19)

Each gate below is `must`, so a person's luck cannot waive it.

- **The burnt-out.** Opens only on a fresh `overcast-toll` memory, and each later stage needs another (`callings.json` burnt-out stages' bar and feed). A toll falls on 10 in 100 overcasts (`gift.json` `cast.burn`; `gift/overcast.ts`). An overcast needs a grown, taught Gifted facing a life at stake or a frost of -5° or less, once per trouble (`gift/heal.ts`, `gift/warm.ts`). Three tolls at 1 in 10 means about 30 overcasts (estimate), and no real run has shown one overcast.
- **The weather-caller.** Needs a grown Gifted taught in water or air (`taught`), and the sky test: for water a drought at least 7 days past its own start, which is 21 dry days (`entity/skycall.ts`, `seasons.json` `drought.days`), so 28 dry days in all; for air a frost of -5° or less on the day's check. No drought in the Phase 6 runs ran 7 days past its start, and the taught water and air Gifted seen were hedge-witches who walked on.
- **The necromancer (now seen).** Gifted in life or mind, a housemate or close kin buried within 84 days (a housemate's grief counts since V-369), the dead law not at Burn (the default is Bury). Section 3's run saw it in three of four valleys, so this gap is closed.

## 5. The hungry stone ends dry at once

Measured: balance run Tallow 11 keepers and Crow 9, all but one dry at the first stage; this run Tallow 9 and Crow 6, all but one dry at the first stage (section 3). Cause (`dark/climb.ts` `turned`): the turn "the stone's luck failed" fires on any valley misfortune newer than the path's opening, at 50 in 100 a day while it is under 14 days old, so one new misfortune ends the stage almost surely. The first stage needs 3 offerings and 28 days, so a keeper sits in that window for 40 days or more. Misfortunes are valley-wide: blight, sickness spreading, a death from a grave sickness, a wild beast's attack, a lamb dead, a flock beast taken, bees lost (`callings.json` `dark.misfortune`). The same tally opens the path (a misfortune within 84 days), so the stone opens again and again and never grows.

## 6. Whole-diff review

`design-reviewer` over the Phase 7 engine (gift, rite, cunning, calling, dark, teach, asks); findings checked against the code before listing.

- **Ids in the engine (GAME-04).** `'burnt-out'` (`gift/burnt.ts`, `worker/giftview.ts`), `'hungry-stone'` (`rite/stone.ts`, `worker/magicmarks.ts`, `worker/magictile.ts`), `'false-gifted'` (`worker/darkview.ts`), `'zealot'` (`dark/zealot.ts`). The necromancer and fey already read theirs from `dark.dead.path` and `dark.fey.path`.
- **A dial kept twice (SRC-01).** The weather-caller's 7 days is both the stage bar's `sky.from` and `dark.sky.after`; `rite/MODULE.md` says they "must match".
- **Checked and clean:** every magic ledger line has causes (V-006); the screens recompute no rule; curses, the stone's asked life, raising, blame and the Fair Folk's taking all check `grown` (no child harm found).
- **Seen, not traced:** in the ward-and-ox browser test (anvil/1, a month in, test mode) the top bar read "Clear skies, called by Zharra, 45 °C". The headless weather for the same valley reads 12 to 16 °C those days, and test mode lays a called rain, not a warm wind. Left for the fix thread to trace.

## 7. Art

Phase 7's map and item art is stand-in: the still, the aura stone and three draughts drawn by `tools/draw-still.mjs`; circle stones, magic signs, ward marks and the cast glint drawn in code (`render/circlestones.ts`, `render/magicsigns.ts`). PixelLab's account reads 0 of 2,000 generations, subscription expired (checked 2026-12-19 on its balance endpoint), so no art pass can run until Morgan renews it. Estimate for Phase 7's stand-ins: about 40 generations (5 sprites and about 8 map signs, three tries each).

## 8. Overruns (thread-times, Phase 7 lines)

- `npm run check` over its 40 s budget in 24 of the 25 Phase 7 thread lines (42 to 80 s), mostly with sims running beside it; check:all once failed with 14 load timeouts beside two sims.
- Reading lists were trimmed to the 86 KB cap in six lines (Slices 2, 3, 5, 6, 9); `PHASE_7.md` sits at 8,941 of 9,000 bytes.
- Four parts merged with no real-valley sighting of what they built (Slice 6 part 4a, Slice 7 parts 1, 3 and 4), because nothing upstream had taught a Gifted; the cause surfaced only at balance (LESSONS 2026-12-18). New lesson: a path whose opening was never seen in a real valley is checked at default levers before its slice is called done.
- 13 of the 25 lines renumbered their V-row because a parallel thread took it first.

## 9. Proposals (the round)

Proposals only; the round holds them with recommendations, and a fresh build thread builds the answers (VR-74).

1. **The hungry stone.** Recommended: the stone's luck fails only on a misfortune after the keeper's last offering, and only from the second stage on; at the first stage, kin's help and 84 days unfed still end it. Else: lower the odds to 10 in 100 a day; or leave it.
2. **Spells are rare.** Recommended: trace one taught grown Gifted's year to see why they cast so seldom, then tune toward about one cast a week of their work (a proposal, not a measured need); overcasts and the burnt-out follow from casting, the toll stays 1 in 10. Else: tolls on 1 overcast in 3; or keep magic this rare.
3. **Art.** Recommended: keep the stand-ins; renew PixelLab once Phase 8's art is known and run one pass for Phases 7 and 8 together (Phase 7 alone is about 40 generations, estimate). Else: renew now for a Phase 7 pass; or wait for Phase 10.
4. **What next.** Recommended: one fix thread for this review's answers and the defaults below, a ten-year run on six valleys, then the Phase 8 spec (threats and the storyteller). Else: Phase 8 spec now with fixes beside it; or a speed pass first (Tallow's fifth year took 24 min at 42 living).

Defaults, vetoable: tick Slice 5 (this PR); a water Gifted may call the rain from a drought's first day (21 dry days), the frost staying at -5°; the playtest reads "a Gifted taught by a hedge-witch, child or grown, warms a house through a hard winter while a Skarn-born faction wants them banished"; move the `burnt-out`, `hungry-stone`, `false-gifted` and `zealot` ids into content; keep the weather-caller's 7 days in one place; trace the 45 °C top bar; the fix thread's ten-year run also reports ambitions failed in life (52%, band 23 to 43%); story order stays measured, not chased (V-331); Phase 7 is done when the fix thread merges.

## 10. Answers (V-372)

Morgan answered the round on 2026-12-19 ("Form done", 06:27 UTC): every recommendation, no default vetoed, nothing added. Next: one fix thread builds section 9's answers and defaults, with a ten-year run on six valleys; then the Phase 8 spec. Phase 7 is done when that thread merges.

## 11. Fixes as built (V-373)

- **The hungry stone.** Dark turns take two new fields: `stage` (the turn holds only from that stage index) and `fed` (only news newer than the holder's last feed counts). The stone's luck-failed turn has `stage` 1 and `fed`, so at the first stage only kin's help or 84 days unfed end it (`dark/climb.ts` `turned`; `rite/stone.test.ts`, which fails with the fields taken out).
- **The weather-caller** reads one dial, `dark.sky.after`, now 0: a water Gifted may call from a drought's first day (21 dry days); the frost stays at -5° (`calling/gifted.ts`, `rite/call.ts`).
- **Ids in content:** `gift.cast.path` (burnt-out), `dark.stone.path` (hungry stone), `dark.trick.path` (false Gifted); the zealot never marks a path that has a `blame` act, read from its stages, so no id is needed.
- **The playtest** reads: a Gifted taught by a hedge-witch, child or grown, warms a house in a hard winter while Skarn-born want them banished (`PHASE_7.md`).
- **The 45 °C top bar** was 15 °C: a crop of `shots/magic-door.png` at 6x shows "15 °C", and the headless weather on anvil/1 at day 28 reads 15 °C. Alegreya's old-style 1 after a comma reads as a 4 at 390 px. Test mode's "Show the magic" lays the called rain for today, so the bar reads "Clear skies, called by ..."; a real call is laid for tomorrow (`rite/call.ts`), so play never shows that. Left as it is (test mode only).

### Why taught Gifted cast so seldom (trace)

Scratch probe on anvil/1 (5 grown founders): each founder made a taught Gifted (power 5, every spell to power 5) of one school, one year (336 days) at default levers; two runs with the schools in a different order (A: fire, water, earth, air, life; B: mind, air, water, life, fire). Casts are the gift row's count for the year.

| School | Main, run A | Main, run B | After, run A | After, run B | What the first spell needs |
| --- | --- | --- | --- | --- | --- |
| Fire | 29 | 41 | 117 | 92 | a lit fire near them low on fuel (winter only); warm a room in a frost |
| Earth | 86 | - | 83 | - | building or quarry work |
| Life | 8 | 6 | 6 | 8 | someone hurt or sick beside them |
| Mind | - | 9 | - | 5 | the pack hungry enough to come |
| Water | 1 | 1 | 2 | 1 | a wet day with cut hay lying; a well planned or dry |
| Air | 0 | 0 | 0 | 1 | a wet day with cut hay lying (water reads it first) |

- Cause: each school's first spell answers one moment, and kindle, read the rain, read the sky and calm were also tied to jobs the Gifted seldom worked (the fire Gifted herded, carried and built; nobody lit a fire from spring to autumn).
- Fix: those four spells have no `jobs` list now and are cast wherever a taught Gifted is awake (`gift/cast.ts` `targetOf`). Fire went from about 35 to about 105 casts a year, all in the cold months; earth stays about 85 in the building months. Water, air, life and mind stay at 0 to 9 a year, under the one a week asked for: they need an everyday spell, a new mechanic, so it goes to Morgan's card rather than this build (VR-74). Morgan chose (card, 2026-12-19 07:53 UTC): design it in the Phase 8 spec.
- No overcast in any of the four years, so the burnt-out still waits on a hard frost with the caster spent or tired.

### Ten-year run on six valleys

Commit `5e5cc49` (this PR's code), `npm run same` at default levers on anvil/1, smoke/2, tallow/1, crow/1, glen/1 and ledger/1, six at once, stopped at its 2-hour limit (2026-12-19 07:03 to 09:03 UTC): Anvil and Glen ran 10 years, Smoke and Ledger 6, Crow 5, Tallow 4 (41 valley-years). Data and `table.md`: `/mnt/project-files/vulcan/p7-fixes/`.

| Valley | Years | Living | Gifted (taught) | Casts, top two | Overcasts | Magic paths (how they ended) |
| --- | --- | --- | --- | --- | --- | --- |
| Anvil | 10 | 24 | 2 (2) | 205, 0 | 4 | false Gifted (exposed), necromancer (died) |
| Smoke | 6 | 24 | 0 | - | 0 | none |
| Tallow | 4 | 33 | 5 (4) | 5, 1 | 0 | witch-hunter 7, fey-touched 3, necromancer 3 (one worn out), bargain-witch, burnt-out (died) |
| Crow | 5 | 32 | 2 (2) | 56, 0 | 0 | false Gifted 3 (exposed), hungry stone 4 (3 dry, 1 broken by the moot) |
| Glen | 10 | 13 | 9 (8) | 94, 63 | 9 | hungry stone 3 (each gave the stone a life), necromancer 2, burnt-out (dry) |
| Ledger | 6 | 27 | 2 (0) | 0, 0 | 0 | necromancer 3 (open), witch-hunter 2, false Gifted |

- **7 of the 8 magic paths seen** (review: 6). New: the burnt-out, twice (Glen and Tallow), after the first overcasts in any real run (13 in all). Still never seen: the weather-caller.
- **The hungry stone now climbs:** Glen's three keepers each reached the last stage and gave the stone a life (heard under the Killing law); Crow's four ended at the first stage (three dry, one stone thrown down). Before the fix 14 of 15 ended dry at the first stage.
- **Casting:** the busiest taught Gifted cast 205 times in 10 years (Anvil, about 0.4 a week), Glen's two 94 and 63; most taught Gifted still cast under 10 times. Everyday spells for the four quiet schools go to the Phase 8 spec (Morgan's card).
- **Ambitions failed in life: 51%** across the six (Glen 36%, Tallow 41%, Crow 45%, Ledger 50%, Anvil 52%, Smoke 70%), band 23 to 43%: still over, as in the review (52%). Reported, not chased (V-372).
- Story order, most alike pair: 0.89 Smoke~Ledger (aim 0.6, measured not chased, V-331); leans 8, nothing to do at worst 10%, turning points 1.2 a year at fewest: met.
