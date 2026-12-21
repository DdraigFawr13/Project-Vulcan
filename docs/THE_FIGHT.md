# The fight (Phase 8 Slice 2)

Detail for Slice 2 of `docs/phases/PHASE_8.md`; the design is `docs/THREATS.md` section 2 "The fight" and V-374. This file holds the mock-up's measurements and answers (V-376). How fights work today: `docs/WILD_AND_FLOCK.md` "Fight or flee" and `src/engine/herding/MODULE.md` (the cry).

## Mock-up (2026-12-21)

Round `questions-p8-s2-1` on the form inbox https://claude.ai/artifact/3uwwnUzqDvnZWWLa2XxfAv; mock-up page https://claude.ai/artifact/4z3exMjLbb5ZuyR8VmiiCu. Recommendations taken as answers (Morgan 2026-12-21 15:19 UTC, "Go with everything as recommended"); the round stays open for vetoes. A fresh reviewer read the page: 11 findings, 10 taken (a ten-decisions-by-nature table added and the missing outlaw fight said plainly; the sample night relabelled as invented, its tools corrected and the wolf's target made one who runs; carrying a child made a reason a grown-up weighs, not a task given; 117 decisions at 99 sightings; brawls named as the unarmed fight; options reworded so none is loaded; words explained; a zero bar no longer drawn), 1 left (ages are read from birth lines and birth years in the run files, not stored apart).

