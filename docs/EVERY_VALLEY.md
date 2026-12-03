# Every valley its own

Detail for Phase 6U (`docs/phases/PHASE_6U.md`), from the runs-same review (V-266) and its spec form (V-267, every recommendation). Each slice's build thread reads its own section. Choices settled on the spec form are marked (form qN).

What the game does today, read from the code on 2026-11-30 (main `b711c67`): a grown-up with no job strolls (`people/mind.ts`, `doing: ''`), counted as idle in work hours by `people/idle.ts`; the moot turns a week's idle share into slack-season work (6D, V-248). Ambitions are three entries in `self.json` (`masterwork`, `trade`, `house`), checked every 28 days, and nearly all are met. Callings are `callings.json` entries (four bright, the rest 6E's dark paths); 6E's push lowers a path's bar after 84 quiet days (V-250 q6). A faction forms only against a law moved off its custom (`colony/faction.ts`, V-159). Resources the map knows: `resources.json` (copper, iron, silver, gold, stone, clay, salt, gems, fertile-soil, timber, game, fish, reagent, sulphur, obsidian). Nothing yet gives a valley a trade of its own or a word it is known for.

## Systems (VR-62)

### Pastimes and home projects (Slice 2)

- **Owns:** `pastimes.json` entries (id, who: traits, memories, ambition, age; where; what it leaves; minutes) and a person's current pastime. Leaves: home wear mended, a garden bed (food), fish or a rabbit (food), a carving (furniture or a gift item), a skill step (`practise`), a courtship step (family), a visit (bond), a walk (a scouting step, 6W known land), a hand for a neighbour (their job's minutes).
- **Reads:** traits, memories, bonds, ambitions, the season and hour, `hoursOf`, jobs waiting.
- **Lever reused:** work priorities (a pastime never takes a person whose priorities name waiting work) and the work-hours law. No new lever.
- **Fact homes:** what a pastime does lives in its entry; the engine only picks and runs it.
- **Fails:** no tools, no water near, night, winter (indoor pastimes then); a pastime away from home stops at dusk.
- **Test:** a waiting job of the person's priority ends the pastime within the minute; a child's play stays within sight of a grown-up.
- **Spare time stays visible (form q4):** pastime minutes still count as spare for the moot's slack-season work, so pastimes never hide a town with too little to do.

#### Slice 2 mock-up (V-273)

Form https://claude.ai/artifact/EHVUGsowci41TANxX2kVSs (collection `past1`; source and run data `/mnt/project-files/vulcan/6u-s2/`). Measured on main `b4ab2e6`, 2 years, picker valleys, sampled every 10 minutes: grown-ups have nothing to do (`doing` '') 40, 44, 47 and 44% of work hours on anvil/1, smoke/2, tallow/1, crow/1, and rest (`relax`) another 4 to 6%; about half of idle spells last 2 hours or more, 12 to 16% under 30 minutes; of that free time 15 to 29% falls in winter and 7 to 10% after dark; evenings are free 73 to 75% of the time; children are out of 12 tiles of every grown-up for 5 to 9% of their free time.

- **Picking (q1, q1b):** each grown-up holds two favourites, from their traits, kept for life unless a heavy memory changes them (grief: walks alone; newly wed: mending at home); an unfinished ambition adds practice. Traits: restless walks, snares; solitary fishing, whittling; sociable visits, a hand; cheerful a hand, visits; melancholic walks, whittling; hardy snares, walks; steady mending, tending fields; devout visits, mending; greedy fishing, snares; hot-tempered snares, a hand. Winter and after dark: whittling, mending, visits, practice only.
- **What it leaves (q2, q3, q4):** fishing and snares at half a worker's rate (`work.json` `fish`, `hunt.snare`), to the store, stopping at the Food row's level; a carving takes one log and goes as a gift (memory `gift-from`) to a friend or child, spares on the next cart; tending adds a little to the valley's fields and herb beds at harvest, nothing new on the map; mending is clothes (houses have no wear); a walk is a step of known land; a visit is time together; a hand is a neighbour's job minutes.
- **Lines (q5):** one when someone takes up a pastime, naming the trait or memory, and one when it leaves something notable (a gift, a first catch, a find); none per hour.
- **Children (q6):** play within 12 tiles of a grown-up; tag along with a parent's pastime for a small skill step.
- **Mishaps (q7):** now and then a walker meets an animal (wild), a whittler nicks a hand (health wounds).
- **For the builder:** set `doing` to `pastime` so `tools/same-run.mjs` counts it; add it to `idle.ts`'s idle count (form q4), to family.json `leisure` so closeness still grows, and to whatever reads `relax` for the recreation need. Estimates on the form (two years: 120 to 620 fish, 130 to 200 hares, 200 to 310 carvings) assume one hare per 20 hours and one carving per 24 hours; the build sets these in content and reports the measured numbers. Done when nothing to do is under 15% of work hours on the four valleys by `npm run same`.

