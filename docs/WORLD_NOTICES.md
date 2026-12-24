# A world that notices (Phase 8P Slice 4)

Detail for Slice 4 of `docs/phases/PHASE_8P.md`. This file holds the mock-up's measurements, the answers (V-399), the rules and the defaults the build keeps.

## Mock-up (2026-12-22)

Round `questions-p8p-s4-1` on the form inbox https://claude.ai/artifact/3uwwnUzqDvnZWWLa2XxfAv; mock-up page https://claude.ai/artifact/FD2KqE5dTDCUpU9qVhPhC8. Recommendations taken as answers (Morgan 2026-12-22, "continue without the play test and just go with recommended"); Morgan confirmed them all on 2026-12-22 ("Go with all as recommended") and the round is closed. Runners and data: project files `vulcan/p8p-s4-mockup/`.

Measured on main `0dbaa56`, one 672-day run each, no input after day 1, starting laws and the harsh set of `docs/PLAY_PASS.md`:

| | Smoke 2 | Tallow 1 | Anvil 1 |
| --- | --- | --- | --- |
| Arrivals, starting / harsh (trades and kin aside) | 12 / 9 | 12 / 6 | 0 / 2 |
| Same day, village and reason in both, of the harsh arrivals after the first season | 7 | 3 | 0 |
| Village asks, starting / harsh (all "five bundles of herbs") | 4 / 4 | 2 / 2 | 0 / 1 |
| Estimate: arrivals, starting / harsh | 9.1 / 3.5 | 10.2 / 4.2 | 2.5 / 1.1 |
| Estimate: share of the shorter list found in both, after the first season | 19% | 31% | 20% |
| Estimate: throws where that is at most half | 93% | 86% | 86% |
| Estimate: the same if laws opened no new reasons | 74% | 78% | 88% |
| Estimate: groups the harsh laws put off (another may come instead) | 6.7 | 7.3 | 2.3 |
| Kinds of ask open; asks a year (estimate) | 6; 1.8, 2.4 | 10; 1.9, 2.4 | 8; 1.8, 2.4 |

- Estimates replay the rules below over those runs with 1,000 dice sets (2,000 for asks). They leave out trades and kin, regard, the town's way (the `draw` of a path) and the second visits.
- Wanderers came only on day 1 of a month; Smoke 2's first four groups were the same people on the same days under both sets. No arrival line named a law.
- On Smoke 2 with every village ask taken up, two of four were met, both fetched on their last day; one gift came, 56 days later, with that village's next stranger.
- Stores: no valley held soap or a barrel in the 21 months after the first season (Anvil 1 both, Tallow 1 harsh, Smoke 2 with asks taken up); firewood never reached 40 or candles often 20, so the counts below are small.

## Answers (V-399; recommendations)

- **q1 What laws do:** the Strangers law sets how many come; every other law changes who, and some open a reason nobody would have come for. Nobody is barred outright.
- **q2 Kept away:** at most one ledger line a season, citing the law.
- **q3 Refused in real need:** its trouble comes to the gate; refused twice, it is a cause for raids.
- **q4 Helped:** it helps back if the valley is short of food or sick, else it brings its gift on that visit; its people come more.
- **q5 How often:** about two asks a year across all villages, never two in 84 days (the village card rests 84, so every ask can have its card).

## Arrivals

- **Each day**, every pair of neighbour and reason throws its own die, from a new stream and always the same number of throws, so the same dice fall whatever the laws. The day's odds are today's month's odds over 28. The Strangers law scales them; the pairs share them by weight.
- **Weights:** a reason on the village's record 3; wandering 2 (3 with no record); a reason a law opens 5 (1 and 3 before V-426); each by nearness (60 over the days of road) and by regard (over 50).
- **Strangers law:** Open door ×2 (1.25 before V-426); Closed ×0.5, and the hungry and the sick ×0.5 again.
- **Who:** Rations: Short rations hungry ×0.5, harder ×0.2. Punishment: the stocks or harder opens "wants wrongs answered", feud ×1.5, wandering ×0.5. Work hours: long opens "wants steady work", wandering ×0.5. New ways: old ways only opens "keeps the old ways"; encouraged opens "has a new way to try". Feasts: few, wandering ×0.5; many, ×2 and opens "heard of the table". Sickness: sick-house ×1.5; Send them away ×0.25. Lord: Defiant opens "bows to no lord", moving ×1.5; Loyal, war ×1.5. Militia: war and feud ×1.5. The town's way keeps its `draw`.
- **Kept from today:** the hall rule for the first stranger, one group at a time, the shut pass, winter ×0.3, trades and kin by their own roads, the verdict at the green.
- **Let in when the valley is split:** the opened reasons join the Strangers law's `lets` at Open door only, as wanderers do; none is a `need`.
- The factors and opened reasons are content (`strangers.json`), one row a law setting.

## Asks

