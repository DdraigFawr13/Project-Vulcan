# Shaping the land (6F Slice 5)

Detail for Slice 5 of `docs/phases/PHASE_6F.md`, moved out of `docs/WATER_AND_WEATHER.md` to keep reading lists under cap. Design form t1, t3, t4 (V-271); land law and ditches V-291.

## What the build needs from Slice 4 (V-291)

- The land law `land` (`leave`, `gentle`, `bend`): Leave it be allows wells, stepping stones and bridges; Work it gently adds ditches, banks, levelled plots, terraces and a leat; Bend it adds draining marsh, dams, homes cut in the hill and turning the river. Each refusal under the law is a line naming it.
- Wells and River Mothers faithful will not work on draining (or a dam).
- A ditch (table `ditch`) silts each Thawmonth; an hour clears 5 tiles; uncleared a year it stops working, with a line.

## The works

- **Owns:** the works `drain-marsh`, `level-plot`, `terrace` (Build wants); terrain changes through map `setTile` with the work's line, so `map.tileCauses` names it.
- **Reads:** marsh tiles, the land law, the town's free plots (build `site.ts`, the ring in `ring.ts`), the ground's rise (as map `green.ts` measures it: metres a step), fields and their soil, wet spells.
- **Lever reused:** the Build sheet's Building and Fields rows, and the stone stock. Nobody marks a tile.
- **Fails:** no stone: the terrace waits with a line naming the stone wanted and held.
- **Tests:** each want names its strain; a drained tile cites its ditches and loses its reed; nothing under Leave it be, with a line.

## Mock-up answers (2026-12-03, V-292)

Form https://claude.ai/artifact/18obwDuyST3BdPCVDTDK8C (collection `answers`, q1 to q5 and `else`; every recommendation, by Morgan's 2026-12-03 "finish off phase 6 as you recommend for all"). Source and scripts `/mnt/project-files/vulcan/6f-s5-mockup/` (`python3 -I gen.py . > form.html`; probes `probe.mjs`, `rise.mjs`, `plots.mjs`, `run.mjs`). Runs on main `bc6b96a`.

- **Measured:** good soil within 32 tiles of the green, flat or gentle (under 6 m a step) / sloping or steep / marsh: Anvil 2,020 / 1,144 / 245; Ledger 2,022 / 1,053 / 21; Smoke 1,654 / 1,678 / 11; Tallow 808 / 1,898 / 654. Fairly flat 4-by-4 house plots (under 20 m from corner to corner) within 32 tiles: Anvil 33 of 142, Ledger 38 of 162, Smoke 22 of 152, Tallow 5 of 128. Full games (Anvil, Ledger 4 years; Smoke, Tallow 2, time-boxed): field tiles on sloping ground in the last year Anvil 34 of 68, Ledger 2 of 66, Smoke 39 of 60, Tallow 29 of 72; the town ring widened Smoke 1, Tallow 3, Anvil and Ledger 0; no `field.noGround` or `build.noGround` in any.
- **Draining (q1, q2, q5; Bend it only):** wanted when a field is wanted and marsh lies nearer the green than the ground the new field would take. Farmers under the Fields row dig ditches across about 30 tiles of it (a field's worth) to running water; after one season it is earth with the marsh's fertility. Its willows are felled for logs first; its reed is gone (thatchers use straw or farther marsh, `roofs.reed`); birds are words in the line only. The ditches silt like every ditch; left uncleared a year, the drained land turns back to marsh a few tiles at a time, with a line, and the reed returns, so draining stays a lasting cost.
- **Levelled plots (q3; Work it gently or Bend it):** when no plot near the green is free and the ring would widen, builders under the Building row level a rough plot inside it instead (boulders broken to stone, hollows filled, a day or two), once each time; under Leave it be the ring widens as today.
- **Terraces (q4; Work it gently or Bend it):** new: in a wet spell of three days or more, a field on sloping ground (6 m a step or more) loses soil (its soil count drops, as at a harvest; `soillife.ts`), with a line. A field that has washed wants terraces: builders (a mason first if any) under the Building row, about one walling stone a tile, a field at a time; a terraced field never washes. No stone: waits, with a line.
- **Done-when notes:** the spec's "marsh birds" are words in the drain line only (the game has no marsh birds); draining's "land short" is the q1 trigger; the terrace's "steep valley" is a field that washed.
- **Defaults:** at most one of each work wanted at a time; every changed tile cites the work's line; the line names who did it and why.
- **Estimate, ten years:** drained marsh Smoke 0 to 1, Tallow 2 to 3 only if its moot picks Bend it, none in Anvil or Ledger (law); plots levelled Tallow 3 to 6, Smoke 1 to 3, none in Anvil or Ledger; terraces Anvil, Smoke and Tallow 2 to 3 each, Ledger none.

## Built (2026-12-13, V-301)

- **Drained marsh:** ditch `drain.ts` (a `drain` row in table `ditch`, dug, silted and cleared like any ditch; `shape.drain` in `seasons.json`): the newest field sited farther from the green than known marsh wants up to 30 tiles of it (at least 12, joined to running water) drained, `build.drainWanted` citing the field's line and the law; Wells and River Mothers faithful will not dig it; 84 days after it is dug the marsh is `dirt` keeping its fertility (`build.marshDrained`, citing the dug line; each tile cites it; willows lie as fallen logs; no marsh, no reed). Choked, 3 free tiles a day turn back (`build.marshReturned`). Not Bend it: `build.drainLeft` once a setting.
- **Levelled plots:** build `level.ts`: on a no-ground line, before the ring widens, a 4-by-4 plot inside the ring spoiled only by boulders gets `level-ground` parts (no material, 30 min, Building row; `build.levelWanted`, citing the no-ground line); when all stand the boulders lie as their stone, the tiles take the plot's middle height (`build.plotLevelled`) and the house siting looks again. Once a no-ground line; Leave it be: `build.levelLeft`.
- **Washed fields and terraces:** build `terrace.ts`: on the day a wet run reaches 3 days, a field rising 6 m a step or more loses 5 fertility a tile (`field.washed`, citing the spell); a washed field wants `terrace-drystone` parts (one stone, 20 min, Building row) on its tiles, one field at a time (`build.terraceWanted`; no stone held, `build.terraceWaits`; Leave it be, `build.terraceLeft`); all standing, `build.terraced`, and it never washes again. Terraces are not drawn yet (Slice 8).
- **Left as defaults:** the mason is not put first on terraces; a "rough plot" is one only boulders spoil (rise alone never stops a house being sited); drained ground under a field does not turn back; a refusal line is said once a setting of the law, not once a field; terraces or a levelling short of stone or builders wait with no deadline (a drain still to dig is let go if its field goes).
- **Measured, two years on picker valleys (this build):** Anvil (Work it gently) 8 washings, 2 fields terraced (one took 139 days, its soil 61 to 24 meanwhile); Smoke (Bend it) 3 washings, 3 terraced, ring widened once; Tallow (Work it gently) 3 washings, 3 terraced, ring widened 3 times; Ledger (flat) none. No drain wanted: Anvil and Tallow say `build.drainLeft` (their law), Smoke's marsh near the green is under 12 tiles. No plot levelled: at each widening no footprint inside the ring was spoiled only by boulders (the ring widens because no free footprint passes the house rules, not for rough ground); broadening "rough" is a 6F balance question.
