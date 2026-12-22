# Playtest 2026-12-22-1736-phone

- **Build:** `b16e4cc4c94b3b98ff02ae6af4dee5741ff42d68`, dev server, phone (412×915, not a real phone) view
- **Verdict:** Sees a wedding between people shown as 14 and 16, and a hunger that why? never explains.
- **Blind:** yes. The gate's self-test passed and the transcript check found nothing past the screen in 125 calls.
- **Screenshots:** `ai-master-instructions/playtest/vulcan-2026-12-22-1736-phone/screenshots.html` in the project's shared files (the account is at its page limit)

## Goals

- **finished:** Start a new game and settle your people in a valley.
- **finished:** Get your people a place to sleep.
- **finished:** Make a law, then see who follows it.
- **finished:** Something will happen to one of your people. Find out what happened and why.

The tester's summary: All four goals were reachable on a phone in 54 steps. Settling was easy and the people built a cottage with beds without any input from me. The Laws page showed who grumbled and who obeyed, and a petition later asked me to undo the law. Jump ahead stopped at a rock fall that hurt Snagga, and Why traced it to digging for tin. Weak spots: no guidance on arrival, Build and Laws hidden in the … menu, cut-off alerts, Show buttons over the text, Why chains that end in An older record, and a wedding between settlers aged 14 and 16.

## Notes

6 of 10 notes confirmed by triage. The words below are the tester's own.

### F6 Why is Snagga hungry? answers only An older record

- **pain point**; dead-end, high, step 32, `shots/32-c.png`
- **Tried:** Tapped Why next to Hungry on Snagga, and Why on the alert
- **Expected:** A reason, such as too far from camp or no food left
- **Got:** Both chains end in An older record, from Day 9 of Thawmonth. It is only 16 days ago and says nothing about the cause of hunger

### F8 Two children get married: Nagrik is 14 and Vexa is 16

- **pain point, seen once**; bug, high, step 45, `shots/45-c.png`
- **Tried:** Jumped to the next event
- **Expected:** Only adults to court and marry
- **Got:** Alert says Nagrik and Vexa are wed after 28 days courting. The arrival cards gave their ages as 14 and 16. If goblins count as adults at that age the game never says so. It is off-putting

### F2 Build, Laws and Work are hidden behind an unlabelled … button

- **by design**; confusing, medium, step 9, `shots/9-c.png`
- **Tried:** After arriving, looked for how to build shelter or make a law
- **Expected:** The main things I am meant to do to be visible, or a hint what to do first
- **Got:** No guidance on arrival; only Ledger, Names and Bell are visible. Build and Laws are in the … menu

### F4 Settler complains of having worked long days the instant the law is set

- **bug**; confusing, medium, step 17, `shots/17-c.png`
- **Tried:** Set Work hours to Long days while the game was paused at 06:00 on day 1
- **Expected:** A reaction about the coming change
- **Got:** A bubble said Worked the long days against their will. I cannot shake it. Nobody had worked at all yet, it has odd third-person wording, and it does not say who spoke

### F7 Alert bar cuts off the message

- **pain point, seen once**; confusing, medium, step 40, `shots/40-c.png`
- **Tried:** Read the alert bar after answering the petition
- **Expected:** To see what happened
- **Got:** Text is cut: The Weary Hands of the Vale of Boglair bre... and earlier The moot asks what you would have done: ... The important part is always the hidden part, so every alert needs an extra tap

### F9 Hild turned schemer, but the reason is hard to follow and nothing announced it

- **bug**; confusing, medium, step 48, `shots/48-c.png`
- **Tried:** Tapped the unexplained white diamond on the Hild portrait, then Why under Dark path
- **Expected:** A plain reason, and an alert when it began
- **Got:** No alert was seen, and the diamond has no label. Why shows only: The moot met round the fire, 4 of 5 look to Snagga. I have to guess that Hild is jealous of Snagga. It says Secret, yet I can read it

### F10 Older-record lines clutter the rock fall reason chain

- **by design**; confusing, medium, step 54, `shots/54-c.png`
- **Tried:** Tapped Why on Snagga being hurt by a rock fall
- **Expected:** The steps that led to the accident
- **Got:** The useful steps are there (digging for tin because the pick is worn and a bronze one is wanted), but they are mixed with blank lines like An older record, from Day 1 of Thawmonth. It also never says why the rock fell

### F1 Skill bars have a red tick with no explanation, and cooking list seems to disagree

- **pain point**; confusing, low, step 5, `shots/5-c.png`
- **Tried:** Read the five settlers before arriving
- **Expected:** To know what the red tick on each bar means and who can cook
- **Got:** Red ticks are not explained; Muirenn shows a Cooking bar but the text says only Snagga can cook

### F3 Build text under Houses is cryptic

- **pain point**; confusing, low, step 11, `shots/11-c.png`
- **Tried:** Read the Houses row to get people a place to sleep
- **Expected:** Plain words on what happens next
- **Got:** Nothing is felt yet: a strain shows here, under the row that answers it, once it is half way to its mark. I do not know what a strain or its mark is. Houses is already First, so there is nothing for me to do