- **Measured (main `f783470`, levers left alone, three years each on `anvil/1`, `smoke/2`, `tallow/1`, 8 to 19 minutes a valley; scratch runner and data in the project files `vulcan/p8-s2-mockup/`):** people alive at the end 5, 17, 25. Wolf sightings 17, 69, 13 lines; 117 decisions at them, 30 to stand (26%), every one by a bold nature (hot-tempered, hardy, steady). Wolf attacks 0, 8, 2 (others answered the cry 0, 7, 0); wolves hurt 4 and killed 3, all in Smoke; bites 4, two deep or grave (Kolbur, Smoke); no death by wolf. Outlaw raids 0, 0, 44, seen once (Tallow, day 979); no outlaw ever fought. Brawls 0, 0, 18; one killing in the dark (Tallow). Every grown-up held a working tool (axe, pick, hoe or hammer), some a spear.
- **Found (hard limit broken today):** wolves fell on two small children alone in the open at night in Smoke (Ivardin day 923, Hrutdin day 980; both saved by others' blows); a baby of 107 days (Hrolil, Tallow, day 628) was named among those who stood with spear and axe; babies hold tools (Bolgar, Anvil, a bronze axe at 56 days). Cause: `flee.ts` `readyToStand` and `fight.ts` `exposed` have no grown check (`cry.ts` `hearers` has one). The build fixes all three whatever the answers (LESSONS 2026-12-21).
- **Estimated (not measured):** under q1's courage count from nature, what they held and the bold and armed beside them (spirits, skill and kin left out), about 61 of the 117 would stand. Wounds per 100 blows that land, deep or grave (grave): wolf bite or tool 45 (7) with no armour, 26 (4) with helm and coat, 17 (2) with helm, mail and shield; blade 60 (15), 38 (8), 25 (5); spear or arrow 55 (15), 53 (14), 23 (5); fists 10 (0). Built from today's bite numbers and the defaults below; tuned in the build.

## Answers (V-376; recommendations)

- **q1 Who stands:** each grown-up weighs reasons: a bold nature, a weapon in hand, others standing beside them, kin or a friend in danger and good spirits for; a melancholic nature, low spirits, a wound and being outnumbered against. Enough and they stand, else run or hide; the line names the biggest reasons.
- **q2 How a fight ends:** when one side breaks: a beast flees once hurt (as now); a person runs once deeply hurt or outnumbered two to one; nobody strikes one who is down.
- **q3 Outlaws caught raiding:** whoever sees it weighs standing as any fight; the outlaw runs once struck or outnumbered; kin and close friends of the outlaw never strike them; the raid is still charged at the moot.
- **q4 Arms and armour:** two new trades (V-076): a bowyer-fletcher at the carpenter's bench (bows; arrows with bone or iron heads) and an armourer at the smithy (helm, shield, mail). A bow hunts and fights. Made by want, like tools: anyone who has stood, been bitten or seen an attack wants arms. Stock levels and racks come with Slice 3. The tailor's leather coat counts as armour.
- **q5 Children:** beasts and foes never go for a child, and no child stands. A child in danger is the strongest reason any grown-up near them weighs: usually their parent, else the nearest, chooses to carry or lead them in and is then out of the fight; the line says who chose to.

## Defaults (the round's veto list; blank means each stands)

- Hide: one who neither stands nor can reach shelter in time stays in the nearest house with the door shut until the beast or foe is gone.
- Strikes go by hunting skill as now; no fighting skill until the Militia drills (Slice 3). A wolf still takes two blows to kill.
- A spear strikes first (from two tiles); a blade cuts deeper than a tool; a bow shoots once a minute from up to six tiles while a foe closes, and each arrow is used up.
- A new wound, pierced, for spears and arrows; blades and axes cut, hammers and fists bruise or break, beasts bite.
- A helm, coat or mail makes a wound to the part it covers one step lighter; a shield turns about one blow in three; mail covers what a coat covers and stops spears too. Armour is put on when someone chooses to stand with time to spare, never when fallen on unawares.
- Brawls stay as they are: fists, light wounds, one line.
- Every choice line names the two or three biggest reasons; each fight line cites the sighting, the cry or the raid.
- A fight is worked minute by minute only while it lasts; one fight row keeps its sides, minutes and how it ended.
- Memories as now: stood together, fought off, ran away, saw the attack.

## Build part 1 (V-378)

Engine only. Content `fight.json` (schema `FIGHT_SCHEMAS`); code `herding` `courage.ts`, `blows.ts`, `flee.ts`, `fight.ts`, `cry.ts`.

- **Children (q5, the hard limit):** a wolf never goes for a child or for anyone down (`fight.ts` `exposed`); no child weighs standing (`courage.ts`); a grown-up awake within `carry.near` (8) tiles of a child out of shelter, a parent first, else the nearest, chooses to take them in, runs for the child's shelter and is out of the fight; the line says who. A child holds no tool their child's work does not use and splits no firewood (`band` `tools.ts`, `crafts` `tend.ts`): that is how babies came to hold axes.
- **Who stands (q1):** weights bold 3, a weapon in hand 3, each of up to two beside standing or ready 2, grown kin or a friend in sight of it 3, good spirits (mood 6000 or more) 1; timid -3, low spirits (under 2000) -2, an open wound -3, outnumbered -2. Stand at 8 or more; ready to stand (an ally, one who hears the cry) at 6 on their own reasons. So bold and armed stand with one beside, not alone; with kin in danger, alone. Each choice in `wild.sighted` names its three biggest reasons ("Throkk ran for the lean-to (outnumbered)", "Arn chose to take Bera in"); the cry names each runner's.
- **Wounds by weapon and armour (q4, defaults):** a bite's part from wild's `bite.parts`, other blows' from `fight.parts`; a weapon's wound kind and light, deep, grave weights; a leather coat makes a bite, cut or break to body or arms one step lighter. Measured, 10,000 blows each (`blowOn`, deep or grave, grave, per 100): bite 45, 7 (coat 28, 4); fists 10, 0 (4, 0); axe or hammer 45, 7 (22, 3); blade 60, 15 (33, 6); spear 55, 15 (coat does not stop a point: 55, 15). A spear strikes first. New wound kind `pierced`.
- **The fight row:** table `fight` (kind, where, from, to, foe, sides, target, ended: killed, fled, bitten, unhurt), from the cry's start.
- **Measured (three valleys, levers left alone, `anvil/1` 1,008 days, `smoke/2` 979, `tallow/1` 811):** 98 sighting lines, 116 choices: 7 stood, 107 ran, 4 times a grown-up took a child in ("Gorek chose to take Ruhka in", Anvil day 843); no child stood or was fallen on; no child held a tool; 9 wolf attacks, 1 cry ("Skafar (steady, a hammer in hand, Rurikli in danger)", Smoke day 655). A sample line (Tallow day 601): "Ketvald stood (a spear in hand, Ulf in danger, Ulf beside him); Ulf stood (hot-tempered, a spear in hand, Ketvald in danger); ...". Standing is rarer than the mock-up's 30 of 117: a pack in sight outnumbers a lone pair; left to the balance slice.
- **Part 2 (next PR):** the armourer and bowyer-fletcher with helm, shield, mail, bow and arrows made by want; bows; outlaws caught raiding fought; a person breaking when deeply hurt or outnumbered.

