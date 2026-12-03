# Water and weather

Detail for phase 6F (`docs/phases/PHASE_6F.md`), from the design form https://claude.ai/artifact/PvSqyc8DJqt5DGNijBjFux (V-271) and the spec form https://claude.ai/artifact/4fzC6xBY5EkjV8ypErzT4H (V-272). Each system answers VR-62's five questions: what it owns, reads and gives; the lever it reuses; where each fact lives; how it fails; what a test checks. Numbers named here are content dials set at each slice's mock-up, not decided yet, unless the spec form sets them. Bare question numbers (q4, t2, x5) are the design form's; "spec form qN" the spec form's.

## Spec form answers (V-272)

Morgan, 2026-11-30: every recommendation (https://claude.ai/artifact/4fzC6xBY5EkjV8ypErzT4H).

- **q1 A.** 6F's slices build one at a time beside 6U's, from when 6U Slice 1 (the sameness check) has merged; never two builds at once that both change the map, building siting or the weather; each 6F slice is measured with 6U's sameness check.
- **q2 A.** Each valley meets its own trouble from its rain, river and rock. Balance, ten years on six picker valleys: every valley meets at least two kinds of hard weather; a flood reaches homes on at least two; a drought costs a harvest on at least two; the commonest hard event differs on at least three of the six. Odds are set at each slice's mock-up.
- **q3 A.** Drowning is rare and has a cause: a grown-up wading a ford in spate, or on the river ice in an early thaw, may be swept away or fall through. Children never go onto a river in spate or thin ice. Nobody indoors drowns; a flood drives people out.
- **q4 A.** Lightning strikes the tallest thing (a lone tree, a thatched roof); a struck roof burns that one building (roof lost, goods inside may burn, people get out). Spreading fire waits for Phase 8.
- **q5 C.** The land law's custom comes from each people's ways: one that likes to dig and build starts at Bend it, one that holds the land sacred at Leave it be, the rest at Work it gently; a data entry per people, set at Slice 4's mock-up.
- **q6 A.** Flood damage by wall: clay or wattle under water for days may fall, timber weakens, stone stands; grain, flour and cloth on the floor spoil, stone and metal do not.
- **q7 A.** Turning the river is one of 6U's big-work kinds, chosen at the moot when floods or a stranded mill are the valley's worst trouble, only under Bend it; fed through stock and priorities, abandoned if unfed. Slice 7, after 6U Slice 7.
- **q8 A.** V-193's bad air (deep dead-end tunnels: the lamp gutters, miners turn back, rarely one faints), lost in the dark (a miner whose candle runs out waits until searchers find them, 6W's search) and miners' beliefs (knockers, a charm, a shrine at the shaft head, from the tale of a cave-in) join Slice 6.
- **q9 A.** The top bar's weather adds the river's state (low, high, in spate) and any lore warning; the map shows flooded tiles as water and the last flood line as a faint mark; a tile's page says since when it is under water and the highest flood that reached it.
- **q10 A.** Script-drawn stand-ins as each slice builds, then one PixelLab pass in Slice 8 capped at 20 generations.

## Today

What the game has today (main `12ccd16`): daily spells (mild, wet, dry, harsh) weighted by the valley's rainfall, a temperature on every tile, snow that lies and melts, ice on lakes, streams and the river in a long frost (weather `MODULE.md`); a river 2 to 5 tiles wide that never changes and is wadeable everywhere; farmers carry water to parched rows in a dry spell (land `water-fields.ts`); stepping stones, then a wooden bridge, on busy shallow fords (V-255); shafts and tunnels below, but surface rock nobody can dig (V-215).

## The river's level (Slice 1)