#### Slice 2 as built (V-274)

Module `src/engine/pastime`, numbers in `pastimes.json`. Differences from the mock-up: a pastime gives way at the person's next look for work (30 minutes), not within the minute; no pastime while cold or wounded (warmth and healers first); whittling uses only spare logs; visits stay in camp; a gift is a memory, not an item, and skips babies; tending shows as hours on the Fields sheet; herb beds wait for a herb bed on the map. Two-year numbers: `/mnt/project-files/vulcan/6u-s2/after-build.md`.

### Valley leans (Slices 3 and 4)

- **Owns:** `leans.json` entries and per-valley lean state (open, known, failing, gone, since, line).

| Lean | Opens from (land within reach of the green) | Trade and building | Draws | Known-for word |
| --- | --- | --- | --- | --- |
| Fish | river or lake tiles with fish | fisher, smokehouse | fish carts, a net-maker stranger | fish |
| Wool | a flock of 8 or more | fuller, a fulling floor | wool carts, a dyer | wool |
| Timber | old wood | sawyer, a saw pit | timber carts, a carpenter | timber |
| Stone | a stone face | quarryman, a stone yard | the lord's asks for stone, a mason | stone |
| Ore | a seam found (6W) | miner, smelter | ore carts, a smith | iron (or the ore) |
| Game | game in the woods | hunter, a drying rack | fur carts, a trapper | furs |
| Salt | a salt spring or lick | salter, salt pans | salt carts, pedlars | salt |
| Holy spring | a spring with a tale | keeper, a well-house | pilgrims | the spring |

- **How a lean is earned (form q2):** the land opens a lean; the valley becomes known for it when its goods pass a bar over a year and a cart or the reeve carries the word, with a line. Up to two leans held; a third pushes out the weakest.
- **What a lean changes (form q3):** its trade and building, which carts and strangers come, the lord's asks, and the word in the town's name list and title line.
- **Reads:** map resources, flock, known land and seams, market carts, lord asks, town names.
- **Lever reused:** stock levels and priorities (the player can starve a lean of hands), the Build sheet row its building adds.
- **Fails:** fish fished out, flock lost, wood felled, seam worked out: `lean.failing` with its cause; after a year under its bar it is gone and the valley may turn to another.
- **Test:** no lean opens without its land; a failed lean's line names its cause.

#### Slice 3 mock-up (2026-12-02)

Form https://claude.ai/artifact/GGPgpoQcWovRq7TAm6AyVD (collection `lean1`, q1 to q6 and `else`; answered 2026-12-02 14:38, every recommendation, no notes, V-276). Source, pictures and scripts: `/mnt/project-files/vulcan/6u-s3/` (`build.py`, `config.js`, `data/measure.mjs`, `data/land.mjs`). Runs on main `5030785`, 2 to 4 years (stopped for the pause): Anvil 1 and Smoke 2 three years, Tallow 1 and Crow 1 two, Ledger 1 and Glen 1 four.

