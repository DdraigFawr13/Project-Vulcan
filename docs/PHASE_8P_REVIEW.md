# Phase 8P review (the play pass), 2026-12-24

The `phase-review` for Phase 8P, run as a design thread: findings, numbers and proposals only, no fixes in this PR (VR-74). Data, scripts and pictures: `/mnt/project-files/vulcan/8p-review/`. Morgan's page: https://claude.ai/artifact/BCdQpK4kYzfFuqQK59U3zh. Round: `questions-8p-review-1` on the form inbox, answered 2026-12-25. Decision row: V-427.

## 1. State

All six slices, the speed pass and the balance are merged and live (main `2722e50`; V-390 to V-426). The review played the live game at 390 by 844 from Arrive for almost two game years (Glen Garbboll, "The gate stays open", 24 cards, no page error), and read the phase's code with two fresh readers. The valley now asks, shows what followed and answers back. The weak spot is the choices: 18 of the 24 cards offered one act or "Say nothing", and 10 of the 15 card kinds are built that way.

## 2. Done-whens

| Slice | Result |
| --- | --- |
| 1 Quiet | Met at default: 79, 55, 69 alerts in year 1. Harsh was only bounded for Smoke (289 of 300); Tallow raised 359, Anvil 192 |
| 2 The moot asks | Met: 77%, 91%, 80% of pauses carry a choice, 8 to 10 cards. Smoke harsh 65% of 70%. Every card played fits 390 px |
| 3 What came of it | Met: 70% to 90% of choices have a result. Its page does not read well (finding 6) |
| 4 A world that notices | Met: 40%, 50%, 20% of arrivals shared, and each line names what drew them |
| 5 A purpose | Met: the promise came 1.7 s after Arrive. Some aims offered cannot be met (findings 2 to 4) |
| 6 Someone to follow | Met; signed off 2026-12-24 |
| Speed | Not met: about 14 minutes a year at 30 people (estimate), aim 10 |
| Balance | Six of seven rows met; story order missed |

Not done: any try on Morgan's phone, of this pass or of the cloth look; a blind playtest of this pass.

## 3. Measured

Each figure is **one run per valley and setting: a single story, not an average**.

Three to four years at starting laws with nobody choosing (`npm run same`; Smoke and Anvil stopped after year 3). The last column is the Phase 7 review, on partly other valleys over 5 to 6 years:

| | Tallow 1 | Crow 1 | Smoke 2 | Anvil 1 | Phase 7 review |
| --- | --- | --- | --- | --- | --- |
| Living at the end | 18 (year 4) | 21 (year 4) | 19 (year 3) | 23 (year 3) | 5 to 42 |
| Work, pastime, nothing (share of work hours) | 52, 33, 4% | 41, 40, 8% | 38, 46, 6% | 42, 39, 7% | 37 to 49, 32 to 47, 7 to 8% |
| Ambitions failed in life (band 23 to 43%) | 43% | 64% | 46% | 61% | 52% over all; 54% here |
| Turning points a year (at least 1) | 2 | 1 | 1 | 1.7 | 1.2 to 1.6 |

Failed ambitions run above the band after two years (38% at two years in the balance runs), as at Phase 7. Story order over the first three years: 0.67 to 0.83 over six pairs, highest Crow and Smoke. V-331 and V-372 already say it is measured, not chased, so it is a default here and not a question.

Aims backed (`docs/PLAY_BALANCE.md`): 30 of 42 met. Herbs 9 of 9 and firewood 3 of 3: "Plenty" keeps 30 herbs and 60 firewood, and the aims ask for 30 and 60, so the law the aim sets meets it however many live there. Tavern 0 of 2, spears 1 of 4.

Alerts in a first year under harsh laws, main `2722e50` (Smoke from the balance runs, whose last changes came after; its earlier Tallow and Anvil read 359 and 192):

| Valley | Alerts | Theft, brawls, punishment (`defy.*`) | Total with those at one line a day |
| --- | --- | --- | --- |
| Tallow 1 | 351 | 169 | 270 |
| Smoke 2 | 289 | 77 | not measured |
| Crow 1 | 256 | 109 | 210 |
| Anvil 1 | 181 | 14 | 179 |
| Glen 1 | 148 | 35 | 135 |

