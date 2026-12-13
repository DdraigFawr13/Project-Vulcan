# Water and weather on screen (6F Slice 8)

Detail for Slice 8 of `docs/phases/PHASE_6F.md`. Spec form q9 and q10 (V-272) set the starting point; the mock-up round below changed q9's place for the river's state. Decision row: V-305.

## The mock-up (2026-12-13)

Round `questions-6f-s8-1` on the form inbox (https://claude.ai/artifact/3uwwnUzqDvnZWWLa2XxfAv), page https://claude.ai/artifact/1f1To1hWq31qtMhvTtEgCB. Every recommendation taken, by Morgan's 2026-12-03 "finish off phase 6 as you recommend for all". Source, pictures and run scripts: `/mnt/project-files/vulcan/6f-s8-mockup/`.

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
