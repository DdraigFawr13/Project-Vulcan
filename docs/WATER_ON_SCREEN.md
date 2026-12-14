# Water and weather on screen (6F Slice 8)

Detail for Slice 8 of `docs/phases/PHASE_6F.md`. Spec form q9 and q10 (V-272) set the starting point; the mock-up round below changed q9's place for the river's state. Decision row: V-306.

## The mock-up (2026-12-13)

Round `questions-6f-s8-1` on the form inbox (https://claude.ai/artifact/3uwwnUzqDvnZWWLa2XxfAv), page https://claude.ai/artifact/1f1To1hWq31qtMhvTtEgCB. Morgan answered every question with the recommendation on 2026-12-13, with no vetoes or notes. Source, pictures and run scripts: `/mnt/project-files/vulcan/6f-s8-mockup/`.

Measured on main `3f172ed`, one full colony per picker valley, time-boxed (Anvil 4 years, Smoke 2, Tallow 3, Ledger 4):

| Valley | River 0.7 m+ up | Spate, flood or warning | Floods | Biggest | Works at the end |
| --- | --- | --- | --- | --- | --- |
| Anvil | 51% of days | 24% | 0 | - | 2 ditches, 4 fields terraced |
| Smoke | 48% | 18% | 1 | 1,666 tiles, 4 of 18 buildings touched | 2 ditches, 4 flood banks, 3 terraced |
| Tallow | 51% | 26% | 6 | 856 tiles, no building | 1 leat, 5 terraced |
| Ledger | 32% | 10% | 0 | - | 3 ditches |

No stone bridge built and no marsh drained in these runs. PixelLab balance read 2026-12-13: 120 generations.

## What the build makes (answers)

- **q1 The river plate.** An iron plate in the top bar's gap between the speed buttons and Ledger reads Spate (too deep to wade), Flood (over its banks) or Storm (a sky warning stands until the storm hour); none when the river is only high. Tap opens the River sheet; ember while it is open, like Ledger. This replaces q9's "river state in the weather words": the clock line is full at 390 px.
- **The River sheet** (read-only, opens while paused): now (state and height), crossing, rain (wet days in the last `river.days`), when it is wadeable again; the last 30 days as bars with lines at `spate` and `bank`; highest flood (height, day, tiles) and who still remembers its line; works on the river (fords, bridges, flood banks, ditches); the sky's warning; the newest river line with why?. Tapping the clock line's weather words opens it too.
- **q2 Flood water.** Tiles under `map.wet` (not river tiles) draw see-through muddy water over their own picture, so fields and homes under it still show, with a pale edge where it meets dry ground. Silt draws slightly darker ground for its years. The whole-valley map colours flooded land pale blue.
- **q3 The flood line.** A faint dotted wrack line on the edge of the highest flood's tiles, drawn while anyone who saw that flood still lives in the valley.
- **Tile pages.** A flooded tile: depth, since when, that it drains when the river falls, highest flood here, silt to come, walking pace. Each work (ditch, drain, leat, flood bank, terrace, stone bridge, adit): who dug or built it, when, the line that wanted it, its state (silted, choked, broken).
- **Pictures** (sheet rows and names: `docs/ART.md`). Ditch dug, silted (mud in the water) and choked (reeds); flood bank, and broken (a gap); stone bridge; terrace; adit mouth; drained marsh is plain ground, a turned river's old stretch still water. Stand-ins are script-drawn joined sets.
- **q4 PixelLab.** Two batches of `generate-image-v2` on the palette (10 generations, 64 candidates each): the terrace wall and the flood bank, the works the runs built most; scripts draw their ends, corners and every other piece. Within V-272 q10's cap of 20.
- **Levers:** none. Done when (spec): every new row works while paused; `npm run test:browser` passes with the new checks in their own spec.

## Part 1 built (2026-12-13, V-308)

Built before Slices 6 and 7 finish (adit mouths and the turned river need them), so the slice is cut in two: part 1 is the river and floods; part 2 is the works' pictures and tile pages, the PixelLab pass, adit mouths and the turned river.

- **Engine:** `weather/riverlog.ts` keeps the last `seasons.river.shown` midnight levels in the weather's state (`seen0` to `seen5`, five 10-bit levels each, cm capped at 1,023) and answers `riverDays` and `dryDaysToWade` (the river's own `keep`, no rain). `river.ts` `surge` is test mode's `raiseRiver` (`TEST_TOOLS`). Silt fading raises its chunks. `map/tiles.ts` chunks carry `flood` (1 water on dry seen ground, 2 silt). Build `floodseen.ts`: `floodWitnesses` (the highest remembered flood and how many living grown-ups hold it) and `floodEdge` (the corridor ground under it, with the sides that face higher ground: the same ground siting keeps off).
- **Worker:** `riverview.ts` (`RiverView` in `protocol-land.ts`, in every snapshot; its `floodLine` only when it changes), `floodtile.ts` (the tile page's `flood` rows).
- **Screen:** the plate in `hud.ts` (before Ledger, hidden when the river is only high; pressed while the sheet is open), the weather words as a `skyword` button, `ui/riversheet.ts` (opened through `townsheet.ts`), styles in `hearth-colony.css`; `render/flood.ts` (three window layers at depth 4.5 to 4.6), the overview's pale blue (`overview-colours.ts`); art by `tools/draw-flood.mjs`.
- **Checks:** `src/worker/riverview.test.ts`, `src/render/overview-colours.test.ts`, `tests/browser/river.spec.ts`.


## Part 2 built (2026-12-14, V-314)

- **Map:** the worker's `landworks.ts` lists `goods.landworks` by `tiles-world` frame, drawn by `render/fields.ts` just over the fields (depth 3.5): a ditch's dug tiles as `ditch.<dug|silted|choked>.<mask>`, joined to ditches and any water beside them (the silted run is its last `silt` tiles; unfed, it is choked); a broken bank's fallen stretch as `bank.broken`; a driven adit's mouth as `adit.mouth.<side>`, opening to its lowest neighbour. Built parts of kind `road` draw joined to the same part beside them (`render/build.ts`, `<art>.<mask>` when the sheet has it): flood bank, terrace, a turned river's dam. Bridge, levelling and sluice are one frame each. A turned river's bed and its old stretch (a pond) are the map's own water.
- **Tile pages:** `landwork` rows (`tilepanel.ts` under the flood rows): a ditch, drain or leat (where to, from what water), dug when and by whom or how far along, its state, the line that wanted it; a standing or broken flood bank, terrace, levelling, stone bridge, river bed, dam or sluice, built when and by whom, the line that wanted it; an adit, its level and why. A plan's own page still says it is planned.
- **Art:** stand-ins by `tools/draw-waterworks.mjs`; the terrace wall and flood bank are PixelLab finals (2 batches, 20 generations, 100 left 2026-12-14), cut into joined frames by the project files' `vulcan/6f-s8-art2/final.py`; a scene of them beside their neighbours there (`scene-3x.png`).
- **Checks:** `src/worker/landworks.test.ts` (frames, states, joins, rows, every frame in the packed sheets); `tests/browser/waterworks.spec.ts` (test mode's Plan flood bank and Plan terrace draw and page while paused).
