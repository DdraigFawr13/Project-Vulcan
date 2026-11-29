# cell

The hermit's cell (6E Slice 4, V-262): a loner lives alone in a cell past the town.

- **Detail:** `docs/FAITHS_SHADOW.md` (V-262 q1 A, carried from V-187).
- **Public API:** `index.ts`: `cellSystem` (in `SYSTEMS` after outlaw, hourly, no RNG), `CELL_TABLES`, `cellsOf(world)`, `buildCell(ctx, cell, person)` (people `cell.ts`, a minute's work). Entity `dark.ts` reads the table as data: `cellOf(world, person)` (the cell chosen or lived in), `inCell(world, p)` (at their built cell), for needs (asleep there: a bed's rest and warmth), build `homeless` (never counted) and calling `bar.ts` (test `cell`).
- **Content:** `callings.json` `dark.cell` (`traits`, `misery`, `losses`, `past`, `trees`, `near`, `water`, `apart`, `minutes`, `home` the path ending that brings them back, `ways` the Strange ways start by magic); events `cell.chosen`, `cell.built`, `cell.left`; annals `cell.built`.
- **Who goes (`system.ts`, daily at callings.json `hour`):** a grown-up holding one of `traits` (solitary, melancholic), with no living spouse and no cell before, after `misery` days low in spirits (defy `misery`) or a fresh memory in `losses` about a spouse, parent or child: `cell.chosen`, citing the loss (else their arrival), at build `siteApart` with `reach` the town ring plus `past`, `trees` within `near`, water within `water`, `apart` tiles from another cell, reachable from the green (no spot: a look again after `misery` days). Once a life.
- **Building and living (people `cell.ts`):** in free time, before other leisure, they walk out and build (`relax` there), `minutes` of it: `cell.built`. Built, they sleep there (people `goToBed`), keeping any bed they had in town; they still eat, work and drink in town.
- **Leaving:** daily, dead or gone (no line), wed (`cell.left` "to live with …"), or brought home (their dark path ended `home`, the strange one): `cell.left`. The cell stands empty (its row `ended`).
- **State owned:** table `cell` (person, x, y, where, line, why, work, built, since, ended).
- **Invariants:** no child goes, nor a parent of a young child; no RNG; whole numbers; nobody is told to go (V-041).
- **Tests:** `cell.test.ts` (a loner goes after a loss, past the ring, cites it, builds, sleeps there and is not homeless, never a child; the strange one opens on a cell and names a secret path to someone by; the Strange ways law starts at Watch for a wary people and its answers weigh the people's magic).
