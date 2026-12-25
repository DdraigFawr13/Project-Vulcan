# A valley with a purpose (Phase 8P Slice 5)

Detail for Slice 5 of `docs/phases/PHASE_8P.md`: the founding promise and the season's aim. Mock-up measurements, the answers (V-417), the rules and what the build must settle.

## Mock-up (2026-12-23)

Round `questions-p8p-s5-1` on the form inbox https://claude.ai/artifact/3uwwnUzqDvnZWWLa2XxfAv; page https://claude.ai/artifact/9CV3wGNFsU8tLUQ34gUhw2. Answered 2026-12-23: every recommendation. Runners, data and pictures: project files `vulcan/p8p-s5-mockup/`.

Measured on main `d04f5a6`, one 337-day run each: no input, then two runs (A, B) with a promise's laws set on day 1 and an aim backed on days 84, 168 and 252.

| | Smoke 2 | Tallow 1 | Anvil 1 |
| --- | --- | --- | --- |
| Promises drawn | wrongs, sick, lord | wrongs, feasts, sick | hungry, wrongs, gate |
| A, promise and aims | wrongs; homes met, ask met, bed missed | wrongs; clothes, ask, food missed | hungry; homes met, food, ask missed |
| B, promise and aims | sick; clothes missed, firewood met, bed met | feasts; clothes missed, firewood met, food missed | gate; herbs met, firewood met, ask missed |
| Met; also met with no input | 4 of 6; 1 | 1 of 6; 0 | 3 of 6; 2 |

- Food (120 days) and clothes (8 sets) were missed all six times; firewood (60) was met all three.
- 24 valleys drew 21 different threes. "We stand together" came in 12 of them and "The gate stays open" in 11: lower their weights if the build's draw agrees.
- The food aim's Feasts lever undid the promise's own law in Tallow 1 B and, on ending, in Anvil 1 A.
- Two punished people had nothing to pay their fine with.

## Answers (V-417; recommendations)

- **q1 Breaking costs:** the founder who asked holds it for good, standing falls, a tale goes round; a whole year kept afterwards heals half.
- **q2 Warning:** the choice says so first, naming who was promised; a second tap does it. Never refused.
- **q3 Where aims are offered:** at the top of the season's recap page, under the frieze; no card, no new stop. With recaps off, or a turn jumped past, they wait on the Moot page for 14 days.
- **q4 Backing:** sets the lever at once; at the end each lever goes back to what it was, unless the player moved it since.
- **q5 Promise nothing:** allowed; time running without a choice means the same. ✕ folds the card (V-406).

## The promise

Asked as Arrive ends, on the decision card's cloth, with time stopped: three plates, each a different founder and a different group of laws, with that founder's figure. Drawn by weight from traits, the home's record, the culture's values and the best skill; the plate names the strongest cause.

| Promise | Sets | Broken when the player sets, or when |
| --- | --- | --- |
| Nobody goes hungry here | Rations Full plates, Feasts Few | Rations cut; someone starves |
| The gate stays open | Strangers Open door | Strangers off Open door |
| No lord over us | Lord Defiant, the day a lord claims the valley | Lord Grudging or Loyal; the reeve's own decree never counts |
| No whip and no rope | Punishment Extra work | Punishment Flogging or Branding; Killing The gallows |
| Every wrong is answered | Punishment A fine | Punishment None; an unpaid fine, a runaway or an unwilling moot never counts |
| The evenings are our own | Work hours Short days | Work hours Long days |
| Work while there is light | Work hours Long days | Work hours Short days |
| We keep the feasts | Feasts Many | Feasts off Many |
| No craft dies with us | Apprentices Every master takes one | Apprentices None; a master dies having taught nobody |
| The sick get a bed and a nurse | Sickness Sick-house | Sickness Send them away (Tend at home keeps it, as they are nursed there) |
| Leave the valley as we found it | The land Leave it be | The land off Leave it be |
| We stand together | Militia The willing | Militia None |

- It is for good: no swapping. If the asker dies it stands, carried by their closest kin or friend, else by the chronicle alone.
- Judged once a year in the year's recap, one or two lines quoting the ledger; a year kept lifts standing a little.
- The warning covers every way to a breaking law: the Laws page, a card's plate and a granted petition.

## Aims

Offered at each season's turn from the first summer: two or three, fewer or none if fewer fit. One is backed; it ends when met or at the season's end (stocks and spears are counted only on its last day), or when let go on the Moot page. Met: a small good memory and a chronicle line. Missed: a line saying why, no penalty. One backed rests a year. An aim whose lever moves a law the promise set or rests on is not offered, nor one whose levers all stand there already (V-428).