- **Owns:** weather state `river` (the level in tenths of a metre above its bed, 0 at the river's usual height), `spate` (1 while too deep to wade), `flood` (tiles under water today), `line` (the highest level reached, and its day); map layer `wet` (Uint8: 0 dry, else days under water left, surface only).
- **Reads:** the day's spell and `wet` (weather), `map.rainfall`, the river corridor (river tiles and the dry tiles beside them within a reach and a rise, worked out once at world creation from `map.elevation` and kept, never saved twice).
- **Gives:** rain on a wet day adds to the level by the valley's rainfall; each dry day takes a share off. Past `spate` the river is too deep to wade: paths treat river tiles as deep water and fords shut (6D's stepping stones are under water; a wooden bridge still crosses until it is lost). Past `bank` it spills: each corridor tile whose height is under the level's line and joined by water to the river goes under (`map.wet`), its crop lost, goods on the ground spoiled (cloth, grain, flour; stone and metal not), people on it walk out. When the water falls a flooded field gets `silt` (fertility up next year). `weather.spate`, `weather.flood` (tiles, homes, fields and stores under water) and `weather.fell` each cite the days of rain.
- **Lever reused:** none new; the Build sheet's rows already answer homes and stores lost.
- **Fact home:** the level and the flood line in weather state; which tiles are wet in `map.wet`; the cause on each wet tile in `map.tileCauses`.
- **Fails:** a person caught on a ford in spate is swept down (spec form q3); a store under water loses what lies on its floor, with a line; a valley with a small river and high banks may never flood, which is fine.
- **Test:** a tile floods only when it is low enough and joined by water to the river; a raised level on a seed's corridor floods the lowest field before the higher home.

## Slice 1 mock-up (2026-12-02)

Form https://claude.ai/artifact/HAuBpdKudzEtJ5N3i69p2k; model, numbers and scripts in `/mnt/project-files/vulcan/6f-s1-mockup/` and V-275. What was built is below.

## Slice 1 build (2026-12-02, V-275)

Form unanswered, so every recommendation. Built: weather `river.ts` and `corridor.ts` (dials `seasons.json` `river`), paths (spate shuts the river but for a bridge; flood water walks at 3), build `flooded.ts` (drowned rows yield nothing; a field with every growing row drowned goes fallow), `floodhomes.ts` (a line when water stands in a house; clay and wattle walls under water 3 days fall and are plans again), people `mind.ts` (a bed under water is left for a dry floor), goods `flooded.ts` (spoil kinds lying in water go), build `fieldsoil.ts` (silt adds fertility). Wading (q3): people `wade.ts`, a grown-up cut off from their bed at dusk by the river in spate walks to the nearest bank (within 30 tiles) whose far side leads home and wades it: a quarter are swept down and hurt (a light crush), 15% of those drown; children never try. Not yet: fetching help as a reason to wade; timber walls weakening (spec form q6) waits for a wall condition, Slice 3. Measured on main + this build, three years: Smoke spate 44, 73 and 120 days (cumulative 44, 117, 237), floods 0, 1, 6, biggest 2.8 m and 2,793 tiles; Anvil spate 70 and 53 days in two years, no flood.

## Weather events (Slice 2)

