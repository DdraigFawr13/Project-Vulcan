# Playtest 2026-12-22-1736-desktop

- **Build:** `b16e4cc4c94b3b98ff02ae6af4dee5741ff42d68`, dev server, desktop (1280×800) view
- **Verdict:** Can't get an answer from the turning point card, loses its choice on closing it, and reads law reasons that contradict each other.
- **Blind:** yes. The gate's self-test passed and the transcript check found nothing past the screen in 120 calls.
- **Screenshots:** `ai-master-instructions/playtest/vulcan-2026-12-22-1736-desktop/screenshots.html` in the project's shared files (the account is at its page limit)

## Goals

- **finished:** Start a new game and settle your people in a valley
- **finished:** Get your people a place to sleep
- **finished:** Make a law, then see who follows it
- **finished:** Something will happen to one of your people. Find out what happened and why

The tester's summary: All four goals reached in 46 steps. The settlers housed themselves without my help, the law panel showed clearly who grumbled and who obeyed, and the alert list explained why Conall began bribing neighbours. The worst moments: WHY? on the turning point card showed nothing, closing that card lost the choice, and the reason Donnchad refused the law contradicted itself. I never answered the choice about Conall.

## Notes

11 of 13 notes confirmed by triage. The words below are the tester's own.

### F7 Reason for refusing the law contradicts itself

- **bug**; confusing, high, step 27, `shots/27-c.png`
- **Tried:** Clicked WHY? on Refusing the long days: Donnchad
- **Expected:** A reason that explains why Donnchad stopped obeying
- **Got:** Donnchad refuses because he is hot-tempered, greedy, follows Hrutrek s lead, but the next line says Hrutrek KEEPS the long days, and greedy is also the reason Hrutrek gives for keeping them. Nothing says what changed between day 1 and day 15

### F9 WHY? on the turning point card does nothing I can see

- **bug**; bug, high, step 36, `shots/36-c.png`
- **Tried:** Clicked WHY? next to Conall presses gifts on neighbours. Nobody else knows, twice, and scrolled the card
- **Expected:** The chain of reasons, as WHY? gives in the Alerts list
- **Got:** The screen looks exactly the same each time

### F12 Closing the turning point card loses the choice

- **bug**; dead-end, high, step 46, `shots/46-c.png`
- **Tried:** Closed the card to read the reasons, then looked for the choice again: Conall s portrait, the white diamond on it, Asks, and the alert with its Show button
- **Expected:** A way to reopen the choice, since the alert still says The moot asks what you would have done
- **Got:** None of those four places brought it back, and nothing said that closing it would drop it or count as an answer

### F3 Houses are already set to first and I cannot tell if I need to do anything

- **pain point**; confusing, medium, step 8, `shots/8-c.png`
- **Tried:** Opened Build to get my people a place to sleep
- **Expected:** A clear build a house action, or a message saying they will do it by themselves
- **Got:** Houses is a third row that needs scrolling, already 1 FIRST, + greyed out, and says Nothing is planned. The line Nothing is felt yet: a strain shows here, under the row that answers it, once it is halfway to its mark makes no sense to me

### F4 Two people complain in the past tense about a law made a second ago while paused

- **bug**; bug, medium, step 12, `shots/12-c.png`
- **Tried:** Set Work hours to Long days while paused at 06:00 on day 1
- **Expected:** Something like I do not like these long days
- **Got:** Two identical bubbles: Worked the long days against their will. I can not shake it. Nobody has worked yet, their sounds like somebody else, both people say the exact same line, and the bubbles cover the people so I cannot see who spoke

### F8 Programmer text at the end of the WHY chain

- **bug**; bug, medium, step 28, `shots/28-c.png`
- **Tried:** Read the whole WHY chain to its root
- **Expected:** You set the work hours to Long days
- **Got:** Order received: setLaw. plus event numbers like #830 and #37 beside every line

### F10 Dark road story does not say what is wrong

- **pain point**; confusing, medium, step 36, `shots/36-c.png`
- **Tried:** Read the card Conall turns down a dark road
- **Expected:** To understand what Conall did that is bad before I choose
- **Got:** Conall presses gifts on neighbours sounds kind, not dark. I do not know what a moot is either, and have to choose between two options without knowing what I am judging

### F11 The turning point card covers the Alerts list where the real explanation is

- **pain point**; confusing, medium, step 40, `shots/40-c.png`
- **Tried:** Clicked the alert bar while the card was open to find out why Conall did it
- **Expected:** The list to come to the front
- **Got:** Alerts opened behind the card with only a sliver showing. I had to close the undecided card, afraid of losing the choice, to read that Conall was passed over for Hrutrek at the moot

