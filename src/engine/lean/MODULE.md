# lean

Valley leans (6U, V-276).

- **Public API:** `index.ts`: `leanSystem` (daily); `leanTally(world, key, n)` (fleeces shorn, flock; logs and stone carted, market); `fishCaught(world, tile, n)` and `fishShare(world, tile)` (fishing, herding and pastime); `carryWord(ctx, line, by)` (a cart, market; the reeve, lord); `buyersOf` (market's buyer carts); `leanAsk(ctx)` (the lord's ask); `knownFor(world, content)` (the top bar); `knownLeans`.
- **Content:** `leans.json`: each kind's `opens` (lake tiles, a flock, standing trees or rock tiles within `reach` of the green, at least `least`), `known` (the tally and its year's bar), `work` (the small work place, its ground, `quick` per cent off its `jobs`), `trade`, `ask`, `buys`, `fails`; `lake`, `season`, `goneAfter`, `buyer` days.
- **Opening (`system.ts`, `land.ts`):** monthly, each kind with no row whose land passes `least` opens (`lean.opened`, naming the land, citing the settling or the flock).
- **Known (`tally.ts`):** each year's tally (`made:<item>`, `sold:<good>`) past `bar` makes a lean due; the next cart or the reeve's visit carries the word (`lean.known`, citing it). Past `keep` known, the other one furthest under its bar is forgotten (`lean.forgotten`) and its tally starts again. Known draws a buyer cart on each `buyer.come` day (market `buyers.ts`), a tradesman of `trade.kind` with its skill (band `strangers.ts`, by the Strangers law), the lord's yearly ask beside his own (lord `asks.ts`) and the word in the top bar.
- **Work places (`works.ts`):** from the Hamlet, each lean held and not failing plans (looked for again monthly) its furniture piece by its ground (build `planWork`, Houses row); built, state `quick:<job>` takes `quick` per cent off those jobs' minutes (band `scaled`).
- **Failing (`fail.ts`):** fish when the lakes near are under `lake.out` per cent at `lake.years` springs running (each spring lakes regain `lake.spring` per cent); wool under its flock line `season` days; timber under `third` per cent of its trees; stone never. `lean.failing` names the cause; back over, `lean.recovered`; `goneAfter` days failing, `lean.gone` for good (turning to another lean is part 2).
- **State owned:** tables `lean` and `lake`; state tallies, `quick:<job>`, `lakes`.
- **Invariants:** no RNG; reads build, flock, town as data; a lean never opens without its land.
- **Tests:** `lean.test.ts`: opens only from land, naming it; known citing the cart; the lord asks once a year; a lake gives fewer fish as it empties; fished out two springs fails naming why, gone a year later.