## 4. Findings, for the fix thread

Seen in the browser or proved with a throwaway test unless marked (code).

1. A feud never comes to blows. `src/engine/card/act.ts:112` looks for loose ale, but ale is held as cups in kegs, so it always finds none. "Brew no more ale" and "Say nothing" end the same, and `card.test.ts` accepts either end. Proved: 20 cups held, the line still says the ale was dry.
2. The tavern aim is offered before the valley may plan a tavern (`purpose/measures.ts` `tavern` against `planTavern`, which needs a harvest home first).
3. "Make the doors safe" is offered with no spears and no iron.
4. "Fill an empty bed" is offered when the promise has already set the door open, so backing it changes nothing (`purpose/aims.ts:75`).
5. A founding promise passed over by playing on is asked again after a save and reload.
6. The year's "What you decided" is one paragraph: 417 words, 1,052 px tall, with one "why?" for all of it. It counts "1948 things came of it" for Short rations.
7. The news line keeps an old death: Toluei died in Bloommonth and still headed it on 1 Leaffall, as "06:00" with no date (`src/ui/alerts.ts` `topNews` has no age limit). The unread count climbs to "99 more".
8. Card words: the shrine's title starts lower case with nothing under it; "Orcan of Toraighboll ask for a bed" for one person; "two things came of it" starting a sentence; "never forgot the hunger and greedy".
9. A village's or shrine's ask never says what it costs, so taking it up is nearly always right.
10. (code, not seen live) With two cards open only the last raised shows (`cardview.ts:13`); a choice taken from the folded card overrides a law set by hand since (`decision.ts:167`); a backed dream whose goods never come has no end (`asks/dreams.ts:74`); after a reload, old recaps follow whoever is followed now (`worker.ts:169`); while an aim holds a law, no card for that law comes (`card/plates.ts:67`).

Checked and right: a followed person who leaves the valley opens on their life page.

## 5. Overruns

`check:all` 316 s of 300, CI core 7.1 and browser 5.7 minutes of 5 (PR #439), `npm run check` 67.8 s of 40.

## 6. Proposals (the round)

1. Next: a fix thread for section 4, then a small "harder choices" design slice (every card gets a second real option or a stated price), then Phase 8 Slice 5, raids.
2. Speed: accept about 14 minutes at 30 people until Morgan has tried a big valley on a phone. Going faster means people look for work less often, which changes the stories.
3. Season aims: herbs and firewood ask by the number of people; tavern, spears and bed are offered only when backing them can work.
4. Harsh laws: fold theft, brawl and punishment lines into one a day, with no overall limit.
5. Phone: Morgan plays 20 to 30 minutes and says where they stuck.

Defaults, vetoable: fix findings 1 to 8 and 10; story order stays measured, not chased; accept 65% on Smoke harsh; a test-speed pass in the fix thread, removing no test; no full audit now (VER-09 offer).

## 7. Answers (V-427)

Morgan, 2026-12-25: "Go with all as recommended". Every recommendation, no default vetoed, nothing added. For question 5 that means Morgan plays 20 to 30 minutes on a phone; that try has not happened yet. In order:

1. One fresh thread builds:
   - section 4's findings 1 to 8, each bug with a regression test that fails first; finding 10's five, each reproduced before it is fixed;
   - herbs and firewood aims that ask by the number of people; tavern, spears and bed offered only when backing them can work;
   - theft, brawl and punishment alerts (`defy.*`) folded into one line a day, with no overall limit;
   - the test-speed pass, removing no test.
2. Then a small "harder choices" design slice (finding 9): every card gets a second real option or a stated price. Morgan sees the new cards before they are built.
3. Then Phase 8 Slice 5, raids.

Accepted as they are: about 14 minutes a year at 30 people, until Morgan has tried a big valley on a phone; 65% on Smoke harsh; story order measured, not chased (V-331, V-372); no full audit now.