- **Land (measured):** lake tiles within 40 of the green 303 to 546; trees within 80: 490 to 3,399; rock tiles within 80: 396 to 3,458; most flock 1 to 17. Every valley has river by its green and exactly 80 trees within 40 at the start.
- **Finding:** the trees within 40 of the green were felled in year 1 on all six (0 to 14 left), so timber must read the wood within 80.
- **Recommendations:** q1 opens: fish from 450 lake tiles within 40 (narrows the spec's "river or lake", else fish opens everywhere), timber from 1,500 trees within 80, stone from 1,000 rock tiles within 80, wool from a flock of 8; gives Anvil fish, timber, wool; Smoke timber, stone; Tallow timber, wool; Crow stone, wool; Ledger fish, wool; Glen fish, stone, wool. q2 known: a year's 300 fish, 15 fleeces, 30 logs or 50 stone carted away, then a cart or the reeve carries the word (on paper: five known leans on four valleys, four kinds). q3 an open lean gives its work and a small work place on the Build sheet; known brings carts, a tradesman, the lord's ask and the title word. q4 small works: a smoke rack, a fulling floor, a saw pit, a stone yard. q5 fails: fish fished out two years running (new: each lake's fish fall with catches and come back each spring), wool under 8 head for a season, timber when the wood within 80 is under a third (a guess, unmeasured), stone never in part 1; failing a year, gone. q6 known brings all of it now: a buyer cart a season from the nearest neighbour wanting it, one tradesman by the Strangers law, one lord's ask a year, the title word; rates the build's to tune.
- **For the builder:** keep leans in a `lean` table with `kind` so `tools/same-run.mjs` counts them; re-measure the bars once pastime fishing (Slice 2) is in.

#### Slice 3 as built (V-280)

Module `src/engine/lean`, numbers in `leans.json`. Differences from the mock-up: wool fails after half a year under 8 head, not a season (the autumn cull put flocks of 8 under the line every winter); work places are planned from the Hamlet, never for a failing lean, and take a fifth off fishing, herding and tailoring, felling and carpentry, quarrying and dressing stone; the lord's lean ask comes beside his own ask, once a year; a buyer takes fish only above the Food row and leaves 10 fleeces; a gone lean stays gone (turning is part 2). Lakes hold a fish a tile, but anglers mostly fish the river by the green, so no lake was fished out in four years.

Four years on main `765491f` plus this slice: Anvil 1 opened fish, timber and wool, known for timber (year 2, 56 logs carted, the reeve) and fish (year 2, 304 fish), wool failing and back each year at 7 to 8 head; Ledger 1 fish and wool, both known in year 4; Smoke 2 timber and stone, never known (carts took 12, 7, 0 and 0 stone a year); Crow 1 stone and wool, wool failing in year 3 with 1 head left (the run stopped after 3 years). Four kinds open and three known across the four valleys. Stone's bar of 50 carted is not reached: carts take little stone while plans and the Stone row hold it. Slice 4 or the balance pass should look at it.

#### Slice 4 mock-up (2026-12-03)

Form https://claude.ai/artifact/GBk9LoSv7MqSJc37DzitJu (collection `lean2`, q1 to q7 and `else`; every recommendation, by Morgan's 2026-12-03 "finish off phase 6 as you recommend for all", V-279). Source, pictures and scripts: `/mnt/project-files/vulcan/6u-s4/` (`build.py`, `config.js`, `game.py`, `data/measure.mjs`, `data/sum.cjs`, `data/pics.py`). Runs on main `765491f`, 3 years on Anvil 1, Smoke 2, Tallow 1, Ledger 1, Glen 1 and 2 on Crow 1.

