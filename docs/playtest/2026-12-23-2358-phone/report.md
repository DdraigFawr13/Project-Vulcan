# Playtest 2026-12-23-2358-phone

- **Build:** `d04f5a6326ff609ad45ce6a3ad1d95f1071e919a`, dev server, phone (412×915, not a real phone) view
- **Verdict:** Every goal is reachable. A first-time person would read a Next event that stops without saying why, dashed lines through the words on the Ties page, and a Houses row that says none above four built rooms.
- **Blind:** yes. The gate's self-test passed and the transcript check found nothing past the screen in 94 calls.
- **Screenshots:** https://claude.ai/artifact/1MHXU4QQ7aUPpCbsBj7MrQ (private to the owner)

## Goals

- **finished:** Start a new game and settle your people in a valley.
- **finished:** Get your people a place to sleep.
- **finished:** Make a law, then see who follows it.
- **finished:** Something will happen to one of your people. Find out what happened and why.

The tester's summary: I reached all four goals in 36 steps. Law answers and the reasons behind them were the clearest part. Beds came without my doing anything: Houses was already set to first, so I only had to run time. Main trouble: building is hidden under Stores, Next event can stop without saying why when a page is open, some why? lines only say An older record, and lines cross the text on the Ties page.

## Notes

4 of 11 notes confirmed by triage. The words below are the tester's own.

### F1 Building controls are filed under Stores

- **by design**; confusing, medium, step 8, `shots/8-c.png`
- **Tried:** Look for where to give people a place to sleep
- **Expected:** A Build button or tab on the main bar
- **Got:** Nothing on the main screen mentions building; I found it by chance as the second tab inside Stores, where Houses was already set to first

### F7 Next event stops without saying what happened if a page is open

- **pain point, seen once**; confusing, medium, step 24, `shots/24-c.png`
- **Tried:** Pressed Next event from the top bar while the Work hours law was open
- **Expected:** To be shown the event it stopped for
- **Got:** Time ran two days and paused at 21:00 on day 21. The law page stayed put and no message said what the event was

### F8 Why chain ends in: An older record

- **by design**; confusing, medium, step 31, `shots/31-c.png`
- **Tried:** Tapped why? on Shagra being hurt in the mine
- **Expected:** Each line to say what happened
- **Got:** Two of the four lines only say An older record, from Day 1 of Thawmonth, year 1. They explain nothing. The chain also says why she was digging but not why the rock fell

### F9 Dashed lines run through the words on the Ties page

- **bug**; bug, medium, step 33, `shots/33-c.png`
- **Tried:** Tapped Shagra to see how she is
- **Expected:** Readable text beside each face
- **Got:** Dashed gold lines are drawn across the text under Grima, Zharok and Throkk, and nothing says what dashed, gold or blue lines mean

### F11 Houses row says none now and None planned yet above four built rooms

- **pain point, seen once**; confusing, medium, step 36, `shots/36-c.png`
- **Tried:** Checked whether my people have beds
- **Expected:** A plain line such as: everyone has a bed
- **Got:** The row reads none now, then Need: none now, then None planned yet, then lists four rooms marked built. At a glance it looks like there are no houses. The Pasture row above also reads 1 times

### F2 Valley tab opens a sheet instead of going back to the map

- **pain point**; confusing, low, step 13, `shots/13-c.png`
- **Tried:** Tapped Valley from the Laws page to return to the map
- **Expected:** The map, because Valley was the lit tab when I was looking at the map
- **Got:** A text page about the settlement covering the map; I had to tap the X

### F3 Speech bubble mixes first and third person

- **bug**; bug, low, step 16, `shots/16-c.png`
- **Tried:** Read what sleepers said after I set long days
- **Expected:** Something like: they made me work the long days against my will
- **Got:** I keep going back to it: worked the long days against their will. Two people showed the same line at once

### F4 Building label prints over the date and mood text

- **bug**; bug, low, step 16, `shots/16-c.png`
- **Tried:** Watched the house being built during Next event
- **Expected:** The top bar stays readable
- **Got:** The label Cottage second room (planned) was drawn across the weather and mood line, so neither could be read

### F5 Portraits change order by themselves

- **by design**; confusing, low, step 19, `shots/19-c.png`
- **Tried:** Looked for the same person in the strip after answering the petition
- **Expected:** Grima first, as before
- **Got:** The strip had been reordered to Shagra, Throkk, Thura, Grima, Zharok with no reason shown; the faces look alike, so I had to read each name again

### F6 A reason for refusing the law makes no sense

- **pain point, seen once**; confusing, low, step 22, `shots/22-c.png`
- **Tried:** Read why Shagra and Throkk refuse long days
- **Expected:** Reasons I can connect to long hours
- **Got:** One reason is: the Blood Moon abhors wealth. Nothing on this page says what the Blood Moon is or how wealth relates to work hours

### F10 Badly crushed settler carries on hauling, already bandaged

- **by design**; confusing, low, step 34, `shots/34-c.png`
- **Tried:** Opened Health for Shagra right after the rock fall at 21:56
- **Expected:** Someone with a deep crush to lie down or be helped
- **Got:** At the same minute she is bound, up and about, and carrying goods to the store. It made the injury feel less real, and I saw no way on this page to tell her to rest

## Confirmed bugs

