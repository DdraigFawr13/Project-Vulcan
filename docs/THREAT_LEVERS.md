# Defence levers and works (Phase 8 Slice 3)

Detail for Slice 3 of `docs/phases/PHASE_8.md`; the design is `docs/THREATS.md` section 2 "Defence" and V-374; the fight these levers feed is `docs/THE_FIGHT.md` (V-376). This file holds the mock-up's measurements and answers (V-378).

## Mock-up (2026-12-21)

Round `questions-p8-s3-1` on the form inbox https://claude.ai/artifact/3uwwnUzqDvnZWWLa2XxfAv; mock-up page https://claude.ai/artifact/USehhazfJQK4AS1xKZjVRc (taste board of four looks for a fight drawn on Smoke's map with the game's sprites; the bell, the Militia law and the Defences row drawn into the live game at 390 px). Recommendations taken as answers (Morgan 2026-12-21 15:19 UTC, "Go with everything as recommended"); the round stays open for vetoes. A fresh reviewer read the page: 13 findings, 12 taken (a child's shelter made a reason a grown-up weighs, as V-376 q5, with a lone child going into the nearest house; gates shut only with nobody of the valley outside; traps made a proposal the build must test; q4 marked as a change to the spec; additions to the spec marked New or Proposal; unbacked numbers replaced from the runs; the sample ledger made consistent with the screens; each option given its own case; taste tags enlarged), 1 left (tap sizes: the reviewer's estimate from pixels; the script measured every button at 44 by 44 px or more).

- **Measured (main `081569c`, levers left alone, three years each on `anvil/1`, `smoke/2`, `tallow/1`, 9, 17 and 21 minutes; scratch runner and data in the project files `vulcan/p8-s3-mockup/`):** living at the end 5, 17, 25 (grown 4, 15, 24); houses 9, 15, 21; the hall's floor 20, 24, 24 tiles (stone in Anvil, wood in Smoke and Tallow); the biggest shelter is the tavern in Smoke and Tallow (24). Threat lines: wolves seen 17, 69, 13 (on 7, 21, 10 days); wolf attacks 0, 8, 2; outlaw raids 0, 0, 44. At those lines, of everyone on the surface, 40%, 42%, 31% were out of doors, half of them within 4, 2, 4 tiles of a house (farthest 12, 37, 36); from the hall, half were 11, 30, 38 tiles or more away (farthest 25, 75, 76), measured against where the hall stands at the end.
- **Estimated:** grown-ups who would keep arms by nature (bold, not melancholic, as V-376 weighs them): 2 of 4, 8 of 15, 10 of 24. One person standing a floor tile for what a shelter holds.

## Answers (V-378; recommendations)

- **q1 How a fight looks:** marked: a dashed ring in rubric and bone round the fight's ground while it lasts, a small rubric mark over each foe, an iron mark over each who stands, a dotted trail for each who runs to shelter, blood left on the ground after (taste board B).
- **q2 The bell's place:** a 48 by 44 px plate at the right end of the alert line, always there; one tap rings, a second stands it down; ember while it rings.
- **q3 Who rings:** the player, and anyone standing guard at a guard post who sees a threat coming.
- **q4 Where the rest go:** to whichever is nearer, the named safe place or their own home (amends THREATS §2, which sent everyone to the safe place).
- **q5 The Build sheet:** one Defences row (1 to 4, like the others); its line names the next work the colony would put up and why; colonists choose the place (V-049).

## Defaults (the round's veto list; blank means each stands)

