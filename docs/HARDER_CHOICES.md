# Harder choices on the cards (Phase 8P, after the review)

The design for finding 9 of `docs/PHASE_8P_REVIEW.md`: 10 of 15 kinds of decision card offer one act or "Say nothing", and an ask never says what it costs. V-427 asks that every card gets a second real option or a stated price. **Decided (V-429); built (V-430, V-431).**

Round `questions-8p-choices-1` on the form inbox https://claude.ai/artifact/3uwwnUzqDvnZWWLa2XxfAv; mock-up page https://claude.ai/artifact/V19vMjm5FtoZLQuuJdrxDU. Runners, data and pictures: project files `vulcan/p8p-choices-mockup/`.

## Answers (V-429)

Morgan, 2026-12-26: "Continue as recommended"; no veto. The round is closed.

- **q1** Half of a countable ask may be given: less regard (start at a third, then tune), no gift back.
- **q2** A law act names who would go along, up to three and then a count, worded as a guess.
- **q3** A backed dream's goods leave the store for the dreamer's own work.
- **q4** Grief and fear of the wild get cards.
- **q5** The firewood and herb aims go; the spring aim "The store never runs empty before the harvest" comes.

## What each card offers

Every act is an existing lever (V-041) unless marked **new**. At most two acts and Say nothing.