- **F9 Dashed lines run through the words on the Ties page** (medium, [F9.repro.mjs](repro/F9.repro.mjs)): A housemate's cord has the class `home` (`src/ui/cords.ts:39`), so it also takes the dashed outline meant for a home's patch on the People page (`src/ui/cloth-homes.css:18`), drawn as boxes across the words. Seen in triage/w8.png; all six housemate paths have the outline and the teaching cord has none.
- **F3 Speech bubble mixes first and third person** (low, [F3.repro.mjs](repro/F3.repro.mjs)): The first-person line "I keep going back to it: {memory}." (`src/content/data/life.json:25`) is filled with the third-person memory "Worked the long days against their will" (`src/content/data/memories.json:69`). Seen again in the tester's valley (seed marl-llyn).
- **F4 Building label prints over the date and mood text** (low, [F4.repro.mjs](repro/F4.repro.mjs)): A planned room's name is drawn on the map with no regard for the top line (`src/render/green.ts:69`), whose shade fades to clear (`src/ui/cloth-main.css:16`), so the two texts overlap. Seen in shots/16-b.png and, on the same seed, triage/f4full.png with the top line's words hidden.

## Pain points

Confirmed:

- **F2 Valley tab opens a sheet instead of going back to the map** (low, misread, backtrack): Valley is lit while the map is up (`src/ui/menu.ts:58`), yet from another page it opens the valley's page (`src/ui/menu.ts:37`); seen in triage/w2-valley.png. The tester took it for the map in step 13 and closed it again in step 14.

Seen once:

- **F7 Next event stops without saying what happened if a page is open** (medium): Seen in triage/w5.png: Next event paused with the Work hours page still up and no notice. The stop card shows only for a jump that did not land (`src/ui/timebar.ts:266`), and Next event always lands (`src/worker/clock.ts:64`); the news line that names the event is under the page. The tester found it in Alerts two taps later, steps 25-26.
- **F11 Houses row says none now and None planned yet above four built rooms** (medium): Seen in shots/36-c.png and in another valley in triage/F11.png. The need for beds shows as a bare "none now" (`src/worker/build.ts:100`) and "None planned yet" counts only open plans (`src/ui/build.ts:192`), both above the built rooms; "1 times" is a count glued on unchanged (`src/ui/buildnow.ts:19`). It was the tester's last step, so nothing was lost.
- **F6 A reason for refusing the law makes no sense** (low): Seen in shots/22-c.png, and the same kind of reason in triage/F6.png. The reason names only the faith and the value (`src/engine/law/faith.ts:45`), and the page never says that Long days counts as serving wealth (`src/content/data/laws.json:8`). The tester lost no steps to it.

## By design and not reproduced

By design:

- **F1 Building controls are filed under Stores** (medium): Seen in triage/F1.png: Building is the second tab of Stores. The approved layout says so: "Work inside People and Build inside Stores" (`docs/FIRELIT_CLOTH.md:9`). The tester reached it in steps 6-7 with no wrong page first.
- **F8 Why chain ends in: An older record** (medium): Seen word for word in triage/w7.png. The style document says a chain "ends in an italic 'older record' when the cause has been archived" (`docs/UI_STYLE.md:71`), and the decision on archiving says the same (`docs/DECISIONS.md:183`).
- **F5 Portraits change order by themselves** (low): Seen on the same seed: Grima first on day 1, Shagra, Throkk, Thura first on day 19 after their petition. The layout document orders the band by who needs you, then "people named in today's notable lines, newest first" (`docs/FIRELIT_CLOTH.md:84`).
- **F10 Badly crushed settler carries on hauling, already bandaged** (low): Seen in triage/w9.png. The health module's document says a slow-bleeding wound on someone still standing "is bound roughly by themselves", and that only a down severity or a bleeding leg lays them down (`src/engine/health/MODULE.md:7`). The style document rules out any tool that orders one colonist (`docs/UI_STYLE.md:82`).

Not reproduced: 0

None.

## Measures

- Actions: 36 of 60; refused by the harness: 0
- Screenshots: 53 taken, 40 opened by the tester
- Time: 4.4 minutes
- Tokens: 12,456,882, measured
- Cost: $3.95, the tester session's own figure at list price
- Triage cost: about $2 to $3 (estimate: the last two rounds' triage was put at $2.30 and $2.90; this agent reported 211,578 tokens, and its cost was not measured)
- Notes: 11. Confirmed share: 4 of 11 (36%)

## Trend

Second round with these goals. On 2026-12-22, before the new look, the phone tester finished all four in 54 actions with 6 of 10 notes confirmed, and the desktop tester in 46 with 11 of 13. This one took 36 actions with 4 of 11 confirmed, and no note was rated high. One tester a round is a small sample and each played a different valley, so read this as a direction, not a measurement.

- **Not noted again:** the turning point card, the red tick on skill bars, the Show button over the alert text, and the Build and Laws pages behind the … button.
- **Noted again:** why? chains that end in "An older record" (2026-12-22 phone F6 and F10). That is the settled design; the tester read it as no answer both times.
- **Partly answered:** Build is now under Stores, found in two steps, but by chance.

## Action items

1. Make speech bubbles speak in one person: a remembered long day reads as the speaker's own: F3 (bug).
2. Keep a planned room's name clear of the top line: F4 (bug).
3. Take the stray dashed outline off the Ties page: F9 (bug; the same as finding 4 of `docs/PHASE_8U_REVIEW.md`, already on the fix list).
4. When Next event stops with a page open, name the event where the player can see it: F7 (seen once).
5. Make the Houses row say when everyone has a bed, and write "once" for "1 times": F11 (seen once).
6. Let the lit Valley tab go back to the map from another page: F2.
7. Say on the law page what a faith's reason has to do with that law: F6 (seen once).

## Picks

Morgan, 2026-12-24, on the project chat's post that recommended keeping all seven: "Go". Read as Keep (fix now) for all seven action items on round `review-playtest-8u-1`. No answers were saved on the form itself, so the triage has no finding-by-finding score. All seven are built in PR #433 (V-421).
