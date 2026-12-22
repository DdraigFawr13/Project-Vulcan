# The play pass (Phase 8P detail)

Detail for `docs/phases/PHASE_8P.md` (V-390). What was measured, the options, and the approved decision card.

## Measured (2026-12-21, main `d157133`, before the storyteller)

One run each of 504 days, no player input after day 1, on a Node 22 container. "Harsh" sets long days, short rations, closed gates, few feasts, the stocks, old ways only, defiance to the lord and frugal hearths. Single runs, so differences in deaths or people prove nothing. Slice 1 re-measures on main, since V-388 changed how turning points are drawn.

| Check | Smoke 2, default | Smoke 2, harsh | Tallow 1, default |
| --- | --- | --- | --- |
| Pausing stops in year 1 (asks among them) | 16 (6) | 15 (5) | 4 (2) |
| Alerts in year 1 | 407 | 3,018 | 273 |
| Commonest alert | low need, 210 | a law refused again, 1,337 | low need, 121 |
| Factions formed in 504 days | 2 | 62 | 5 |
| Brawls over the laws | 0 | 15 | 0 |
| First four stranger groups, days | 113, 169, 197, 337 | the same people, same days | 169, 225, 309, 337 |

- **Arrivals:** band `strangers.ts` returns unless it is day 1 of a month.
- **Asks:** three villages asked Smoke for the same five bundles of herbs (days 113, 169, 337).
- **What works:** harsh laws made Khazheimdale "the hard town" on day 420; the player is not shown why.
- **A turning point with no stakes:** on smoke/1, played live and again in the local build, the elder Morwen became the quack on 20 Bloommonth, sold no cure in 28 days and stopped.
- **Mood:** the bar read "Content" while three of five were hurt or sick.

## Options

- **Finish Phase 8 first:** raids and dragons sooner, but more stops with no choice. Not taken.
- **Direct orders:** quick control, but drops V-015 and V-041. Not taken.
- **Play pass before raids:** taken. Each later threat ships with its own card.

## The decision card (approved)

Drawn over the real scene at 390 px. Paper card in the stop card's place: a Silkscreen kicker, a title, up to three lines of what is known, then two or three full-width iron plates, each with its name and one italic line of likely cost.

> A turning point. **Morwen turns to false cures.** She means to sell the sick cures that do nothing, for food. She is the elder, and nobody else knows. Brennwen lies sick today.

| Choice | Line on the plate | Acts through |
| --- | --- | --- |
| Have it heard at the moot | All learn of it. She may stop being elder, and will not forget it. | the valley hears a secret (new) |
| Fill the herb store | Herbs from 10 to 30, so the sick need no cures. Fewer hands for food. | herbs' stock level to Plenty |
| Say nothing | She stays the elder. The sick may pay her for nothing. | nothing; the ledger keeps that you knew |

- After a choice the card says what was decided, with Think again (until time runs) and Jump on.
- The season's chronicle opens with "What you decided" and names each result with "Because of it".
- The mock-up's results for the first two choices are sample text; the third is what the real run did.

## Limits on cards

- At most one card a week of game time, except a death or an attack; a card kind rests a season after use. Held cards become ordinary alerts.
- No card about a child's secret, and no choice that exposes, blames or sentences a child.
- A choice shows only what the player may know, and its cost is a likelihood, not a promise.

## Settled by the spec checks (2026-12-22)

Fresh-context checks and a reviewer read the spec before merge. What they found that the slices must keep:

- **A card is raised, not only stopped.** Cards come from a queue in engine state fed by their lines, whatever the player's stop settings. A dark path that begins in secret makes no stop today (`dark/MODULE.md` "secret lines are not notable"), so its card is raised from `dark.opened` itself. A held card becomes an ordinary alert, and Slice 1's limits count it.
- **Hearing a secret.** The new command adds the tale that the path's own `dark.known` rule reads, held by the grown-ups at the moot, so the valley comes to know it by its usual test. What follows (losing the elder's place, being cast out under the valley's laws) is the valley's own law, not a target the player picks. Never about a child. Slice 2's mock-up names the tale and checks each outcome an exposure can reach on a real seed.
- **When a choice acts.** A choice takes effect when time runs again; until then Think again undoes it. "Say nothing" is a choice: its row is kept, and the ledger says you knew.
- **The herbs plate.** Raising herbs to Plenty needs a gatherer, a healer and the herb months, and the quack skips only those who already had a draught (`dark/cure.ts`). Slice 2 proves the plate's effect on smoke/1; if it does not hold, the likely-cost line is reworded as a likelihood and shown to Morgan, since the card was approved as drawn.
- **Kept lines.** Card rows and the followed person hold their lines like a memory (V-177), so "why?" and a followed life do not end at "An older record".
- **Alerts and recaps.** `notable` also decides what the recaps keep (`annals/collect.ts`). Slice 1 separates what alerts from what the chronicle keeps, and checks the same seed's chronicle before and after.
- **Aims and promises.** Slice 5's mock-up names, for each promise and aim, its lever (a law, stock level, building want or ask), what keeps or breaks it, and when an aim ends. A law change that would break the promise says so before it is made.
- **Arrivals.** Slice 4's check runs on three seeds and each arrival names what drew it, so a difference is not chance alone.
- **Not taken:** building two or three cards before the gate instead of twelve. Morgan's plan has the gate test the full Slice 2.
