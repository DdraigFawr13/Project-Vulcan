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