### F5 Show button overlaps the alert text

- **bug**; bug, low, step 28, `shots/28-c.png`
- **Tried:** Opened the alert Refusing the long days: Snagga
- **Expected:** Text and button laid out separately
- **Got:** The SHOW button covers the bottom of the text line above it, cutting the end of Snagga and the dot after it

## Confirmed bugs

- **F4 Settler complains of having worked long days the instant the law is set** (medium, [F4.repro.mjs](repro/F4.repro.mjs)): Setting the law gives every grumbler the memory "Worked the long days against their will" at once, though it is also given at the end of the work day: `src/engine/law/answer.ts:110`, `src/engine/law/system.ts:54-56`, `src/content/data/memories.json:69`. In the repro four of five people think it at 06:00 on day 1 with the game paused, which is untrue; the bubble is in shots/16-c.png and desktop F4 saw it too.
- **F9 Hild turned schemer, but the reason is hard to follow and nothing announced it** (medium, [F9.repro.mjs](repro/F9.repro.mjs)): Hild's path began on day 29, one day after the petition card, so its card was held by the one-a-week limit. A held card should become an ordinary alert (`docs/PLAY_PASS.md:56`, `src/engine/card/raise.ts:10`), but the `dark.opened` line is not notable, so no alert is ever shown: `src/content/data/events.json:720`. Reproduced in the browser and headless; the bare diamond and the thin why? are as noted in triage/seeded/F9.png.
- **F5 Show button overlaps the alert text** (low, [F5.repro.mjs](repro/F5.repro.mjs)): Show is a 44 px button pulled up by a -8 px margin, so it is drawn over the line above when the alert wraps: `src/ui/hearth-play.css:326-335`. In triage/seeded/F5.png it cuts the bottoms off "Snagga.", 8 px into that line in the repro; desktop F6 saw the same.

## Pain points

Confirmed:

- **F6 Why is Snagga hungry? answers only An older record** (high, backtrack): With food in store, a hunger line cites only that person's previous food line, here "Snagga is no longer hungry" from day 9, so why? never gives a reason, archived or not: `src/engine/needs/needs.ts:228-230`. Seen in triage/seeded/F6.png and traced in a headless run of the same seed (#1103 cites #494). The tester scrolled back and searched her Ledger tab instead, steps 33-35.
- **F1 Skill bars have a red tick with no explanation, and cooking list seems to disagree** (low, repeat): The red tick is the level a skill can reach, said only in a hidden label for screen readers: `src/ui/person.ts:26`. The Cooking bar is one of a person's best skills whatever its level, while "can cook" needs level 4: `src/worker/people.ts:73`, `src/content/data/band.json:4`. Seen in triage/seeded/F1.png; desktop F2 hit the same unexplained tick.
- **F3 Build text under Houses is cryptic** (low, repeat): The line is shown whenever no strain is felt and explains neither "strain" nor "mark", nor that the band builds houses by itself: `src/ui/feltrows.ts:46`. Seen in triage/seeded/F3.png; desktop F3 quotes the same line as making no sense.

Seen once:

- **F8 Two children get married: Nagrik is 14 and Vexa is 16** (high): The wedding is real: triage/seeded/F8.png, between people shown as 14 and 16. The rule lets only grown people court, but goblins count as grown at 10: `src/engine/family/tables.ts:45-48`, `src/content/data/races.json:8`. The person line shows the bare age and nothing says when a race is grown: `src/ui/person.ts:13`.
- **F7 Alert bar cuts off the message** (medium): The alert plate is one line and cuts long text with an ellipsis: `src/ui/hearth-play.css:132-137`. Seen in triage/seeded/F7.png, where the outcome ("break up: the work-hours law is now Customary") is the hidden part. The style guide asks for one line (`docs/UI_STYLE.md:59`) but not for losing the outcome.

## By design and not reproduced

By design:

- **F2 Build, Laws and Work are hidden behind an unlabelled … button** (medium): The style guide puts everything but Ledger in the ⋯ menu so the bar fits a phone: `docs/UI_STYLE.md:58`. Seen in triage/seeded/F2.png. No document covers the note's other half, that nothing says what to do first on arrival; the tester found Build one tap after opening the menu (steps 9-10).
- **F10 Older-record lines clutter the rock fall reason chain** (medium): A why? chain is meant to end in an italic "older record" where a cause has been archived: `docs/UI_STYLE.md:67`, `docs/DECISIONS.md:183`. Seen in triage/seeded/F10.png, where two branches end that way among the useful steps. The fall itself has no further cause to show: it is a chance per hour of tunnelling, `src/content/data/health.json:6`.

Not reproduced: 0

None.

## Measures

- Actions: 54 of 60; refused by the harness: 0
- Screenshots: 78 taken, 52 opened by the tester
- Time: 5.7 minutes
- Tokens: 19,968,832, measured
- Cost: $5.89, the tester session's own figure at list price
- Triage cost: about $2.90 (estimate from the agent's token count and call count at the testers' list prices, not measured)
- Notes: 10. Confirmed share: 6 of 10 (60%)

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