- **Owns:** weather state per event (`drought`, `gale`, `hail`, `bolt`, `rock`, `shut`), content `seasons.json` `storms` (each event's spell, run of days, months and odds).
- **Reads:** spells, temperature, snow (`snowLie`), map rock and scree, built roofs (build), fields (build `fields.ts`), wells (build `well.ts`).
- **Gives:** **drought**: a dry spell past its run; streams shrink (stream tiles turn to pools by flow), wells run low (a draw takes longer, then the well is dry), parched fields wither unless watered, fire more likely (from Phase 8's fire). **Gale**: a harsh spell's worst days blow down trees (logs where they fall), strip thatch (the roof is a plan again), topple hurdles and fences; stone and slate hold. **Hail**: a short summer storm over a strip of open fields flattens a ripe crop. **Lightning**: strikes the tallest thing in a storm (a lone tree, a thatched roof): spec form q4. **Deep snow**: a winter past `snowDeep` days of lying snow shuts the valley mouth (no reeve, traders or strangers until the thaw, design x7); a fast thaw raises the river (Slice 1). **Rockfall**: after hard rain or frost a scree tile lets go, blocking a path or hitting what stands below a cliff. **Weather lore** (x1): an old colonist or a farmer with skill reads tomorrow's spell, right more often with age and skill; a warning line makes farmers reap a ripe field first and herders fold their flocks.
- **Lever reused:** Work priorities and stock levels (what a warned colony saves first).
- **Fact home:** the event rules in `weather-events.json`; each event's day in its line.
- **Fails:** a drought nobody waters through is a lost harvest and maybe a hungry winter, with no relief added.
- **Test:** no event outside its spell; every event line cites its spell and days.

## Slice 2 mock-up (2026-12-03, V-283)

Form https://claude.ai/artifact/W2p172rd2WuxieyC9CV5Tm (collection `answers`, q1 to q5 and `else`). Taken as every recommendation by Morgan's 2026-12-03 "finish off phase 6 as you recommend for all". Source, pictures and scripts: `/mnt/project-files/vulcan/6f-s2-mockup/` (`model.py`, `gen.py`, `pics.py`, `wx2.mjs`, `town.mjs`; data in `data/`). Numbers but the floods were estimates: ten years of each valley's real daily weather on main `765491f` (only region, map, calendar and weather running: the same days, 30 s for ten years) put through the rules below. Storms hit Anvil's town after three game years (10 thatched homes, 79 hurdles, one 30-tile field).

- **Rules (dials, `seasons.json` `storms`):** drought: no wet day for 21 days in Seedmonth to Leaffall (in practice dry and mild spells); streams shrink to pools and wells slow, then the shallowest wells dry; rows nobody waters wither 14 days in (to Harvestmonth); it ends on rain. Gale: a harsh spell's first wet day at 1 °C or more ("Gales and cold rain"), 3 in 10 such spells; each thatched roof 1 in 10 is stripped whole (a plan again), slate and stone hold; trees blown down lie as logs; hurdles and fences fall. Thunderstorm: a wet day in Highsun to Harvestmonth after a day of 20 °C or more (mild or wet spells); hail 1 in 20 (flattens about a third of a ripe or ripening field in a strip), lightning 1 in 10 (the tallest thing: mostly a lone tree, 1 strike in 10 a roof in town, which burns that building, V-272 q4). Snowed in: snow lying on 70% of the land for 42 days shuts the pass (no trader, reeve or stranger) until it falls below. Rockfall: a thaw from -2 °C or under to 2 °C or over, or the third wet day running, chance 0.015 a thousand scree tiles, only from loose stone under a crag.
- **Ten years, middle (estimate):** every valley met 5 to 7 kinds; a drought cost a harvest on 2 (Smoke, Ledger; watering saves some rows); the commonest differed on 3.
- **Answers (recommendation):** q1 storms middle, two or three a year a valley on average; q2 a drought from three weeks without rain; q3 the pass shuts after six weeks of lying snow; q4 the sky is read by age and farming skill and better with years lived in this valley (right half the time at first, up to 4 in 5; a false warning 1 evening in 10); q5 storms hurt people rarely, by a falling rock below a crag or a tree in a gale (a bruise or broken bone, seldom worse), never lightning on a person.
- **For the build:** each line names the weather behind it. A warning only reorders work: farmers reap a ripe field first, herders fold the flock. Drought making fires likelier waits for Phase 8.
- **Built (2026-12-03, V-284, V-286, V-289):** weather `events.ts`, `sky.ts`, build `storms.ts`, people `storms.ts`, band `sky.ts`. Measured, ten years, weather only (anvil, smoke, tallow, ledger, glen, crow): floods 2/26/12/0/0/4, droughts 3/4/3/6/6/3, gales 12/8/3/11/6/9, hail 3/4/1/0/2/2, lightning 12/5/4/2/1/2, snowed in 0/1/5/3/0/3, rockfalls 5/4/3/3/12/6; commonest differs on 3 (gale, flood, rockfall).

## Living with the river (Slice 3)

- **Owns:** memory kind `flood` (the line seen, by person, in the memory ledger), build siting's `above` rule, table `bank` (tiles, state, line), stone bridge parts (`bridge-stone`), tale kind `flood`.
- **Reads:** weather `line`, `map.wet`, 6D's fords and bridges (build `fords.ts`), masons (the mason's trade), faith (river spirits).
- **Gives:** **memory** (q5): everyone who saw a flood remembers its line; siting a home or store keeps it above the highest line any living adult remembers; nobody remembers, nobody keeps it. **Flood banks** (t2): after a flood reaches a home or a field, an earth bank is wanted along that stretch of the corridor (a Build want naming the flood); a bank holds water off below its height; a flood over it breaks it, and the water behind stays longer. **Stone bridge** (q6): a wooden bridge crossed past a line once a mason works in the valley wants stone; a great flood may carry off a timber bridge (`build.bridgeLost`), rarely stone. **Foul water** (x4): a flooded well or midden fouls its water until cleaned (care `foul.ts`). **Finds** (x3): falling water may leave a find on the flats (land `places.ts`), a hint for 6C's discoveries. **The river spirit** (x2): a faith whose creed holds the river sacred makes offerings before the wet season and wants a shrine by the ford; a flood after a skipped offering becomes a tale. **The frozen river road** (x5): frozen river tiles walk as ground; an early thaw can drop a walker in (spec form q3).
- **Lever reused:** the Build sheet's rows (banks under Roads, the stone bridge under Roads), the Hearths and faith levers.
- **Fact home:** the flood line in weather state; who remembers it in memories.
- **Fails:** no stone, no mason: the wooden bridge stays; a bank with no diggers waits with a line.
- **Test:** once the last adult who saw a flood dies, a new home may be sited below its line, with no special case.

## Slice 3 mock-up (2026-12-03, V-287)

Form https://claude.ai/artifact/9crATLWQ5UR1p9Xn3pZc9i (collection `answers`, q1 to q5 and `else`), taken as every recommendation by Morgan's 2026-12-03 "finish off phase 6 as you recommend for all". Source and data: `/mnt/project-files/vulcan/6f-s3-mockup/`. Floods are the built river, ten years of real weather; towns are full games on main `d09f7a0` for 2 to 7 years; the rest is an estimate.

- **Numbers:** floods in ten years Smoke 26, Tallow 12, Crow 4, Anvil 2, Ledger and Glen 0; highest 2.9 m (Smoke year 9); half a metre over the banks Smoke 5, Tallow 1, Crow 1. Smoke's three riverside homes (built in year 1, before any flood) flooded 15 times in 7 years; its longest bank wanted is 14 tiles of riverbank. Homes built after a flood (Tallow, Anvil) stood well above it. No wooden bridge over a river in the years played.
- **Answers:** (q1) a child who saw a flood at 6 or older remembers it and counts once grown; (q2) homes and stores keep off ground under the line, but if nothing above it is free within reach they build below with a line saying so; (q3) a bank is wanted after a flood reaches a home or a field; (q4) a flood half a metre over the banks carries off a wooden bridge one time in two (stone only past a metre, one in twenty); (q5) only the Wells and the River Mothers keep the river holy.
- **Defaults on the page:** everyone in the valley that day remembers, for life; standing homes stay; fields may use the flats; a bank is earth, built under the Roads row, 30 cm over its flood, broken when topped; stone wanted once a wooden bridge has stood a year and a mason lives here; a flooded well is foul until an hour's cleaning; a flood over 1,000 tiles leaves a find one time in four; in the first five days of a thaw river ice fails at the wading odds; offerings never change the weather.
- **Built, part 1 (2026-12-03, V-292):** build `floodline.ts` (memory `flood`, siting above the highest remembered mark, `build.floodAbove`/`floodBelow`), `bridgelost.ts`, `banks.ts` (weather `underWater` holds a built bank's tiles), faith `river.ts` (offerings in Mistmonth; a flood after a skipped one, `faith.riverAngry`). Not yet: stone bridge, foul wells, finds, the frozen road.

## The land law, ditches and the mill leat (Slice 4)

Mock-up form https://claude.ai/artifact/AKrF7fbwUAT47D6dV1QFFb (collection `answers`), every recommendation (V-291); source and runs `/mnt/project-files/vulcan/6f-s4-mockup/`.

- **Owns:** law `land` (`leave`, `gentle`, `bend`), table `ditch` (from, to, tiles, silt, line), the pond and leat parts.
- **The law:** Leave it be: wells, stepping stones, bridges. Work it gently: ditches, banks, levelled plots, terraces, a leat. Bend it: as gentle, and draining marsh, dams, homes cut in the hill, turning the river. The custom (start) is the founders' larger people's (first founder's on a tie): Bend for Dvergar, Ushani, Redcap; Leave for Tylwyth, Gwyllion, Tarqai, Cewri; the rest Work it gently (q1). Founders of another people answer the custom too, leaning to their own. A refuser digs nothing beyond their people's custom. Wells and River Mothers faithful lean against Bend and will not work on a dam or draining, but dig ditches and leats (q3).
- **Ditches:** measured, nobody's field withered in 12 valley-years; carrying was the cost (Ledger 201 to 1,011 hours a year, Smoke 453 and 1,540). When a year's carrying passes 200 hours a ditch is wanted to the field that took most, at most one a year (q2, replaces V-271 q7's "after a field withers"), dug by farmers under the Fields row from water at least as high, along the shortest run that never climbs; rows within 2 tiles never dry. People and flocks step over it. Each Thawmonth it silts; an hour clears 5 tiles; uncleared a year, it stops feeding, with a line. Under Leave it be, no ditch, with a line naming the law.
- **Memory (q5):** carrying water all summer, or a withered field, is a memory weighing against Leave it be (toward digging under the others).
- **Mill (q4):** a stream mill stands while its stream is down to pools (V-289), with a line; once it has, it wants a dam (pond) and a leat; a river mill never does.
- **Test:** a ditch's want cites the field and the hours carried; under Leave it be none is wanted.

## Shaping the land (Slice 5)

- **Owns:** the works `drain-marsh`, `level-plot`, `terrace` (Build wants), terrain changes through map `setTile` with the work's line.
- **Reads:** marsh tiles, the land law, the town's free plots (build `site.ts`), slope, good land short (fields).
- **Gives:** **draining** (t1, Bend it): when good land runs short, ditches across the marsh turn it to rich earth over a season or two; the reeds and the marsh birds go. **Levelled plots** (t3): rough or sloping ground near the green is cut and filled when the town has no free plot. **Terraces** (t4): in a steep or narrow valley, hillside tiles are stepped into fields with drystone walls, slow work.
- **Lever reused:** the Build sheet's rows.
- **Fact home:** a changed tile's cause in `map.tileCauses`.
- **Fails:** no stone for walls: the terrace waits with a line.
- **Test:** a drained tile cites its ditches; marsh reeds are gone from it.

## Into the mountains (Slice 6)

- **Owns:** adits (a mine row kind beside `shaft`), rock-cut rooms (rooms like any other, build `rooms.ts`), props (a `prop` part, one log), cave-ins and mine floods (mine events), and V-193's bad air and miners' beliefs (spec form q8).
- **Reads:** a seam in a face (land `seams.ts`, V-215), stone wanted, the larder's warmth, culture (a people who like rock homes), wet years (weather), groundwater on level 1 (map `underground.ts`).
- **Gives:** **adits** (q11): a tunnel dug sideways into a mountain face from the valley floor, from a seam in the face, stone wanted near the face, a cool store for the larder, or a home in the rock for those whose culture likes it; dug spaces become rooms. **Props**: miners set a prop every few tiles when logs are held. **Cave-ins** (q12): an unpropped tunnel tile may fall, more likely after hard rain or frost, blocking it and hurting who is under it. **Mine floods**: a tunnel that breaks into groundwater floods that level's dug tiles nearest it.
- **Lever reused:** the Mine row, stock levels for logs.
- **Fact home:** the adit's row; a fallen tile's cause.
- **Fails:** no logs: no props, and the risk with it.
- **Test:** a cave-in only where a tunnel stood unpropped; its line names the missing props.

## Rivers that move (Slice 7)

- **Owns:** a new course after a great flood (river tiles moved by `setTile`, the old bend a lake tile kind), the turned river as a big-work kind (spec form q7).
- **Reads:** the river's level and banks, the corridor, 6U's big works.
- **Gives:** a flood past `great` that tops a low bank on a bend may cut across it; the cut-off bend stays as a pond; a mill or field left dry, or cut in two, has a line. A colony under Bend it may choose to turn the river as its big work (dam, new channel, years of digging), and it can fail.
- **Lever reused:** the Build sheet's big-work row (6U Slice 7).
- **Fact home:** the river's tiles in the map; the course's change in its line.
- **Fails:** a big work left unfed is abandoned (6U).
- **Test:** after a new course the river still reaches the edge or a lake (map `checks.ts`).
