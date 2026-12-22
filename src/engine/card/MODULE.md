# card

Decision cards (8P, V-392).

Detail: `docs/DECISION_CARDS.md`, `docs/PLAY_PASS.md`.

- **Public API:** `index.ts`: `cardSystem` (every minute, near the end of the tick, stream `cards`; commands `chooseCard`, `hearSecret`), `openCards(world)` (the open cards, oldest first), `cardOf(world, content, row)` (a card's kicker, title, body and plates as they stand now, each plate with its lever's command; Say nothing has none).
- **Content:** `cards.json` (schema `schemas-story.ts`): `week`, `rest`, `open`, `exempt`, `first`, `level` (an ask's priority when taken up), `winter`, `feud`, `kinds` (each with `lines`, `match`, words and `plates`); events `card.*`; stop kind `cards` (Decisions, Pause).
- **Raising (`raise.ts`):** the new lines a kind answers (whatever the stop settings: a secret `dark.opened` too), only when a plate other than Say nothing would act (`plates.ts`); a kind rests `rest` days; at most one a `week` days, except the `exempt` kinds (an attack, the asks: their lines pause anyway); the `first` kinds go first in a minute's batch. Raised: `card.raised` (citing the line) and an `open` row; held: a `held` row, the line an ordinary alert. Open `open` days, it lapses.
- **Plates (`plates.ts`, `fields.ts`):** a law to a setting not in force; a stock level not in force (and the store under `under`); an open ask (`takeAsk` at `level`); an open petition (grant: `setLaw` to what it asks; stand: `letStand`); the great work's Build sheet row (`setBuild` `work`); a trouble's asked law one step on; a secret path not yet known (`hearSecret`); `paths` limits a plate to those paths, `for` gives a path its own cost line. Words are filled from the line and what the Stock sheet and Laws sheet show.
- **Answers (`act.ts`):** `chooseCard {card, plate}` keeps the plate on the row and writes `card.chosen` (Say nothing too: "you knew"), once; the page sends the lever's own command beside it. `hearSecret {path}`: `card.heard`, a `<path>-seen` story told to every other living grown-up at `dark.believe`, so dark `knowing` finds it known by its own rule.
- **Its own lines:** on the first day of `winter.month`, `card.winter` when the store will not last to the harvest at today's eating (goods `storeLasts`); `feud.days` after a feud's turning point, at `feud.hour`, its two come to blows at the tavern (inn `blows`) unless the valley holds no ale (`card.feudDry`).
- **State owned:** table `card` (kind, line, at, about, state `open` `held` `answered` `lapsed`, raised, plate, answer); state `seen`, `winter`, `feud`.
- **Invariants:** no command names a person to do a task (V-015, V-041); never a child's secret (no dark path opens for a child); draws only from `cards`.
- **Tests:** `card.test.ts` (a secret path raised with its plates; no plate names a person; the limits; heard at the moot, known by the dark rule; an answer kept once).
