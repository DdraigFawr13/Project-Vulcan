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

Form https://claude.ai/artifact/HAuBpdKudzEtJ5N3i69p2k (collection `answers`, q1 to q6 and `else`; an unanswered question takes its recommendation). Source, pictures and scripts: `/mnt/project-files/vulcan/6f-s1-mockup/` (`gen.py`, `pics.py`, `data/model.mjs`, `data/final.mjs`). Every number is an estimate: the real daily weather of five-year runs on main `b4ab2e6` (anvil/1, smoke/2, ledger/1, glen/1; tallow/1 and crow/1 cut at the time box) put through the proposed model below. The weather draws do not depend on the colony (a run with nobody in it gave the same spells and wet days, checked on three valleys).

- **Proposed model (the build sets its dials in content):** level in cm over the river's usual height; each day keep 8 tenths of yesterday's, add 44 cm on a wet day of a wet spell (22 on another spell's wet day), scaled halfway to the valley's rainfall (`(700 + rainfall) / 1400`), and 8 cm for each tenth of the valley whose snow melted that day. In spate from 140 cm; over the banks past 210 cm. Height is whole metres on the map, and most land beside the river (3,157 to 5,874 tiles a valley) sits within a metre of it, so the proposal (q2) treats the flats as rising 10 cm a tile from the water: a tile goes under when the level passes 210 + 100 x (its metres over the river) + 10 x (tiles from the river), joined to the river by such tiles, within 15 tiles. A rise over 210 that wets no tile is not a flood.
- **Middle setting, five years:** fords shut 55 / 69 / 24 / 24 days a year (anvil, smoke, ledger, glen); floods 1 / 10 / 0 / 0; Smoke's biggest 2.8 m on Lastsnow 5, year 3, 2,866 tiles, 2 homes, 28 field tiles; 9 of Smoke's 10 floods fell between harvest and sowing. Homes on the low flats (year 5): 1 of 11, 5 of 17, 4 of 9, 4 of 10. Gentle (40 cm, spate 140, bank 220): floods 0 / 5 / 0 / 0. Wild (48 cm, spate 130, bank 200): 14 / 23 / 1 / 4.
- **For the build:** middle reaches homes in 1 of 4 valleys in five years, short of V-272 q2's 2 of 6 in ten; the 6F balance pass re-checks it. Snow in this game melts valley-wide in a day (44,100 tiles in one day on Ledger), so melt must be capped per tenth of the valley, not per tile. Ledger's green sits at the river's height but its river never left the banks in five years.
- **Questions (recommendation):** q1 how often (middle); q2 spread with height above the banks, 10 cm a tile (yes); q3 a grown-up wades in spate only for a reason that cannot wait, cut off at dusk or fetching help (yes); q4 only rows under water lose their crop (yes); q5 clay or wattle walls under water 3 days may fall in this slice (now); q6 silt richer for three years, fading (three years). Defaults on the page: the level changes at midnight; a tile drains a day for each 30 cm it stood under; the highest line and its day are kept for Slice 3; every line names its days of rain and any thaw.

## Slice 1 build (2026-12-02, V-275)

Form unanswered, so every recommendation. Built: weather `river.ts` and `corridor.ts` (dials `seasons.json` `river`), paths (spate shuts the river but for a bridge; flood water walks at 3), build `flooded.ts` (drowned rows yield nothing; a field with every growing row drowned goes fallow), `floodhomes.ts` (a line when water stands in a house; clay and wattle walls under water 3 days fall and are plans again), people `mind.ts` (a bed under water is left for a dry floor), goods `flooded.ts` (spoil kinds lying in water go), build `fieldsoil.ts` (silt adds fertility). Wading (q3): people `wade.ts`, a grown-up cut off from their bed at dusk by the river in spate walks to the nearest bank (within 30 tiles) whose far side leads home and wades it: a quarter are swept down and hurt (a light crush), 15% of those drown; children never try. Not yet: fetching help as a reason to wade; timber walls weakening (spec form q6) waits for a wall condition, Slice 3. Measured on main + this build, three years: Smoke spate 44, 73 and 120 days (cumulative 44, 117, 237), floods 0, 1, 6, biggest 2.8 m and 2,793 tiles; Anvil spate 70 and 53 days in two years, no flood.

## Weather events (Slice 2)

- **Owns:** weather state per event (`drought` days, `gale`, `hail`, `snowDeep`), content `weather-events.json` (each event: the spell it grows from, the run of days, the odds by rainfall, rock and season, what it does, its words).
- **Reads:** spells, temperature, snow (`snowLie`), map rock and scree, built roofs (build), fields (build `fields.ts`), wells (build `well.ts`).
- **Gives:** **drought**: a dry spell past its run; streams shrink (stream tiles turn to pools by flow), wells run low (a draw takes longer, then the well is dry), parched fields wither unless watered, fire more likely (from Phase 8's fire). **Gale**: a harsh spell's worst days blow down trees (logs where they fall), strip thatch (the roof is a plan again), topple hurdles and fences; stone and slate hold. **Hail**: a short summer storm over a strip of open fields flattens a ripe crop. **Lightning**: strikes the tallest thing in a storm (a lone tree, a thatched roof): spec form q4. **Deep snow**: a winter past `snowDeep` days of lying snow shuts the valley mouth (no reeve, traders or strangers until the thaw, design x7); a fast thaw raises the river (Slice 1). **Rockfall**: after hard rain or frost a scree tile lets go, blocking a path or hitting what stands below a cliff. **Weather lore** (x1): an old colonist or a farmer with skill reads tomorrow's spell, right more often with age and skill; a warning line makes farmers reap a ripe field first and herders fold their flocks.
- **Lever reused:** Work priorities and stock levels (what a warned colony saves first).
- **Fact home:** the event rules in `weather-events.json`; each event's day in its line.
- **Fails:** a drought nobody waters through is a lost harvest and maybe a hungry winter, with no relief added.
- **Test:** no event outside its spell; every event line cites its spell and days.

## Slice 2 mock-up (2026-12-03, V-280)

Form https://claude.ai/artifact/W2p172rd2WuxieyC9CV5Tm (collection `answers`, q1 to q5 and `else`). Taken as every recommendation by Morgan's 2026-12-03 "finish off phase 6 as you recommend for all". Source, pictures and scripts: `/mnt/project-files/vulcan/6f-s2-mockup/` (`model.py`, `gen.py`, `pics.py`, `wx2.mjs`, `town.mjs`; data in `data/`). Every number but the floods is an estimate: ten years of each valley's real daily weather on main `765491f` (a world running only region, map, calendar and weather gives the same days as a full game, checked day for day on anvil/1 year 1, and takes about 30 s for ten years) put through the rules below. Floods are the built Slice 1 river. What storms hit: Anvil's town after three game years (10 homes, every roof thatch, 79 hurdles, one 30-tile field).

- **Rules (dials for `weather-events.json`):** drought: no wet day for 21 days in Seedmonth to Leaffall (in practice dry and mild spells); streams shrink to pools and wells slow, then the shallowest wells dry; rows nobody waters wither 14 days in (to Harvestmonth); it ends on rain. Gale: a harsh spell's first wet day at 1 °C or more ("Gales and cold rain"), 3 in 10 such spells; each thatched roof 1 in 10 is stripped whole (a plan again), slate and stone hold; trees blown down lie as logs; hurdles and fences fall. Thunderstorm: a wet day in Highsun to Harvestmonth after a day of 20 °C or more (mild or wet spells); hail 1 in 20 (flattens about a third of a ripe or ripening field in a strip), lightning 1 in 10 (the tallest thing: mostly a lone tree, 1 strike in 10 a roof in town, which burns that building, V-272 q4). Snowed in: snow lying on 70% of the land for 42 days shuts the pass (no trader, reeve or stranger) until it falls below. Rockfall: a thaw from -2 °C or under to 2 °C or over, or the third wet day running, chance 0.015 a thousand scree tiles, only from loose stone under a crag.
- **Ten years, middle (anvil, smoke, tallow, ledger, glen, crow):** floods 2/26/12/0/0/4; droughts 3/4/3/6/6/3, crop lost 0/1/0/1/0/0; gales 11/9/4/9/8/15; hail 11/3/3/6/1/1; lightning 13/7/2/6/2/4; winters snowed in 0/1/5/3/0/3; rockfalls 9/5/3/3/4/5. V-272 q2: every valley meets 5 to 7 kinds; a drought costs a harvest on 2 (Smoke, Ledger: a ceiling, as watering saves some rows); the commonest differs on 3 (lightning, floods, gales). Storms in all six valleys: 83 / 144 / 252 at gentle / middle / wild.
- **Answers (recommendation):** q1 storms middle, two or three a year a valley on average; q2 a drought from three weeks without rain; q3 the pass shuts after six weeks of lying snow; q4 the sky is read by age and farming skill and better with years lived in this valley (newcomers read a strange sky badly; right half the time at first, up to 4 in 5; a false warning about 1 evening in 10; dials the build tunes); q5 storms hurt people rarely, by a falling rock below a crag or a tree in a gale (a bruise or broken bone, seldom worse), never lightning on a person.
- **For the build:** each line names the weather behind it (spell, hot day, thaw or days of rain). A warning only reorders work: farmers reap a ripe field first, herders fold the flock. The `read_sky` cantrip in `lore.json` is not used by the engine yet; magic may sharpen lore in Phase 7. Drought making fires likelier waits for Phase 8. Fresh review: 11 of 12 findings taken (the table's 390 px width was the 12th, checked by screenshot).

## Living with the river (Slice 3)

- **Owns:** memory kind `flood` (the line seen, by person, in the memory ledger), build siting's `above` rule, table `bank` (tiles, state, line), stone bridge parts (`bridge-stone`), tale kind `flood`.
- **Reads:** weather `line`, `map.wet`, 6D's fords and bridges (build `fords.ts`), masons (the mason's trade), faith (river spirits).
- **Gives:** **memory** (q5): everyone who saw a flood remembers its line; siting a home or store keeps it above the highest line any living adult remembers; nobody remembers, nobody keeps it. **Flood banks** (t2): after a flood reaches a home or a field, an earth bank is wanted along that stretch of the corridor (a Build want naming the flood); a bank holds water off below its height; a flood over it breaks it, and the water behind stays longer. **Stone bridge** (q6): a wooden bridge crossed past a line once a mason works in the valley wants stone; a great flood may carry off a timber bridge (`build.bridgeLost`), rarely stone. **Foul water** (x4): a flooded well or midden fouls its water until cleaned (care `foul.ts`). **Finds** (x3): falling water may leave a find on the flats (land `places.ts`), a hint for 6C's discoveries. **The river spirit** (x2): a faith whose creed holds the river sacred makes offerings before the wet season and wants a shrine by the ford; a flood after a skipped offering becomes a tale. **The frozen river road** (x5): frozen river tiles walk as ground; an early thaw can drop a walker in (spec form q3).
- **Lever reused:** the Build sheet's rows (banks under Roads, the stone bridge under Roads), the Hearths and faith levers.
- **Fact home:** the flood line in weather state; who remembers it in memories.
- **Fails:** no stone, no mason: the wooden bridge stays; a bank with no diggers waits with a line.
- **Test:** once the last adult who saw a flood dies, a new home may be sited below its line, with no special case.

## The land law, ditches and the mill leat (Slice 4)

- **Owns:** law `land` (`gentle` the custom; `leave`, `bend`), table `ditch` (from, to, tiles, silt, line), the leat and mill pond parts.
- **Reads:** parched fields and water carried (land `water-fields.ts`), slope (`map.elevation`), streams and the river, the mill (crafts, V-133), beliefs.
- **Gives:** **the law** (q10): each colonist weighs it by beliefs like every law (defy); one who holds the river sacred may refuse to dam or drain. Leave it be: wells, stepping stones and bridges only. Work it gently: ditches, banks, levelled plots, leats, terraces. Bend it to our needs: as gentle, and draining marsh, dams, adits for homes and turning the river. **Ditches** (q7): a field that wilted in a drought though water was carried wants a ditch from the nearest stream or river along the shortest downhill run; each spring a ditch silts by its length and needs clearing, else it stops feeding. **Mill pond and leat** (t5): a mill that stood for low water wants a dam on its stream and a cut channel to the wheel.
- **Lever reused:** a law (Laws sheet) and the Build sheet's rows.
- **Fact home:** each ditch's state in its row; the law in the law table.
- **Fails:** under Leave it be the field withers, with a line naming the law.
- **Test:** a ditch's want cites the parched field and the water carried; under Leave it be none is wanted.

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
