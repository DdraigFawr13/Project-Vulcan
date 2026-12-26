# The eleven decision cards (Phase 8P Slice 2)

Detail for Slice 2 of `docs/phases/PHASE_8P.md`. This file holds the mock-up's measurements, the answers (V-392) and the defaults the build keeps. The card's look and the false-cures card were approved with the plan (V-390, `docs/PLAY_PASS.md`).

## Mock-up (2026-12-22)

Round `questions-p8p-s2-1` on the form inbox https://claude.ai/artifact/3uwwnUzqDvnZWWLa2XxfAv; mock-up page https://claude.ai/artifact/WFoyDS8F7mU1Uuk7bq7ii8 (ten cards drawn at 390 px over the live game, with real names and numbers). Recommendations taken as answers (Morgan 2026-12-14, "Continue with your recommendations" on mock-up rounds), q1 included: Morgan approved the reworded herbs line on the round on 2026-12-22 (V-390, PLAY_PASS "The herbs plate"); the round stays open for vetoes. Scratch runners and data: project files `vulcan/p8p-s2-mockup/`.

- **Measured (main `6391e19`, default laws, no input after day 1, year 1):** cards as the spec lists them: Smoke 2 7, Tallow 1 4, Anvil 1 3. With the answers: 8, 7 and 4. Pausing stops that carry a choice: Smoke 2 9 of 10, Tallow 1 2 of 5, Anvil 1 1 of 3; with the answers 10 of 10, 5 of 5, 2 of 3 (Anvil's third is a deep crush wound). Smoke 2 at harsh laws: 13 cards, 8 of 16 pauses with a choice (the rest wounds, fevers and deaths).
- **The herbs plate:** smoke/1 has no quack in 400 days on main (Pedr's false-gifted and schemer paths only), so the plate could not be shown there. Anvil 1's quack, Uzgoth, from 1 Harvestmonth (day 140): herbs were already 32, over Plenty, so raising them changed nothing; nobody fell sick in 112 days and no cure was sold in any run; the path ended dry on day 168. Heard at the moot (the new command, injected by hand), the valley knew it the next day (4 of 4 grown-ups).
- **Hungry winter test** (first day of Leaffall, the store against days to Highsun's harvest at that day's eating): Tallow 1 lasts about 128 days of 252 (11 days left by 1 Frostmonth), Anvil 1 78, Smoke 1 203; Smoke 2 never short.
- **Rare cards:** no feud and no tunnel fall in two years on Smoke 2, Tallow 1 and Anvil 1. The great work is chosen in year 2 (Anvil day 461, Tallow day 398). Smoke 2's 4 village asks and 5 stranger asks in two years all passed unanswered.
- **Found for the build:** a lost miner on Skafar's valley said "no candle in the store" while the store held 12 candles (`mine.lost`).

## Answers (V-392; recommendations)

- **q1 The herbs line:** the false-cures herbs plate reads "Herbs to 30. A sick one given a draught will not buy her cures. Fewer hands for food." and shows only while herbs are under Plenty (`under: plenty`). Approved by Morgan 2026-12-22; shipped with Slice 3, with {their} for her.
- **q2 Asks and turning points:** the shrine's, the lord's and a master's asks come as cards (Take it up, Say nothing), and so do turning points a law can answer: a hard season offers the law its people ask for, kin coming offers the Strangers law, the lord's hard year offers the Lord law. No new kind of card. Done when: year 1 at default laws gives 6 to 12 cards on smoke/2 and tallow/1 (was 8 to 12).
- **q3 Festering wound:** no card; it stays a stop as today. Twelve kinds become eleven: nothing the valley does changes a fever's course, and a fresh wound is already dressed with herbs when there are any.

What each card offers was widened by `docs/HARDER_CHOICES.md` (V-430).

## Defaults (the round's veto list; blank means each stands)

- A hungry winter: first day of Leaffall, once a year, when the store will not last to the harvest at today's eating. Short rations, or close the gate (Strangers law to Closed).
- A food card or an attack goes before any other card that day; an attack is never held by the one-a-week limit.
- Petitions on the same day are one card, the first; the others stay alerts.
- A stranger turned away: the card carries their ask to stay a season.
- A mine fall: only after a fall where the tunnel stood unpropped, offering wood to Plenty for props. A miner lost in the dark stays an alert.
- A grave sickness: the Sickness law to Sick-house; "Fill the herb store" only while herbs are under Some (12).
- An attack: keep arms (Militia law to The willing), or say nothing. No spears plate: spears are made only once a militia stands.
- A feud: Ale to None, or say nothing. Its 14-day act is new to the build.
- The great work: a card when the moot chooses it and when it is warned it will be given up: first on the Build sheet, last, or say nothing.
- A dream and a village's ask: take it up, or say nothing (letting it pass and saying nothing are the same). A dream's take-up sets 20 stone apart for him to dress.
- A petition: grant it, let the law stand, or say nothing; say nothing counts as ignoring them after a week (standing −6, against −3 for a no and +6 for a yes).
- "Close the gate" reads "When the valley is split over a stranger, they are turned away".

## Build (8P Slice 2, V-394)

- **Where:** engine `src/engine/card/` (content `cards.json`, events `card.*`, stop kind Decisions, default Pause); the card on screen is `src/ui/decision.ts`, held by the time bar in the stop card's place.
- **Measured (year 1, default laws, headless answers take the first plate that acts):** Smoke 2 11 cards, 11 of 15 pauses carry a choice (73%); Tallow 1 10 cards, 10 of 10 (100%). Before the review fixes: 11 and 69% (accepted then, noted for the balance pass), 9 and 100%. Before asks skipped the week limit: 7 cards and 44%; with asks also skipping the kind's rest: 15 cards (over 12).
- **Defaults the build added (vetoable, V-394):** cards have their own stop kind, Decisions (Pause); the card rises on the same minute as its line; an open card lapses after a day; any card rises only when a plate other than Say nothing would act; a law plate never loosens a law (`from`); attacks and the asks (a dream, a village, a stranger turned away, the shrine's, the lord's and a master's) skip the one-a-week limit, since their lines pause anyway, but every kind rests 84 days; a feud acts at 20:00 on its 14th day, as blows at the tavern unless it has none to pour or none stands (V-428: the Stock count alone had let them fight at a dry one); kin coming offers Strangers to Open; a hard season or the lord's hard year offers its law one step; an ask taken up goes in at priority 2; the great work's plates are first (1) or last (4) on the Build sheet; running time with the card up or folded, and no choice made, is Say nothing (V-406: ✕ or opening a page folds the card to a line in the bar, choice kept).
- **Herbs line:** the reworded line (q1, approved 2026-12-22) shipped with Slice 3; the plate name stays "Fill the herb store".
- **Fixed with it:** a lost miner's light check reads the Stock sheet's count (`haveOf`), so "no candle in the store" no longer shows while candles lie at the bench or in homes.
