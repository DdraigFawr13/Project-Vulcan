# What came of it (Phase 8P Slice 3)

Detail for Slice 3 of `docs/phases/PHASE_8P.md`. This file holds the mock-up's measurements, the answers (V-395) and the defaults the build keeps.

## Mock-up (2026-12-22)

Round `questions-p8p-s3-1` on the form inbox https://claude.ai/artifact/3uwwnUzqDvnZWWLa2XxfAv; mock-up page https://claude.ai/artifact/D7nmtyDukwn61gqVZEHCqB (a ledger line with its "why?" chain, the autumn chronicle and the Rations law, drawn at 390 px over the live game with real Smoke 2 lines). Recommendations taken as answers (Morgan 2026-12-14, "Continue with your recommendations" on mock-up rounds); the round stays open for vetoes. Scratch runners and data: project files `vulcan/p8p-s3-mockup/`.

- **Measured (main `6117ccc`, default laws, 420 days, every card answered with its first plate that acts):** year-1 choices other than Say nothing: Smoke 2 11, Tallow 1 10, Anvil 1 7; Smoke 2 at harsh laws 9. A result is a line that follows from the choice and is not the change itself, a person's answer, talk, a telling, a mood or standing.
- **Today none reaches the choice:** the page sends the lever's command and `chooseCard` as two orders (`src/ui/decision.ts` lines 69-74), so `law.set` cites `command.applied` and `card.chosen` cites the card; no result's "why?" reaches the choice.
- **With the lever's line citing the choice:** results by the end of the next season on 7 of 11 (64%), 7 of 10 (70%), 6 of 7 (86%); harsh 8 of 9. With the valley knowing a heard secret also cited: 9, 8, 6 and 9.
- **Reach:** followed through every line, Short rations on Smoke 2 (1 Leaffall) caused 201 results by the end of winter (tellings and moods not counted), among them a prophet twelve steps on; stopped at talk, tellings, moods, standing and other laws' changes, 80 (25 full plates taken, the Lean Table, 12 slow-work lines, 8 protest moots, 2 thefts, both caught). Tallow 1 141 or 127, Anvil 1 34 or 34.
- **Say nothing (estimate, from the same runs):** the event itself led on to something by the next season's end on 7 of 11, 5 of 10 and 3 of 7 cards.
- **Laws, year 1, Smoke 2 (stopped as above):** Rations at Short rations 25 full plates, the Lean Table's ask (made, then heard at the moot), 2 thefts; Sickness at Sick-house 5 sent to the sick-house, a lean-to built, a faction against it. Tallow 1 Lord law at Loyal (set by the reeve) 20 protest moots.
- **Nothing to show in time:** a backed dream (2 of 2: the ask is taken up, no stone set apart within two seasons); Tallow 1's feud, "brew no more ale" (the feud's day cites the feud, not the stock line); the shrine's fine blade on Tallow 1. A secret heard at the moot was known the next day in 8 of 11 hearings, but `dark.known` cites the newest sign's story, so in 4 the line does not reach the hearing.
- **Found for the build:** a moot line cites every grievance heard there, so it is counted for each law; count it only for the law it names (the 80 above holds 2 such lines for other laws).
- **Found for Slice 4:** on harsh laws the Strangers law at Closed was cited by no line in a year; a stranger turned away does not name the law.

## Answers (V-395; recommendations)

- **q1 Which lines name the choice:** the first line of each kind that follows from it (the first refusal, the first faction against it, the first one sent to the sick-house), with "Because you chose <plate> on <date>." in italics after the line; the rest reach it by "why?".
- **q2 Reach:** a result follows what people did about the choice; talk, tellings, moods and standing, and another law's change, do not carry it on.
- **q3 Say nothing:** listed in "What you decided", with what followed from the event itself.
- **q4 Laws sheet:** inside the opened law, under who set it and when, up to three counted results, each with its "why?"; the folded rows stay as they are.

## Defaults (the round's veto list; blank means each stands)

- The line a choice makes (the law changed, the ask taken up, the stock level set, the secret heard) cites `card.chosen`, so "why?" walks from any result to the card and the event that raised it.
- A choice with no result yet reads "Nothing has come of it yet".
- A choice shows again in the next season's chronicle under "Still coming of earlier choices" only if something new came of it, then stops.
- The year's chronicle opens with every choice of the year, one line each with its weightiest result.
- Lines a choice stopped or changed cite it: the dry tavern cites the ale's stock line; the valley knowing a heard secret cites the hearing.
- A choice undone later (the law set again) shows "until you changed it on <date>", and its results stop there.
- "What it caused this year" counts from the first day of the year, or from when the law was set if later; laws at their custom or set by the lord count too.
- Done when (spec): half of a year's choices other than Say nothing have a cited result by the end of the next season, each reached by "why?" (measured 64% to 86% with the link).

## Build (2026-12-22, V-396)

- Measured (`npm run cards -- <seed> -- 1`, year 1 at default laws, then one more season; choices other than Say nothing with a result reached by "why?"): Smoke 2 9 of 11 (82%), Anvil 1 6 of 7 (86%), Tallow 1 8 of 9 (89%), Smoke 2 harsh 9 of 11 (82%). Done when (half) met on all four.
- The page sends `chooseCard` first, then the lever with the card's id; the lever's `command.applied` cites `card.chosen` when the card was answered within the hour and its lever is that command (`System.cites`).
- A choice's followed lines sit in a held table (`cameCard`), so "why?" from a result months later still walks back through the ask, the stock line or the law to the card; a law's lines (`came`) are not held and are pruned to this year, except the law's own first lines.
- The weightiest result is the first alert among each kind's first line, else the first line.
- A law set again by anything but the card ends the choice's results: "It held until you changed it on <date>" when the player set it, "until the law was changed" otherwise.
- A refused command is neither counted nor carries a choice on.
- The herbs plate's reworded line (approved 2026-12-22) uses `{their}`, so it fits whoever is sick.