| Card | First act (today) | Second act |
| --- | --- | --- |
| `village` | give all | **new:** give half |
| `ask`, a countable good | give all | **new:** give half |
| `village` or `ask`, one thing (an axe, a blade), or a master's bed and food | take it up | none: price only |
| `ask` from the lord | take it up | Lord to Defiant |
| `attack` | Militia to The willing | Militia to Every able |
| `turned` | a bed for a season | Strangers to Open door |
| `feud` | Ale to None | Punishment to A fine, from None or Extra work only |
| `path`: drunkard, gambler | heard at the moot | Ale to None |
| `path`: light-fingered | heard | Punishment to A fine, from None or Extra work only |
| `path`: necromancer | heard | Dead law to Burn (ends the path) |
| `path`: prophet | heard | Strange ways one step harder: Watch (the cult meets by night), then Drive out (a known cult's prophet is cast out) |
| `path`: quack | heard | Herbs to Plenty (as now) |
| `path`: schemer, slanderer, miser, coward, witch-hunter, zealot, fey-touched | heard | none: price only |
| `hard`: hunger | Feasts to Few | Strangers to Closed |
| `hard`: the cold | Hearths to Roaring | Firewood to Plenty |
| `hard`: theft | Punishment one step harder | Ale to None |
| `lord` | Lord law one step toward those who object | Lord to Defiant, when the first act is not that already |
| `kin` | Strangers to Open door | Strangers to Closed |
| `mine`, `dream` | as now | none: price only |
| **new** `hard`: grief | Feasts to Many | Work hours to Short days |
| **new** `hard`: fear of the wild | Militia to The willing | Militia to Every able |

- An act whose lever already stands there is not shown, so some cards still come with one act and its price.
- Paths with no `<path>-seen` tale raise no card and are left so (grave-robber, avenger, bully, rival, strange one, false Gifted, burnt-out, bargain-witch, weather-caller, hungry stone).
- **These failed the test and must not come back:** "Defences first" on the attack card (with no Militia law that build row builds nothing) and "Houses first" on the kin card (nothing happens until they arrive); Strange ways to Watch for any path but the prophet's (nothing else reads it before a witch is named); a card for the uncanny (its `unease` comes from the wild, and no law touches it).
- The `turned` card's second act does not help the one at the gate, and says so: Open door settles only a split vote.
- Floods, the dark below and the uncanny raise no card: no law answers them.

## Prices

- Each act states its cost from the valley's numbers that day: "15 of our 22 firewood", the days of food left, or who would go along with a law.
- Names come from `weigh()`: up to three, then a count. It is a guess: on Smoke 2 three were named for The willing and five kept arms an hour later. Count only those `inMilitia` could take (no down or wounded), and show no names on Strangers acts, which are answered only when a stranger divides the valley.
- Village asks grow to a third of what is held (a fifth of food), never less than the ask today.
- Half (rounded up) earns about a third of the full regard, sends no gift back, and is not a refusal.
- **New:** a backed dream's goods leave the store for the dreamer's own work; today `giveBack` lays them out for all, so backing costs nothing.

## Jump ahead over an open card

At 390 px the open card covers most of the jump tray, because `fold('tray')` leaves the card open. Opening Jump ahead folds the card to its line; the choice on it is kept.

## Measured (main `3d93556`, default laws, 505 days)

| | Smoke 2 | Tallow 1 | Anvil 1 |
| --- | --- | --- | --- |
| Cards, saying nothing | 14 | 17 | 15 |
| with two acts today | 5 | 5 | 4 |
| with two acts in this design | 12 | 14 | 10 |
| price only | 2 | 3 | 5 |
| Say nothing: living / died | 9 / 2 | 8 / 1 | 15 / 0 |
| First act, asks as now: living / died | 8 / 0 | 8 / 1 | 11 / 1 |
| First act, larger asks: living / died | 8 / 0 | 8 / 1 | 9 / 2 |
| Second act, larger asks: living / died | 7 / 1 | 6 / 0 | 17 / 0 |

- Single runs, not averages. "Second act" halved the goods at full regard, stayed silent on price-only cards and never drove out a cult. One run per cell.
- Grief once (Smoke 2, day 252) and fear of the wild once (Tallow 1, day 239).
- **Aims.** Firewood at 36 a head and herbs at 12 were met in 2 days and 3 to 5 days on all three. A spring aim for logs (40 a head) was met in 2 to 3 days; stone (20 a head) in 2 to 3, and never on Anvil 1, whose stone stayed at 35.
- **Chosen (q5):** drop both, and add a spring aim "The store never runs empty before the harvest" (Rations to Short, Strangers to Closed), offered under 28 days of food. Days with an empty store in the second spring: 0, 0, 20 without; 0, 0, 1 with. On short rations everyone went hungry (8 of 8, 6 of 6, 12 of 12).
- **Tried and left out:** "Nobody sleeps cold this winter": with Hearths Roaring and Firewood at Plenty 7 of 9 (Smoke 2) and 5 of 6 (Tallow 1) were cold.
- A fresh reviewer found 23 points before the round; all that held were fixed. The largest: the first hunger table missed "today's share is eaten".

## For the build

- Two parts, in order: **engine** (second acts in `cards.json`, half, dream goods, the two `hard` cards, bigger village asks, the aims, who would go along) and **screen** (prices and names on the plates, Jump ahead folding the card, browser checks at 390 px).
- Not measured yet, so measure in the engine part: half at a third of the regard, bigger asks with that regard, driving out a cult, and the aim's 28-day bar.

- The tallies cost one `weigh()` per living grown-up per act, on the card's raise and when it is opened again.
- The second acts are content (`cards.json` plates by path or trouble); half and used-up dreams are the only new rules. Content changes, so older saves will not open.
- Test: each card kind has two acts or a price; half leaves the asker at a lower regard than all and above a pass; a backed dream leaves the store lower.

## Build, engine (V-430)

Rules in `src/engine/card/` (`price.ts`, `plates.ts`) and `src/engine/asks/` (`levers.ts` `half`); content in `cards.json`, `asks.json`, `purpose.json`. Saves from before do not open.

| 505 days, one run a cell | Smoke 2 | Tallow 1 | Anvil 1 |
| --- | --- | --- | --- |
| Cards with two acts, saying nothing (design) | 11 of 13 (12) | 14 of 18 (14) | 10 of 15 (10) |
| One act and its price (design) | 2 (2) | 4 (3) | 5 (5) |
| Say nothing: living / died | 10 / 1 | 6 / 4 | 15 / 0 |
| First act: living / died | 8 / 0 | 8 / 1 | 11 / 0 |
| Second act, else silence: living / died | 9 / 0 | 3 / 1 | 15 / 0 |

- **Half:** +3 regard against +10 for all and −5 for letting it pass (from 50). After a year and a half: 60 to 70 giving all, 53 to 56 giving half, 40 to 45 saying nothing. Kept at 3.
- **Bigger asks** (a third of what is held, a fifth of food) emptied no store: with every ask given, no valley had a day without food.
- **The aim's 28-day bar:** six valleys' second springs, each played with and without the aim. Three began under 28 days (0, 12 and 19) and three above it (55, 62 and 79); none of those above ran out, so the bar stays. **The design's gain did not show again:** where it was offered, no valley had an empty day either way, and everyone went hungry for it (6, 7 and 12 people against 2, 4 and 12). It was met on 12 and 19 days. On Anvil 1, begun with less than a day of food, the store ran out twice with or without it, so the aim is no longer offered under a day of food.
- **Aims on offer** at each season's turn of year 1 and the next spring, default laws: two or three each time on all three valleys. With a promise made, Smoke 2's first summer had one.
- The aim is called "The store never runs empty this spring": it is judged on spring's last day, and the harvest is two months later.
- **Driving out a cult:** never came up in the nine runs. A test (`dark/shadow.test.ts`) shows the prophet of a known cult cast out at the next moot, and their followers back at their old faith.
- **A feud's blows were never punished:** nothing charged anyone for a tavern brawl, so "Fine brawlers" did nothing. A feud's blows are now heard at the moot like any other, where the Punishment law punishes them; other tavern brawls still are not.
- A half given stays half: an ask let pass after it is taken up again for that half.
- Three fresh reviews found 32 points; the ones that held are fixed. The largest: every ale choice said 0 cups were held.

## Build, screen (V-431)

- Opening Jump ahead folds an open card to its line, its choice kept (`src/ui/timebar.ts` `fold`). Closing the tray leaves the line; a jump sends the choice.
- A card with the longest prices and names the game makes fits 390 by 844 px with every choice in sight (`tests/browser/cardjump.spec.ts`).