- Militia law settings: None (the start); The willing (nature, wounds and memories lean them to keep arms; nobody is asked); Every able (each grown-up not hurt or sick weighs it like any law).
- No child is militia, handed arms or sent towards a threat; on the bell a child in danger is the first reason any grown-up near weighs (V-376 q5); a child with nobody near goes into the nearest house.
- Militia take arms from the nearest rack, else keep what they hold. New: they head where the threat was seen, or to the green; near the foe each still weighs standing, keeping arms counting strongly for it.
- New: the bell stands down an hour after the last foe is out of sight, or when the player stands it down; every ring and stand-down is a line naming who rang it and why.
- The safe place: any built house, the hall, the tavern, a store or a rock room; its page shows about how many it holds; the overflow goes to the next biggest; none named means each goes home.
- Weapon racks in the safe place and the hall, filled by stock levels; spears, bows, arrows, helms, shields and mail join the Stock sheet.
- New: once a guard post stands, the militia weigh standing guard there at night, one at a time; the guard sleeps late. New: a watch post on high ground sees twice as far.
- New: walls and gates are asked only after a raid or an outlaw's theft: a stake fence round the town first, stone later; a gate is shut only with the foe in sight and nobody of the valley outside.
- Proposal: traps dug only on the ways beasts or raiders came, beyond fields and pastures; the build shows by test that no person or beast of the valley falls in one.
- New: militia drill an hour on the green once a week; fighting skill grows only from drills and fights.
- Every lever works while paused.

## Build part 1 (V-384)

Engine module `defence` (`src/engine/defence/MODULE.md`), content `laws.json` `militia` and `words.bell`, `fight.json` `defence` and `courage.weights.militia`; screens: the bell plate (`src/ui/play.ts`) and the Militia law's "When the bell rings" block (`src/ui/bellrows.ts`).

