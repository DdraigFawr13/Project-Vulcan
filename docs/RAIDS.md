# Raids (Phase 8 Slice 5)

Detail for Slice 5 of `docs/phases/PHASE_8.md`; the design is `docs/THREATS.md` section 2 "Raids and sieges" and V-374 q2 (goods, beasts and tribute, no captives). Who may raid and how often is the storyteller's (`docs/STORYTELLER.md`, V-380); the bell, Militia law and guard posts are Slice 3's (`docs/THREAT_LEVERS.md`, V-378); who stands is the fight's (`docs/THE_FIGHT.md`, V-376). This file holds the mock-up's measurements and answers (V-381).

## Mock-up (2026-12-21)

Round `questions-p8-s5-1` on the form inbox https://claude.ai/artifact/3uwwnUzqDvnZWWLa2XxfAv; mock-up page https://claude.ai/artifact/8oyYS5AC8We3ppTKSMteQZ (raiders camped across the river from Smoke's green, their page, the Tribute law, all drawn into the live game at 390 px; sample lines; a three-valley table). Recommendations taken as answers (Morgan 2026-12-21 15:19 UTC, "Go with everything as recommended"); the round stays open for vetoes. A fresh reviewer read the page: 14 findings, 10 taken (the raiders' page ask tied to a recorded snapshot, the deadline said one way, kin from founders' pages only, new items marked New or Proposal, paying invites raiders back marked a proposal that adds to Slice 4's odds, Tallow's three neighbours said to come one at a time, options given a plain cost each, the hunger line cited by day, feud wins over famine, deaths shortened and words glossed), 4 left (the 7 of 116 stood is in THE_FIGHT "Build part 1"; q4's options are distinct; the page's script measured every tap at 44 px or more; the day-1 portraits are captioned).

- **Measured (main `ab44b75`, settings left alone, three years each on `anvil/1`, `smoke/2`, `tallow/1`, 5, 14 and 22 minutes; scratch runner and data in the project files `vulcan/p8-s5-mockup/`):** may raid (Slice 4's rule): Anvil Kraghthar (famine), Smoke Azgahold (feud), Tallow Fjorvik and Granstead (feud) and Hafholm (famine). In all three every such neighbour is under the valley's own lord; Smoke's founders Brokin, Rurikin and Skafar came from Azgahold (their person pages). End of year 2 (day 671): living 4, 10, 19 (grown 4, 10, 18), loose food 316, 285, 1 (Tallow: "18 of 18 have felt hunger two weeks running", day 652). End of the run (day 1,007): 0, 16, 29; Anvil died out to wolf bites on days 999 to 1,001; Smoke's and Tallow's loose food 0. Smoke on day 587 (after harvest): a fifth part of what a raider could carry is 606 food (528 cabbages), 43 carvings, 16 tools, 8 small goods.
- **Estimated (no raid code):** party at two thirds of the grown, 3 to 12, at most a fifth of the neighbour's people: end of year 2 Anvil 3, Smoke 7, Tallow 12; end of the run Smoke 8 (Azgahold has 40), Tallow 12. Night raiders carry 8 food a head (the outlaw raid's `count`): Kraghthar 24 of 316 in year 2; Hafholm 1 then, 0 at the end.

## Answers (V-381; recommendations)

- **q1 How raiders come:** by their need. Hungry folk (a famine on record) slip in by night for beasts and food and are gone by dawn; warlike folk (a feud or war) camp in sight, send one to ask tribute and wait up to a week before coming in to take it; a neighbour with both comes as warlike.
- **q2 Who answers:** a new Tribute law, Pay, Haggle or Refuse. The elder (else the most trusted grown-up) speaks for the valley and carries it out as they read it; under Pay each house carries its share to the green, as with the tithe, and some hide theirs. Night raiders ask nothing; no law answers them.
- **q3 How many:** about two raiders for every three grown-ups, at least 3, at most 12, never more than a fifth of the neighbour's people.
- **q4 The lord:** when raiders are the lord's own people, the elder pleads at the reeve's next visit; with the lord's favour high he forbids them and that neighbour raids no more for three years; with it low, nothing. Either way a line and a tale.
- **q5 On screen:** the alert line names them (the bell lights if rung); the camp is drawn and named on the map; a tap on a raider or the camp opens their page (who, why from their record, what they ask and by when, what the Tribute law will do, kin here, the lines so far), like the reeve's page.

## Defaults (the round's veto list; blank means each stands)