- **Land (measured):** ore riches rich on Anvil, Crow, Ledger, Glen, below middling on Smoke, poor on Tallow; salt seams found in year 1 on Anvil (61 steps), Crow (62), Glen (51), Ledger has 16 salt faces within 80 unfound, Smoke and Tallow none within 80; deer, boar and goats at the start 48, 112, 74, 47, 18, 30; the water-aura spring at 80 (Tallow, unfound), 97 (Ledger, past the scouts' 90) and 24 (Glen, found year 1).
- **Doing (measured):** ore dug only to meet the stock level, then nothing (Anvil 240, 40, 0; Crow 176, 240; Glen 132, 20, 0); salt likewise (Glen 84, 0, 0); deer, boar and goats killed 41 to 64 a year on Tallow and Smoke once grown; Smoke's herds 122 to 87 in its first hunting year. Wild sheep are hunted too and are left out of the game counts.
- **Recommendations:** q1 opens: ore where the riches line says rich in ore and a seam is found; salt from a found salt seam; game from 60 deer, boar and goats at the start; the holy spring (the spring by the water aura) once found. q2 known, counted from year 2: a year's 200 ore dug, 60 salt dug, 40 deer, boar or goats killed; the spring once half the living (8 or more) know its tale; then a cart or the reeve carries the word. On paper with part 1: Anvil timber, Smoke stone and game, Tallow game, Crow wool and ore, Ledger fish and wool, Glen none. q3 small works: an ore floor by the shaft, a drying rack for hides and meat, a salt shed by the salt shaft, a ring of stones with an offering ledge at the spring. q4 fails: ore when every known seam of its metal is dug out and none new found for a year; salt when its seam is dug out; game when deer, boar and goats stay under half their start for a season; the spring when nobody goes for a year (a guess); any lean under half its bar for a year; failing a year, gone. q5 no special turn: the weakest is the smallest share of its bar last year; a gone lean leaves "once known for" in the title a year, its tradesman stays or goes by the Strangers law, the next lean to pass its bar takes the place with a line naming the old one. q6 known draws: ore carts and a smith; fur carts and a trapper; salt carts and a salter; pilgrims to the spring, one a season at first, a night's stay and an offering. q7 a fourth offer at the naming moot from a known lean (amends V-259's three), spoken for by those who work it as strongly as kin for a founder; a town named earlier keeps its name, the word in its title line.
- **For the builder:** the same `lean` table with `kind`; re-measure the bars once Slice 3's open-lean work is in, since today digging stops at the stock level.

#### Slice 4 as built (V-281)

Module `src/engine/lean` (`finds.ts`, `quiet.ts`, `pilgrim.ts` new), numbers in `leans.json`. Differences from the mock-up and fixes for its findings: while an ore, salt or stone lean holds, the miners and quarrymen dig its `dig` past what is wanted (ore 60, salt 40, stone 40; state `dig:<vein>`), and while a dug lean's year is under its bar the bar besides, so the stock level alone never stops the digging; the holy spring is placed as a found-able place by the water aura however far out (Ledger's at 98 steps), and only counts as unvisited while it is known or within the long walk's 40 steps; anglers prefer a lake 25 steps further than the river, so lakes are fished down; the market values ore, hides, furs and leather; a forgotten lean is not known again the same year. Ore's word is its metal ("known for iron"); the naming moot hears a fourth offer from a known lean; a lean gone while known shows "Once known for …" in the top bar a year, and the next known names it.

Three years on six picker valleys (runs 2 and 3 on this branch; data in `/mnt/project-files/vulcan/6u-s4/build/`): every valley opens two to five leans (all eight kinds open somewhere). Known by year 3: Anvil fish; Smoke stone and furs; Tallow holy spring and furs; Ledger holy spring and fish; Glen copper, fish and the holy spring; Crow iron and salt (year 2). Before the bar-driven digging (run 2) no ore lean was known (20 to 160 dug after year 1) and Glen's salt failed under half its bar in year 3; with it (run 3) Crow and Glen pass 200 ore in year 2, Glen's copper then fails at 80 in year 3, and Anvil (4 living) and Ledger dig too little to be known. Pilgrims came two to four times a year to Tallow and Ledger, sleeping in the tavern and leaving two candles. Lakes fished down on five valleys by year 3 (Anvil five lakes, the others one). Stone passed its bar on Smoke in year 3 (124 carted).

### Ambitions through life (Slice 5)

- **Owns:** about 12 entries in `self.json` `ambitions`, each with `when` (grown, married, a child born, widowed, old), a goal test, a `fails` test and, for some, `only` (one holder can win: the elder's seat, the master's title, one suitor's hand).
- **Kinds (starting list):** a masterwork, learn a trade, a house of one's own, marry, a child, see a child wed, the elder's seat, the master's title, a full larder, see the lord, travel to a neighbour, outlive a rival, be remembered in a tale.
- **Fails:** the chance has passed (the rival got the title, the one they courted wed another, age, death of whom it needed): a bitter memory with the cause. A clash (two holding an `only` goal) makes a rivalry, which 6E's jealous rival may grow from.
- **How often (form q5):** about a third fail within ten years.
- **New callings:** the hunter (game lean or many kills), the healer (herbalism and lives saved), the wanderer (many trips, restless), the troublemaker (brawls and grudges, short of a dark path). Content entries on the callings frame.
- **Test:** a failed ambition's line names what ended it; an `only` goal has one winner.

#### Slice 5 mock-up (2026-12-03)

Form https://claude.ai/artifact/VAE1XWxqWHCXMHJdD13Pss (collection `amb5`, q1 to q7 and `else`; every recommendation, by Morgan's 2026-12-03 "finish off phase 6 as you recommend for all", V-282). Source, numbers and scripts: `/mnt/project-files/vulcan/6u-s5/` (`build.py`, `config.js`, `data/measure.mjs`, `data/sum.cjs`, `data/sum.json`). Runs on main `b2742a3`: Anvil 1 for 7 years, Smoke 2 and Tallow 1 for 3, Crow 1 for 2 (the bigger valleys ran 17 minutes or more a simulated year, so the ten the spec asks for were cut).

- **Today (measured):** 41 ambitions taken, 39 met, none can fail; all 14 courtships led to a wedding; the elder's seat changed hands 3, 0, 3 and 4 times (Crow's between Donnchad and Sigeburh); turns of life: grown or arrived 6, 19, 20, 13; married (spouses) 2, 6, 14, 6; children 2, 0, 3, 1; widowed 0, 0, 2, 0; nobody grew old.
- **Callings (measured):** most game killed Throkk 51 (Anvil), Gorin 23 (Smoke), Ketvald 36 (Tallow, outlawed), Donnchad 11 (Crow); hunting skill only 4 to 8, so game killed makes the hunter; herb-lore at most 9, Gormlaith 7 with 5 wounds tended; every valley's top walker passed 1,000 spare hours walking last year, so the wanderer needs twice the next walker (only Crow's Gormlaith, 1,168 to 312); every brawler (all on Tallow in year 3) had already taken a dark path.
- **Estimate:** about 30 per cent of ended ambitions fail with giving up, about 20 without; on paper the hunter comes on 3 of 4 valleys, the healer on 1, the wanderer and the troublemaker on none in these short runs.
- **For the builder:** measure the fail share and that the wanderer and the troublemaker come at all over ten years; the hunter's 15 bar waits for the game lean (Slice 4 build); count only game, not sheep or wolves; nobody old and two widowed in the runs, so the later ambitions have no measured basis yet.