- **The Militia law:** None (the start), The willing (those who obey keep arms; ask 20, bold natures and stood, fought-off and saw-attack memories lean for it, melancholic against), Every able (ask 6; obey or grumble). No child, nobody hurt (down or an open wound) and nobody sick keeps arms. Keeping arms is a courage reason worth 3 ("keeps arms"), so a militia member with a weapon and one beside them stands.
- **The bell (q2, q3 the player's part):** a 56 by 44 px plate at the alert line's right end, ember while it rings; `ringBell` writes "Bell rung: {why}." (the pack and where, else "no foe in sight"), citing a sighting of the last hour; it stands down 60 minutes after the last foe in sight of anyone ("an hour after the last foe went out of sight", or "no foe came in sight within the hour"), or at a second tap ("you let it fall quiet").
- **Where the rest go (q4):** `setSafe` names the safe place from the built houses nobody calls home and the hall (the Laws sheet lists them biggest first with "Each to their home" first, and says about how many the named one holds, one a floor tile); each goes to the nearer of it and their own home; a full safe place sends the overflow to the next biggest; the homeless to the nearest shelter with room. A child with a grown-up near is taken in by a parent first, else the nearest free grown-up ("Arn took Bera in at the bell."); a child with nobody near goes into the nearest house (never the sick-house). Carrying and tending the hurt go on; at bedtime, hungry or thirsty, people see to it and come back after; a newcomer is called in like the band.
- **The militia (new):** walk to where the foe was last seen, else the green, and wait within 3 tiles (doing `muster`); near the foe each weighs standing as ever. Racks are part 2, so they keep what they hold.
- **Measured (one year each under The willing, levers otherwise left alone; the bell rung on a copy at 10:00 every 120 days, counted an hour later; scratch runner in the project files `vulcan/p8-s3-build/`):** `smoke/2` keeps arms 4 of 5, 3 of 5, 5 of 7 grown-ups; `tallow/1` 3 of 5, 6 of 8, then 0 of 11 at day 359 and 0 of 10 at day 364 (every answer turned in the first winter). An hour after the bell, 1 to 4 kept arms at the green; those in a mine stay below (not on the surface). No pack came in sight of anyone in either year, so the militia's standing reason was not seen in a real valley (held by `defence.test.ts` and the fight tests).
- **Left to part 2:** guard posts and a guard who rings, weapon racks and arms on the Stock sheet, the Defences row and its works (watch post, stake fence and gate, traps as a tested proposal), drills, and the fight's look on the map (q1). An outlaw raid is not yet a foe the bell sees (Slice 5 raids).

## Build part 2 (V-385)

Engine `defence` `works.ts`, `guard.ts`, `drill.ts` (`src/engine/defence/MODULE.md`); content `fight.json` `defence` (`row`, `works`, `post`, `watch`, `guard`, `drill`, `next`), `buildings.json` pieces `guard-post` and `watch-post`; screens: the Defences row (`src/ui/defencerows.ts`, worker `defencerow.ts`). Stand-in art by `tools/draw-defence.mjs`.

- **The Defences row (q5):** one row on the Build sheet, 1 to 4 (starts 3, normal); its line says what the colony would put up next and why ("No militia: ...", "Nothing yet: no foe has come near the town.", "A guard post on the side the grey pack came from, because ..."); each work asked shows standing or planned, why, and Show. Set after the Houses row, its works wait while a house's plans are open.
- **The guard post:** asked once the pack came near the town (a sighting, or its visit to the edge, midden or fold) under a Militia law that is not None, at the town ring's edge on the side it came from (`build.workWanted`, citing the sign). Builders make it of 4 logs.
- **The watch post:** asked once the guard post stands, on the highest open tile within 10 tiles of it at least 4 m above it; none: "No high ground near the town for a watch post." 8 logs.
- **The guard (q3, the guard's part):** from dusk (17:00) to first light the fit militia member who has stood guard least keeps watch at the watch post, else the guard post (`defence.guard`), and sleeps until 11:00. A foe in their sight (8 tiles by day, 4 at night, twice that on the watch post) rings the bell in their name, citing their line, wherever they are, on the way or driven off by the pack. A coward on the path (6E) never stands guard.
- **Drills:** on the week's last day, 17:00 to 18:00, those who keep arms and are up go to the green and drill, a minute of fighting practised each minute (`defence.drill` names them). Every blow in a fight practises fighting too, and a strike counts the better of hunting and fighting.
- **Measured (one year each under The willing, levers otherwise left alone; scratch runner in the project files `vulcan/p8-s3-build2/`):** guard post asked on day 143, 323, 324 (`smoke/2`, `tallow/1`, `anvil/1`) and built within 1 to 6 days; the watch post 2 to 4 days after; guard nights 182, 31, 39; drills 36, 50, 49; fighting levels at the year's end 0 to 4, 2 to 5, 2 to 5. In Smoke the guard rang the bell at 2 of the 4 pack visits after the post stood (the other two came on nights with nobody keeping arms: 2 of 7 at the year's end); Tallow and Anvil saw no visit after their posts stood. A first trace found the guard going to the drill and the moot instead of the post, and the watch post 20 tiles off the pack's side, so the bell never rang; both fixed before these numbers.
- **Left to part 3:** weapon racks and arms on the Stock sheet, stake fence and gate, traps as a tested proposal. Part 4: the fight's look on the map. Real art for the guard post, the watch post and the bell plate's icon waits for the Slice 10 art pass.

## Build part 3 (V-386)

Engine `defence` `rack.ts`; content `fight.json` `defence.rack`, six `work.json` Stock rows, piece `weapon-rack` (stand-in art, `tools/draw-defence.mjs`).

- **Stock:** spears, bows, arrows, helms, shields, mail: None (start), Some (2; arrows 24, mail 1), Plenty (6; arrows 72, mail 4), counting what the racks hold.
- **Racks:** under a Militia law, once a row is above None, the Defences row asks a rack at the hall, then the named safe place: by a wall inside, else beside a full house. The armourer and bowyer fill them to the level with nobody's own want (spears only for racks), citing the level. Racked arms are no free tool.
- **The bell:** each militia member first takes what they lack from the nearest rack ("Uzgoth took a bronze spear, a bow and a helm from the rack at the hall at the bell."), else keeps what they hold, and keeps what they took.
- **Measured (one year, The willing, spears, bows, arrows, helms at Some; runner `vulcan/p8-s3-build3/`):** rack asked day 100, 86, 109 (`smoke/2`, `tallow/1`, `anvil/1`), built in 1 to 3 days; 2, 4, 8 pieces made for it; spears only in Anvil (bronze). Anvil's two militia armed from it at the day 244 bell; Smoke's one bell armed nobody (not traced). A first run found every hall room full all year and no rack; hence beside the house.
- **Left:** fence, gate, traps go to Slice 5 (2026-12-22); part 4 the fight's look; rack art at Slice 10.

## Build part 4 (V-387)

Engine `herding` `look.ts` (pure reads), the `fight` row's `blood`; content `fight.json` `defence.look`; worker `wild.ts` `fightView` (snapshot `fight`); map `src/render/fightmarks.ts`; token `--blood`.

- **The fight (q1, taste board B):** a foe is a predator away from its den within 8 tiles (`look.near`) of one who stands, answers a cry, is fallen on or musters at the bell. While one is, the map draws a dashed ellipse, bone under rubric, round the foes and those who stand; a small rubric point over each foe; an iron plate over each who stands. All follow the drawn sprites.
- **Running:** each who flees or goes to shelter at the bell shows bone dots along their next 8 steps, with or without a foe near.
- **Blood:** a fight row keeps how many wounds it drew (bites and a hit on the wolf; blows either way with an outlaw). Two drops a wound, up to eight, lie where it was fought, fading over 3 days (`look.blood`), under trees and people.
- **Test mode:** "Show a fight" on a tile lays one at once (two stand, the wolf three tiles off, a third runs, a fight's blood), since a real one waits on a hungry pack by night; `tests/browser/fight.spec.ts` checks it at 390 px.
- **Measured (one year each under The willing, levers otherwise left alone, the map's read taken every minute; runner `vulcan/p8-s3-build4/`):** `smoke/2`: a fight marked in 166 minutes over 54 stands, 51 of them on day 143 (4 wolves, 1 to 3 standing, often 1 to 2 minutes each, so the ring lingers 1.5 s fading rather than flicker); runners shown 307 more minutes; one wolf fight (day 290, bitten) left blood 3 days. `tallow/1`: no fight; runners 2 minutes.
- **Left:** a tap on blood opens nothing new (the fight's line is in the ledger); outlaw raids mark only their blood until Slice 5 makes raiders foes; real art for the marks waits for the Slice 10 art pass, if Morgan wants it.

## Build part 5, fence, gate and traps (V-389, with Slice 5)

Engine `defence` `fence.ts`; content `fight.json` `defence.fence`, `defence.trap`, pieces `stake-fence`, `fence-gate`, `pit-trap` (stand-in art, `tools/draw-defence.mjs`); `storyteller.json` `defences.works` fence cut 0.1.

- **The fence:** asked by the Defences row only after a raid or an outlaw's theft (`outlaw.raided`, `raid.came`, `raid.fought`, `raid.took`), under a Militia law not None, after the posts and racks: a run of 7 stakes on the town ring's edge across the way the trouble came, the gate its middle piece, one `build.workWanted` citing the raid; logs, like the posts.
- **The gate:** shut (`defence.gateShut`) while a foe (a wolf or bear away from its den, or a raider coming in) is in sight of anyone up and nobody of the valley is farther from the green than the gate; open again with a line saying why. No piece blocks a way yet: the fence cuts the raid odds and the gate is told, but nothing is shut out (a fence that stops feet waits for the walls, Slice 10 or later).
- **Traps (the proposal, tested):** one pit a way the pack or raiders came, 3 to 11 tiles past the town ring, never on a field, pasture or road; only a pack animal springs one (wounded, else killed, `defence.trapWounded`/`trapKilled`), and the pit is asked again. `fence.test.ts` holds that no person and no kept beast falls in one.
