# dragon

A dragon near the valley (P8 Slice 9).

From the world's record (V-439). Content `dragon.json`; tempers from `dragons.json`.

- `book.ts`: `init` makes the one `dragon` row from region `dragonNear` (none in range: no row, ever) and its lines `dragon.record` and `dragon.near`. Hourly it wakes, sleeps and dies by the record; passes once far off the first autumn. `visitDue`: the booked day, by day, no quiet spell, past the breather. A visit takes the story clock through `bookThreat`; it is no kind to draw, so other valleys' odds stand.
- `visit.ts`: `flyIn` from its lair's edge, `land` (line `dragon.came`, the visit's stop, the card when `ask` is `1`), `act` after `stay` or `carry` minutes, home over the edge.
- `price.ts`: its price from the day's store and herd, kept on the row at landing; who would carry it (`unwilling` traits refuse); what it takes unpaid (never fine things). An empty roof burns through blaze `dragonFire`.
- `bounty.ts`: 40 carvings set apart, a hunter from the nearest place (`master` is the noun, a guest with no end), who goes home when it is settled; the price is theirs only if it is hurt or killed.
- `meet.ts`: the hunter's fight through herding `fightRaiders` (`scales`, `sworn`). Hurt, killed, driven off by magic, or it wins: `dragon.stays` raises the card.
- **Commands:** `layPrice`, `setPrice` (the card's plates); `showDragon`, test mode only.
- **State:** tables `dragon` (state `asleep`, `away`, `sky`, `in`, `off`, `dead`), `bounty`.
- **Tests:** `dragon.test.ts`.
