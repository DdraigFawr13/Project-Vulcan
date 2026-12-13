# Rivers that move (6F Slice 7)

Detail for Slice 7 of `docs/phases/PHASE_6F.md`, moved out of `docs/WATER_AND_WEATHER.md` to keep reading lists under cap. Spec form q7 (V-272): turning the river is one of 6U's big-work kinds (`docs/BIG_WORKS.md`).

## The design

- **Owns:** great floods; the river's bank taken and sand left at a great flood (river tiles moved by map `setTile`, with the flood's line); a bend cut across by a great flood, the stretch cut off a still pond (lake tile kind); the turned river as a big-work kind; the trouble `river`.
- **Reads:** the river's level, banks and corridor (weather `river.ts`, `corridor.ts`), the remembered flood line (weather state `line`), the land law, 6U's big works, troubles and moot.
- **Gives:** a building, field tile or mill wheel the river takes or strands has a line naming the flood; a turned river finished moves the river away from the homes; one left unfed is a ruin.
- **Lever reused:** the Build sheet's Big work row (6U Slice 7). Nobody picks a bend, a tile or a stretch of river.
- **Fact home:** the river's tiles in the map; each change in its line (`map.tileCauses`).
- **Fails:** a turned river with no low ground beyond the homes gets `bigwork.noGround` and is dropped like any work; unfed `abandon` days, a ruin (6U).
- **Test:** after any change the river still reaches the map's edge or a lake (map `checks.ts`); a change that would break that does not happen.

## Mock-up answers (2026-12-13, V-304)

Form: round `questions-6f-s7-1` on the form inbox https://claude.ai/artifact/3uwwnUzqDvnZWWLa2XxfAv; mock-up page https://claude.ai/artifact/8LTEKx5RxyZDEarxUyrJqQ. Every recommendation, by Morgan's 2026-12-03 "finish off phase 6 as you recommend for all". Source and scripts: `/mnt/project-files/vulcan/6f-s7-mockup/`.

- **Today (measured, main `fc5766d`, 20 years of weather only, six valleys):** floods Smoke 66, Tallow 18, Anvil 9, Crow 7, Glen 1, Ledger 0. Highest over the banks (bank 210 cm): Smoke 0.87 m, Anvil 0.66 m, Tallow 0.57 m, Crow 0.52 m. A bend a flood could cut (a strip at most 12 tiles wide that the flood covers, skipping at least 10 tiles of river; distances along the river from where it leaves the map): **0 in 20 years on all six**. Generated rivers wind gently and split round islands; no tight loops. Bends a dug cut could take (ground up to 3 m over the river, 30 tiles across): none within 40 tiles of any green.
- **Buildings by the river (first colony year, Ledger two):** within 3 tiles of the river Anvil 2 of 7, Smoke 4 of 11, Tallow 2 of 9, Ledger 5 of 9. At its great flood Smoke's water reaches 5 buildings (0.73 m), Anvil's 1 (0.66 m), Tallow's 0 (0.57 m).
- **q1 Creeping banks.** A great flood takes the low bank (a tile) on the outside of each bend it covers and leaves sand on the inside, so the river creeps; a bend narrowed to a strip is cut by a later great flood (the spec's cut-off kept). Estimate per great flood within 30 tiles of the green: Anvil 6 bank tiles, Smoke 2, Tallow 7 (outside of a bend: 13+ of the 25 tiles round it are river; low: corridor height under the flood).
- **q2 The river moved.** A finished turned river: a dam above the homes and a new bed dug on low ground beyond them, joining the river above and below; the old stretch by the homes lies still as a long pond. No low ground: no-ground line, dropped.
- **q3 A new trouble, the river.** Felt for a season (a new memory, 84 days, estimate) by those whose home, field or store the water reached or whose mill stood stranded; it asks no law; the turned river is offered for it at the moot under Bend it only, by voices like every work. Today's `flood` memory (14 days) never reaches the 28-day `felt` bar. Land law at the start: Anvil, Smoke, Ledger Bend it (Dvergar, Ushani), Tallow Gently (Skarn, no custom).
- **q4 Size.** Twice a usual great work, three stages: the new bed, the dam, letting the river in (new parts). Today's works finish in 46 to 132 days; twice is about 3 to 9 months (estimate).
- **Defaults:** a great flood rises at least 0.5 m over the banks and higher than any flood the valley has seen (Smoke years 3, 3, 9, 17; Anvil 13; Tallow 6; Crow 10; Ledger and Glen none); at most one tile of bank in each place; nobody is inside when a building's ground goes, the building is lost with a line; a field loses only the tiles taken; a mill whose wheel's water goes still or to sand stands with a line, and a new mill is wanted as today; a bridge over a stilled stretch stays; a cut-off stretch stays a pond (silting to marsh Later); a half-dug bed left unfed is a ruin, a dry ditch, chosen again later.
- **Estimate:** the turned river is offered in Smoke from year 4 and Anvil after year 13, each waiting its turn behind other great works (one at a time, a year apart); never in Tallow (Gently) or Ledger (no floods).
- **For the builder:** the corridor is cached per map as never changing (`corridor.ts`); a moved river must drop that cache. Necks and bend tests: `necks.py`, `creep.py` in the source folder.