### Troubles and turning points (Slice 6)

- **Troubles (form q6):** a trouble is a strain many feel with no law behind it: a hungry winter, theft, cold homes, a devout valley with no feast. When the share who feel it passes V-159's bar, a faction forms at the law's custom and asks for the law that answers it (Rations or hunting, the Strangers law, Feasts, Hearths), through the Laws sheet's petition as today.
- **Turning points:** about one a year, drawn by weight from the valley's state (a feud, a lean failing, a death of the elder, a newcomer family, a grudge, a tale), each leaving a lasting mark: a grudge, a wanted law, a ruin, a family, a tale. At most two a year; none without a cause in the ledger.
- **6E's pushes (form q7):** turning points take over the 84-day push; a turning point can be a path's push.
- **Fails:** nothing to weigh, nothing happens: no turning point is made up.
- **Test:** a trouble faction cites its trouble and share; a turning point cites a line already in the ledger.

#### Slice 6 mock-up (2026-12-03)

Form https://claude.ai/artifact/QrbTKBZmSovyLcC4KQ8yZh (collection `turn6`, q1 to q7 and `else`; every recommendation, by Morgan's 2026-12-03 "finish off phase 6 as you recommend for all", V-285). Source and scripts: `/mnt/project-files/vulcan/6u-s6/`. Runs on main `4376651`: Anvil 1 for 6 years, Smoke 2 for 7, Tallow 1 for 3, Crow 1 for 2 (18 valley-years).