- No captives: raiders take goods, beasts and tribute, never a person; they never strike a child or anyone down; a child near them is taken in by a grown-up, as in the fight.
- New: they ask about a fifth of what a raider could carry (the storyteller's wealth count); hungry folk food and beasts, feuding or warring folk metal, tools, cloth and beasts.
- New: the camp is on the road from their home, about 20 tiles from the green and in sight of it; while it stands nobody comes in by that road (strangers, the pedlar, the reeve), and beasts at pasture on that side may be driven off.
- Warning: a guard at a guard post or watch post sees them and rings the bell, else whoever first sees them raises the cry; night raiders nobody sees are found at the store or the fold.
- Proposal: under Haggle the elder offers half; the raiders take it if as many of the valley keep arms as they number, else ask the whole again, and the elder weighs paying or refusing by nature.
- New: a siege ends when paid, when the week runs out and they come in (a fight), or when they break (half hurt deeply, or outnumbered two to one).
- New: raiders who come in go for the store, the barn and the pens, never a house where someone shelters; whoever stands between is fought.
- New: folk of the valley from the raiders' place never strike their kin, may carry more under Pay, and others trust them a little less for a season.
- Proposal (adds to Slice 4's odds): paying brings that neighbour back sooner (twice the odds for two years); breaking them keeps them away three years; each raid joins that neighbour's line on the Region map and becomes a tale.
- New: a raider left down is tended and sent home once able, or buried under the Dead law; never kept.
- Proposal: no torches until Slice 6; then raiders refused may fire an empty roof, never a house with someone in it.
- Each raid's first line names the neighbour and quotes its record; the skip-ahead stops on it (the Attacks stop).
- From Slice 3 (V-386): stake fence, gate and traps (`docs/THREAT_LEVERS.md` defaults).

## Build, engine (V-432, 2026-12-26)

Engine module `raid` (`src/engine/raid/MODULE.md`), content `raids.json`; the fight's side is herding `raiders.ts`. Built as the answers and defaults above, with these points settled in the build:

- **The answer comes a day after the ask,** not at once, so the tribute card (pay, offer half, refuse; the setting in force is what saying nothing does) has a day to change the Tribute law. A law changed while they still camp is answered again. The card comes every time raiders ask, rest limit or not.
- **The ask:** a fifth of the metal ingots, tools, cloth, leather and clothes in store taken together; where that is less than one thing for each raider, a fifth of the food too. With nothing here they want, they go home.
- **Tempers:** a village refused in need twice comes hungry, by night. Raiders wait out a snowed-shut pass, and never come to a valley with no grown-up left.
- **Stops:** only the first line (camped, came by night) and the coming in stop time; the ask, the answer, the fight and the taking do not.
- **The held road:** strangers, callers, pedlar, market carts, buyers and kin stay away or wait; the reeve sets out the first clear morning; a lord due that day stays home and sends him.
- **Standing:** the ready beyond the two the fight counts each face a raider of their own, so many together are not "outnumbered". Those who keep arms and come but will not stand are named with their reason. With raiders in the valley the bell gets those who keep arms out of bed, and food waits; raiders the bell answered are seen, even when nobody stands.
- **Names:** no raider bears the name of anyone living here.
- **Trust:** folk from the raiders' place are trusted 2 less for 84 days.
- **Not built:** kin carrying more under Pay; shares walked to the green (they leave the store at once, less what those who refuse the law keep back); raiders making for the barn or pens (they walk to the store; beasts are driven off from any pasture); burial of raiders by the Dead law.

Measured on the build, 672 days (two years), settings left alone, beside main `7aa9b06` on the same valleys (runner and data in the project files `vulcan/p8-s5-build/runs/`):

| Valley | Raids | Living, main then build | Alerts by year, main then build |
|---|---|---|---|
| `anvil/1` | 1: Kraghthar, hungry, 8, day 430 | 17, 18 | 12 and 26, 12 and 35 |
| `smoke/2` | 1: Azgahold, warlike, 8, day 628 | 12, 12 | 14 and 12, 14 and 14 |
| `tallow/1` | 0 | 9, 9 | 10 and 19, 10 and 19 |

- **How often:** an earlier build of the same day, three years: Anvil 3 (days 430, 732, 986), Smoke 3 (628, 763, 890), Tallow 0. No raid in a first year. Anvil no longer dies out (22 living on day 1,007; the mock-up's 0 was on older main).
- **Sizes:** 8 where the mock-up estimated 3 (Anvil) and 7 (Smoke), as both valleys have grown since; Anvil's third year 12.
- **What they take:** Kraghthar 64 grain and 2 beasts; Azgahold 1 wool tunic, 60 cabbages, 4 fare and 3 turnips. Each raid adds one or two alerts.
- **Fights, with raids drawn often (6 a year):** under Refuse and The willing, all 4 of Smoke's raids ended with the store taken, one of them past the one person who stood. Under Every able, Anvil's 4 who stood broke 7 night raiders: one died and three were tended and walked home a week later.
- **Misses:** (1) with no guard post nobody sees night raiders, so the loss is found in the morning, and each raid of Anvil's went so. (2) Under Haggle, the start, no valley had as many armed as the raiders, so half was never accepted and the elder paid the whole every time. (3) Every raiding neighbour here is under the valley's own lord, as in the mock-up, and every plea was refused (favour under 60).
- **Saves** from before do not open (content changed).

## Build, screen (V-433, 2026-12-26)

- **On the map:** raiders are cloaked figures, an iron axe in hand when they come armed; the hurt lie where they fell. A camp is two hide tents and a fire (drawn by code, `render/tents.ts`), its name over it at every zoom.
- **Their page:** a tap on a raider or the camp opens the reeve's kind of page: who, what they do now, why (the record, with why?), what they want and by when, what the Tribute law and the elder would do or have done, kin here, their lord, and the lines so far.
- **Region:** a neighbour who raided says how often, when last and how it ended, with why?.
- **Test mode:** "Bring raiders" begins a hostile neighbour's raid at once (`tests/browser/raid.spec.ts`, 390 px).
- **Not built:** nothing marks the hungry who come by night on the map; the alert and a tap say who they are. An open raiders' page is not refreshed while time runs, as the reeve's is not.