| Because | Asks for |
| --- | --- |
| hunger | a tenth of the food; in spring, 20 seed |
| sickness | 5 herbs; 6 soap |
| war | 2 spears |
| feud | a cask; a bed for a season (today's guest ask) |
| moving | 6 hides |
| mine | 10 candles |
| hold, fortress | 30 logs |
| port | 3 cloth |
| temple | 2 pots |
| village, hamlet, town, city | an axe |
| winter | 15 firewood |
| spring, summer | 30 stone |
| the valley is known for a good | that good |

## The second visit

- **Helped:** in need (food short or someone sick), help for that need; else its `gifts` kind on that visit, not with its next stranger.
- **Refused in real need** (food, seed, herbs, spears, a bed): one or two grown-ups come with nothing and say why, and are judged at the green as any stranger. Never a child sent alone. Refused twice: a cause for raids beside `hostileOf`'s, which leaves the valley's temper (V-380) as it was. An ask unanswered is refused, as today.
- **Refused something small** (the other eleven): a cold word, no ask for a year, its people come half as often.
- **Late:** regard −3 as today (V-243); no gift, no trouble at the gate.

## Defaults (the round's veto list; blank means each stands)

- A changed law is heard abroad after it has stood 28 days; until then the old setting is.
- At least 7 days between groups; the same village and reason rests 84 days.
- An arrival line names at most the two strongest draws, a law first, and cites that law's line.
- No kind of ask twice in a year from any village; one village at most twice a year (V-225 had once); asks at least 84 days apart.
- A village asks only for what the valley holds, has made or can make.
- An ask comes by someone on the home road; no stranger has to come first.
- What was asked is fetched within 7 days of being ready.
- The second visit comes 14 to 42 days after the ask is settled.
- A law never changes the verdict at the green.

## For the build

- `hostileOf(seed, content)` reads only the seed's records; the twice-refused need the world's `regard` rows too, for raid causes only.
- The village card must keep year 1 at 6 to 12 cards: re-run `npm run cards` on Smoke 2, Tallow 1 and Anvil 1.
- Measure the done-when in real runs on the three seeds. About one throw in seven misses it on Tallow 1 and Anvil 1 by the estimate; if a seed misses, report the count and do not pick another seed.
- Pace: harsh laws will leave valleys emptier (Smoke 2 ended at 4 people and Tallow 1 at 3 already). That is allowed; check the ledger still has stories.
- Every new history shifts long runs: tests that pin a stranger's day need their example found again, not loosened.

## Build (V-403)

- **Who comes (band):** `notice.ts` throws every pair's die each day at `strangers.draw.hour` on the stream `notice`, whether or not anyone may come, and the first pair to hit sets out (`come.ts`). The month's odds stay in `odds.ts`. `abroad.ts` keeps the table `heard`: each law as the neighbours last heard it, updated once a change has stood `notice.word` days. Rows of `strangers.json` `notice.laws` say, for some settings of a law, how many percent it makes of everyone (`all`) and of a reason (`who`), a reason it `opens`, and the words that draw and keep away. A valley with no neighbours keeps its monthly draw by the road (`strangers.ts` `drawRoad`).
- **Kept away:** a pair whose die would have hit with no laws at all, and did not only because of one that puts its reason off, gives the season's one `people.keptAway` line, citing that law.
- **Asks (asks):** `calls.ts` throws two dice a day on the stream `calls`: whether, and which. `asks.json` `village` is the list; a sixteenth, a bed, is the feud's turned-away guest (`guests.ts`). `raw` asks can always be gathered; `at` names a workplace that makes the thing; else some must lie free in the valley.
- **After it (asks):** `villages.ts` settles it and keeps what is owed in the `regard` row; `visits.ts` pays it.
- **Raids (story):** a `regard` row with `refused` at `asks.visit.raid` joins `hostileOf`'s causes, citing the last refusal.

Settled while building (small forks, WS-02):

- An ask met wipes the count of refusals and the cold.
- A second visit waits for an open pass; refused people also wait until no stranger is about and `notice.gap` days have passed.
- One visit is owed at a time: help, a gift or trouble on its way comes before a later one.
- A feud's guest asks for a bed as their village only when a village may ask; else as any guest, and nothing is counted.
- "Has made or can make" is: some lies free, its workplace stands (forge, loom, kiln), or anyone can gather it. Soap, casks, hides and candles are asked for only while some lies free, since goods are not made for an ask.
- Regard and cold move a village's share of the day's chance, not the day's chance itself.
- The asks begin once the hall stands, as strangers do.
- Saves from before do not open: the content changed (the existing rule).

Measured on the build, six 672-day runs, no input after day 1 (after the first season; trades aside, as in the table above):

| | Smoke 2 | Tallow 1 | Anvil 1 |
| --- | --- | --- | --- |
| Arrivals, starting / harsh | 5 / 7 | 7 / 6 | 7 / 4 |
| Same day, village and reason in both, of the shorter list | 3 of 5 (60%) | 4 of 6 (67%) | 2 of 4 (50%) |
| The same without second visits, as the estimate | 2 of 4 (50%) | 3 of 5 (60%) | 1 of 3 (33%) |
| Village asks, starting / harsh | 4 / 4 | 4 / 4 | 3 / 3 |
| Lines on who was kept away, starting / harsh | 0 / 3 | 0 / 2 | 0 / 3 |
| Living at the end, starting / harsh | 7 / 7 | 8 / 5 | 5 / 3 |

- The aim of at most half is met on Anvil 1 and missed on Smoke 2 and Tallow 1. The shorter lists hold 4 to 6, so one arrival moves a share by 17 to 25 points. Nobody answered any ask in these runs, so both sets had the same refusal and the same second visit.
- No kind of ask came twice in a year, and every arrival line names what drew them.
- Year-1 decision cards, asks answered: Smoke 2 11, Tallow 1 10, Anvil 1 11 (aim 6 to 12).
- `npm run same` (two years, starting laws), main `317e217` then this build: living at the end Anvil 1 6 then 5, Smoke 2 15 then 7, Tallow 1 20 then 8, Crow 1 6 then 12; story order match, highest pair, 0.79 then 0.82 (aim 0.6, missed before too); ambitions failed in life 24% then 33%; nothing to do, worst valley, 7% then 5%. Two valleys end at under half their size: fewer came than on main there. Phase 8P's balance step looks at it.
- None of these valleys has goblin neighbours, so the runs say nothing new of V-401 there.
