# market

Trade before coin (6D, V-257): carts swap spare goods on the green.

- **Public API:** `index.ts`: `marketSystem` (hourly, no RNG).
- **Content:** `town.json` `market`: `pedlar` (`come` days by month name and day, `hour`, `waits` hours on the green, `reach` days, `year` days of eating food keeps, `bring` of a ware none is held of, `load` the most worth a cart leaves, `tool` the ingots an ask for a tool wants, `road` and `from` words, `short`/`none`/`little` why it went on), `values` (a stock good's or ware's worth), `wares` (by the neighbour's world `kind`; the last, with no kinds, comes from down the road).
- **The carts (`cart.ts`):** on each `come` day at `hour`, a cart comes from the neighbours (region `neighboursOf`) within `reach` days in turn, nearest first (state `carts` counts them), with its kind's wares; a valley with no neighbour that near gets one cart a year, on the first `come` day, from down the road.
- **The swap (`swap.ts`):** spares are each stock good (work `stock`) held over its level (`wantOf`; food: over a year's eating for everyone living, `strangers.draw.eat`), no more than lies free in the store (goods `storeCounts`). Wants are its wares the valley is short of: under a stock level the ware counts towards, else none held (`bring`), or a live ask's good, or `tool` ingots for an ask for a tool; at most a stack. `strike` leaves wares up to the smaller of the spares' worth, the wants' and `load`, in the cart's order, and takes spares the most worth first, rounded up. Taken goods leave the store (goods `fromStore`); left wares lie on the green (build `greenOf`) for the haulers. Nobody is sent, nobody picks a swap (V-041): the stock levels decide.
- **Events:** `market.cart` (from, took, left, what the store held and keeps), citing the stock levels' lines; `market.cartWent` (its wares and why: nothing above the levels, short of nothing it carries, or too little for anything).
- **State owned:** table `cart` (place, kind, line, until: the tick it leaves the green; the last 8 kept); state `carts`.
- **Invariants:** a swap never takes a good below its stock level (food below a year's eating); a cart never leaves more worth than it takes.
- **Tests:** `market.test.ts` (a swap only above the levels, both sides named; a cart going on when nothing lies above).