- **Today (measured):** cold passed V-159's bar (3 people and a fifth) two weeks or more in 8 valley-years (5 of Smoke's 7, all 3 of Tallow's) at Hearths: steady, hunger 11 weeks in Smoke's year 3 at full plates, grief 3, fear 3, theft and brawls 1; nobody organised. All 18 factions formed were against a law already off its custom. The push started 10 of 35 dark paths.
- **Troubles (q1 to q3):** five, each asking the step its own memories already favour in the laws' weights (laws.json), so members keep what they ask: hunger (went hungry, short meals) asks Feasts: few, or Strangers one step shut if feasts are already few; cold (cold night, slept rough) asks Hearths: roaring; theft and brawls (saw theft, saw a brawl) ask Punishment one step harder; grief and fear of the wild move no law, so they ask nothing and stand as troubles. A trouble starts a faction at today's bar held 14 days running; new faction names (The Frost Benches, The Lean Mouths, The Locked Doors). A trouble whose law has no step left, or no law, stands unanswered in the ledger for turning points to draw on.
- **Turning points (q4):** seven kinds, each drawn only from a cause line in the last year's ledger and cited: the feud (blows, a rival, the band split over a newcomer; mark a grudge between two households), the lean fails (its work place stands empty as a ruin, and a tale), the elder dies (a tale told at the next moot), the newcomer family (a couple or family stays; their kin follow within a year if the Strangers law lets them), the hard season (a trouble over the bar two weeks or more, unanswered; a tale and a lasting memory), the lord's hard year (the lord's burden over the bar two weeks or more; a faction against the Lord law that holds a year), someone steps onto a path (one test short of an opening; the path).
- **Rate (q5):** at a season's turn, three seasons after the last; at most two a year; the elder's death or a killing brings one at once.
- **The push (q6):** no longer fires after 84 quiet days; it is the 'someone steps onto a path' kind, weighed with the rest, never skipping a `must` test.
- **Order (q7):** build now, before 6E Slice 6 (amends V-267 q7).
- **Estimate:** 15 of 18 valley-years held a cause besides a path, so about 1 to 1.3 turning points a year per valley; about 10 trouble factions in 18 valley-years, most of them cold in winter on Smoke and Tallow.
- **For the builder:** measure turning points a year and trouble factions over ten years with `npm run same` (add the turning point id to `MOMENT_KINDS.turning` in `tools/same-run.mjs`); theft memories are rare (Smoke had 27 takes, almost none seen), so check the Locked Doors can form at all; the valleys are small (3 to 11 grown-ups), so the bar is often 3 of 4.

### Big works (Slice 7)

- **Owns:** one big work at a time (form q8): kind, site, stage, fed, since, line. Kinds from leans and troubles: a weir (fish), a fulling mill (wool), a great barn (timber), a standing stone or bridge (stone), a great forge (ore), a well-house (spring), a wall (fear), a granary (hunger).
- **How:** chosen at a moot once the valley has had a fed year, by weight from its leans and troubles, with a line naming why. It appears as a Build sheet row (V-049) the player can raise or lower but not remove; colonists site it. Left unfed `abandon` days, it is abandoned and becomes a ruin (6D ruins).
- **Test:** the choice line names its lean or trouble; an abandoned work is a ruin with a line.

## Sameness check (Slice 1)

`npm run same -- <years> <valley...>` (default four picker valleys `anvil/1 smoke/2 tallow/1 crow/1`): first-time order match per pair (Spearman rank on event kinds first seen in the first three years, as the 6D review's `same.cjs`), story moments a year (weddings, callings, ambitions met and failed, factions, dark paths opened, turning points), leans per valley, time use in work hours (work, pastime, nothing). Phase done-whens (form q9): no pair above 0.6; at least three leans across the four; a third of ambitions failed, give or take ten points; nothing to do under 15% of work hours; a turning point a year on every valley.