### F13 Pressing the lit pause button does not start the game again

- **pain point**; confusing, medium, step 46, `shots/46-c.png`
- **Tried:** Clicked the orange pause button while paused
- **Expected:** The game to carry on, as pause buttons usually toggle
- **Got:** Nothing changed and nothing told me how to resume. Earlier I had only got time moving by picking a speed from the 1x menu

### F1 Valley cards do not say which valley is easier or what aura means

- **pain point, seen once**; confusing, low, step 4, `shots/4-c.png`
- **Tried:** Compared the three valley cards to choose a home
- **Expected:** A plain hint of what is good or hard about each valley for a beginner
- **Got:** Raw stats (mm, lakes, springs) and aura: Water, Mind, Air with no explanation, so I guessed that forest means wood

### F2 Red tick on settler skill bars is unexplained

- **pain point**; confusing, low, step 5, `shots/5-c.png`
- **Tried:** Read the five settler cards before arriving
- **Expected:** To know what the red mark on each skill bar means
- **Got:** No legend; and Donnchad has no Can badge, so I could not tell whether that is a problem. The small italic text over the wood planks is also hard to read

### F5 Cannot tell from the map who is asleep: people stand upright on their beds

- **pain point, seen once**; confusing, low, step 22, `shots/22-c.png`
- **Tried:** Watched the house at midnight on day 14 to confirm everyone has a bed
- **Expected:** People lying in bed, or a sleep mark
- **Got:** At 00:00 all five stand upright in the rooms, covering the beds, while thought bubbles about meals and long days pop up

### F6 Alerts panel left open did not show the new alert, and Show button covers its text

- **bug**; bug, low, step 26, `shots/26-c.png`
- **Tried:** Left Alerts open, jumped to the next event, which put Refusing the long days: Donnchad in the bar
- **Expected:** The new alert in the open list, readable
- **Got:** The open list still showed only the flood until I clicked the bar again; then the SHOW button sat on top of the words long days in the alert

## Confirmed bugs

- **F7 Reason for refusing the law contradicts itself** (high, [F7.repro.mjs](repro/F7.repro.mjs)): The line joins reasons against and for the law into one unlabelled list (`src/engine/law/answer.ts:76`). "Follows Hrutrek's lead" is used only when his answer leans towards keeping the law (`src/engine/law/leans.ts:34`), so it is stated as a cause of the refusal it weighed against. Seen in triage/w-F7.png.
- **F9 WHY? on the turning point card does nothing I can see** (high, [F9.repro.mjs](repro/F9.repro.mjs)): The card's why? asks for the causes (`src/ui/decision.ts:121`), but the answer is drawn only under a matching row in the side panel (`src/ui/panel.ts:240`), and the card is not in it. After the click the page text was unchanged and no chain existed: triage/w-F9b.png.
- **F12 Closing the turning point card loses the choice** (high, [F12.repro.mjs](repro/F12.repro.mjs)): Closing is "say nothing" by design (`docs/phases/PHASE_8P.md:47`), but a choice should be undoable with Think again until time runs (`docs/PLAY_PASS.md:58`). The close button hides the card, Think again included, while still paused (`src/ui/decision.ts:100`), and the face, diamond, Asks and Show do not bring it back.
- **F4 Two people complain in the past tense about a law made a second ago while paused** (medium, [F4.repro.mjs](repro/F4.repro.mjs)): Setting the law gives each grumbler the memory at once (`src/engine/law/answer.ts:110`), and its text says "Worked the long days against their will" (`src/content/data/memories.json:69`), which is untrue at 06:01 on day 1. Seen in triage/w-F4.png with both identical bubbles; the phone run's F4 is the same.
- **F8 Programmer text at the end of the WHY chain** (medium, [F8.repro.mjs](repro/F8.repro.mjs)): The chain's root reads "Order received: setLaw.", from the template at `src/content/data/events.json:108`, while the style doc says players never see raw type ids: `docs/UI_STYLE.md:68`. Seen by opening the same chain. The # numbers are by design in that doc.
- **F6 Alerts panel left open did not show the new alert, and Show button covers its text** (low, [F6.repro.mjs](repro/F6.repro.mjs)): New lines update the alert bar but never redraw an open Alerts sheet (`src/ui/sheets.ts:342`), so it still listed only the flood: triage/w-F6a.png. Show is a tap-high button with -8px margins that covers the line above it (`src/ui/hearth-play.css:329`): triage/w-F6b.png, and the phone run's F5.

## Pain points

Confirmed:

- **F3 Houses are already set to first and I cannot tell if I need to do anything** (medium, repeat): Houses sits third, already at 1 first with + greyed out, above "Nothing is planned." (`src/ui/build.ts:163`) and the "Nothing is felt yet: a strain shows here" line (`src/ui/feltrows.ts:46`). Seen in triage/w-F3.png; the sheet's top line does say colonists choose where. The phone run's F3 quotes the same line.
- **F10 Dark road story does not say what is wrong** (medium, backtrack): The card shows only the sign, "presses gifts on neighbours" (`src/content/data/callings.json:1074`), in the body at `src/content/data/cards.json:28`; it never says he is buying friends for the elder's seat, nor what a moot is. Seen in triage/w-F9a.png. The tester left the choice unmade and went to the Alerts list to learn what it meant, steps 37-40.
- **F11 The turning point card covers the Alerts list where the real explanation is** (medium, backtrack): The card's tray is z-index 3 (`src/ui/hearth-time.css:35`) over the panel's 1 (`src/ui/hearth.css:251`), so Alerts opens behind it with a sliver showing: triage/w-F11.png. The tester had to close the undecided card at step 38 to read the list, then spent steps 41-45 looking for the card again.
- **F13 Pressing the lit pause button does not start the game again** (medium, misread): The lit pause plate always sends speed 0, so pressing it while paused does nothing (`src/ui/timebar.ts:90`); Space does toggle (`src/ui/speed.ts:36`), but the screen does not say so. Seen in triage/w-F13.png. The tester read it as a toggle at step 46 and the screen did not change.
- **F2 Red tick on settler skill bars is unexplained** (low, repeat): The red tick is the skill's potential, but only the aria-label says so (`src/ui/person.ts:24`, `src/ui/person.ts:28`); the arrival screen has no legend. Seen in triage/w-F2.png. The phone run's F1 hit the same red tick.

Seen once:

- **F1 Valley cards do not say which valley is easier or what aura means** (low): The card prints raw figures and `aura: Water, Mind, Air` with no legend, tooltip or hint of which valley is easier: `src/ui/picker.ts:175`. Seen in triage/w-F1.png; the tester still chose a valley at the next step.
- **F5 Cannot tell from the map who is asleep: people stand upright on their beds** (low): At 00:00 on day 14 all five sheets say "Sleeping." while the map draws them upright (triage/w-F5.png): only the hurt, dead or carried get a lying pose, `src/worker/places.ts:61`. The tester moved on at the next step.

## By design and not reproduced

By design:

None.

Not reproduced: 0

None.

## Measures

- Actions: 46 of 60; refused by the harness: 0
- Screenshots: 66 taken, 52 opened by the tester
- Time: 6.1 minutes
- Tokens: 19,941,406, measured
- Cost: $6.22, the tester session's own figure at list price
- Triage cost: about $2.30 (estimate from the agent's token count and call count at the testers' list prices, not measured)
- Notes: 13. Confirmed share: 11 of 13 (85%)

## Trend

First run of these goals that saw the game. Two earlier testers (2026-12-22-1658) saw no screen, because the tester could not start a browser, and gave no notes.

## Action items

1. Let only people shown as 18 or older court and wed, whatever their race: phone F8 (seen once, but it is the owner's call to make first).
2. Fix the turning point card: its why? answers on the card, it doesn't cover Alerts, and closing it while paused can be undone: desktop F9, F11, F12.
3. Say plainly what a dark path is on its card, and show an alert when its card is held back: desktop F10; phone F9.
4. Make a new law's reactions true: no memory of days not yet worked, and reasons for and against kept apart: desktop F4, F7; phone F4.
5. End why? chains in plain words: the player's own order, and the real cause of hunger: desktop F8; phone F6.
6. Say in Build that people house themselves, and drop "strain" and "mark": desktop F3; phone F3.
7. Fix the alerts: an open list updates, Show clears the text, and the outcome isn't cut off: desktop F6; phone F5, F7.
8. Make the lit pause button start time again: desktop F13.
9. Explain the red tick on skill bars and the valley cards' figures: desktop F1, F2; phone F1.
10. Draw sleeping people lying down: desktop F5 (seen once).

The numbers are the same in both views' reports. The two testers played different valleys, because New game picks a random seed; the repro files open each tester's own seed with `?seed=`.

## Picks

Morgan, 2026-12-22, about both playtest rounds: "Do all as recommended". Read as Keep (fix now) for all 10 action items, and Agree with every finding on round `review-playtest-vulcan-1`. No answers were saved on the form itself, so the triage has no finding-by-finding score. Each fix gets its own PR, with its repro file copied into the project's tests.

Item 1 is a game rule: people court and wed only from the age of 18, for every race. The PR that builds it adds the DECISIONS line.