| Aim | Offered when | Lever | Met when (first guess) |
| --- | --- | --- | --- |
| A home for every household | someone has none and none is being built | houses first, wood Plenty | everyone has one |
| Firewood before the snow | autumn, under 12 for each person (V-428) | firewood Plenty, kept until spring | that many ready on autumn's last day (V-426) |
| Herbs on the shelf | summer, under 6 for each person (V-428) | herbs Plenty | that many ready on summer's last day (V-426) |
| Five warm sets of clothes | autumn or winter (V-426), 3 spare or fewer | clothes Plenty | 5 ready on the season's last day (V-426) |
| Give a village or shrine what it asks | an open ask the valley can hand over in time | `takeAsk` first; stays taken up after the season | handed over |
| Fill an empty bed | not winter (V-426), 4 beds free, food in store and the door not open already (V-428) | Strangers Open door | one newcomer stays |
| A tavern on the green | a hamlet with none, its first harvest home eaten (V-428) | tavern first, ale Some | it opens |
| A pupil for every trade | few are learning | Apprentices Every master takes one | half the grown-ups learn |
| Ten iron ingots | ore found, none smelted | iron ingots Some, smithy first | 10 ready |
| Make the doors safe | beasts came last season, and 2 spears are racked or can be made: a hall, a forge and the metal (V-428) | Militia The willing, spears Some, defences first | 2 spears racked and nobody bitten since |

The Moot page opens with the promise (kept or broken so far, what breaks it) and the aim (its count, its last day, Let it go), each with "why?".

## For the build

- **Asks before a lord:** what an ask wants is carried only into the tithe barn (`band/askhaul.ts`), which is sited once a lord is named (`build/tithebarn.ts`). Anvil 1 held 24 and 34 herbs and still failed an ask for 5. Give asks a place to be set apart without a barn.
- Spears are racked only under a Militia law (V-386), herbs grow only Bloommonth to Harvestmonth: an aim must check its lever can work before it is offered.
- Re-run the three valleys with the lowered targets. An aim no test valley can reach is dropped; one that is met without backing every time is offered less.
- With no choice made, histories must stay as today, so headless runs and pinned tests hold.
- The spring recap is several screens long: aims at its foot would not be seen.
- Not tried: how much a broken promise should weigh. Start near standing −10 broken, +8 for a year kept, and measure.

## Build (V-418, 2026-12-24)

Engine `src/engine/purpose/`, content `purpose.json`; screens `worker/purposeview.ts`, `ui/purposerows.ts` (Moot, recap), the card `ui/decision.ts`. The card is the decision card, so it obeys the Decisions stop. One warning a tap: on the law's setting, a petition's "Make it", and under a card's choice, where Go on is the second tap. With no promise and no aim, Smoke 2's first 168 days match main line for line.

Measured, a year each on Smoke 2, Tallow 1 and Anvil 1 with nothing chosen and with three sets of choices, then trials of the aims not reached (Crow 1 and Glen 1 beside them). 38 backed, 26 met.

| Aim | Backed: met | Days to meet | With no input, by the season's end |
| --- | --- | --- | --- |
| Homes | 6 of 6 | 3 to 23 | met 3 of 3: now offered least |
| An ask | 4 of 4 | 1 to 7 | 0 of 3 |
| Herbs, 30 | 4 of 4 | 1 to 2 | 1 of 3 |
| Firewood, 60 | 4 of 4 | the same day | 0 of 3 |
| Clothes, 5 | 3 of 6: winter all, summer none | 3 to 69 | 0 of 6 |
| Empty bed | 1 of 6 | 39 | 2 of 5 |
| Tavern | 1 of 1 | 6 | 0 of 1 |
| Iron, 10 | 1 of 2 | 71 | 0 of 2 |
| Pupils | 1 of 2 | 66 | none offered |
| Safe doors | 1 of 1 | 83 | none offered |
| Winter food | 0 of 2, dropped | | 0 of 1 |

- **Food dropped:** backed, the store ended autumn at 9 and 25 days against aims of 119 and 81; with nothing done, 13 days.
- Firewood and herbs were met within two days and an open door brought nobody sooner: changed in V-426 (`docs/PLAY_BALANCE.md`).
- The nine year-long runs with a promise all kept it; standing ended the year at 45 to 70, against 38 to 44 with nothing chosen. Cards in year 1: 6 to 12.
- "Somebody starves" is read as "the store ran out and folk went to bed hungry": nobody starves to death here.
