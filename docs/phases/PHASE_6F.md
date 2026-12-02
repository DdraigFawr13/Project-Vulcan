# Phase 6F: Water and weather

The valley's water and sky become things that happen to a colony and that it answers: floods, droughts, gales, hail, lightning, deep snow and rockfall grow out of the running weather; colonists answer with bridges, ditches, banks, drained marsh, terraces and adits into the mountains, each from a strain they feel. From the design form https://claude.ai/artifact/PvSqyc8DJqt5DGNijBjFux, every recommendation (V-271). The spec's own forks are on the spec form (link in Status).

What exists today is in `docs/WATER_AND_WEATHER.md` "Today".

## Status

- [x] Design form answered, 2026-11-20, every recommendation (V-271)
- [x] Spec form answered, 2026-11-30, every recommendation (V-272)
- [ ] Slice 1, the river's level and floods (engine): mock-up sent 2026-12-02, every recommendation (V-274); level, spate, floods, drowned rows, spoiled goods, silt and falling clay walls built 2026-12-02; wading in spate (q3) next
- [ ] Slice 2, weather events (engine)
- [ ] Slice 3, living with the river (engine)
- [ ] Slice 4, the land law, ditches and the mill leat (engine)
- [ ] Slice 5, shaping the land (engine)
- [ ] Slice 6, into the mountains (engine)
- [ ] Slice 7, rivers that move (engine)
- [ ] Slice 8, water and weather on screen (screens and art)
- [ ] 6F balance and review

## The rule all of this keeps (V-041, V-049)

The player never digs a tile, places a bridge or picks a tunnel. Colonists feel a strain (a field parched, the ford shut, the marsh wasting good land, ore inside the hill, a home flooded) and choose where to answer it. Levers stay the Build sheet's rows, priorities, stock levels and laws, plus one new law, The land (Leave it be / Work it gently / Bend it to our needs), weighed by belief. Every change to the ground has a line naming who did it and why. A flood that drowns the barley, or a drought a colony never recovers from, is a story (north star, 2026-11-20): nothing is tuned so every valley survives.

## Design (VR-62)

Detail, with what each system owns, reads, gives, fails on and tests: `docs/WATER_AND_WEATHER.md`. Numbers in brackets are the design form's questions; "spec form qN" names the spec form's.

- **The river and the sky (q2 to q5).** Events grow out of the running weather, each valley's rain, river, rock and marsh setting the odds; 6U's turning points and Phase 8's storyteller only nudge them. The river has one level, raised by rain on the hills: in spate it cannot be waded, past its banks it spills onto low ground by height (daily, the river corridor only), leaving silt and a flood line that witnesses remember until they are gone. Fog is Later.
- **Works from need (q6 to q9).** Stone bridges after 6D's stepping stones and timber (timber can wash away); ditches when hand-watering fails, silting each spring; drained marsh, flood banks, levelled plots, terraces, a mill pond and leat; a great flood may cut a new course, and turning the river is a great work. Fish ponds and field stones are Later.
- **The mountains (q11, q12).** Adits into a mountain face from a seam, stone wanted, a cool store or a home in the rock; rare cave-ins where tunnels lack props, mine floods from groundwater.
- **Extras (x1 to x7).** Weather lore, the river spirit, floods turning things up, foul water after a flood, the frozen river road, snowed in. Downstream anger is Later.

Left out on purpose: a lever that names a tile, bridge, ditch or tunnel; flowing water on every tile (q4 C, too slow).

## How 6F fits beside 6U

6U (V-266) owns pastimes, leans, ambitions, troubles, turning points and big works; 6F the river, the weather and work on the land. They meet here: 6U's turning points read 6F's floods and hard winters as causes; turning the river is one of 6U's big-work kinds (spec form q7); 6U's sameness check measures 6F's balance. Order is spec form q1.

## Slices and order

Each slice gets a mock-up form, then a fresh build thread (VR-74); over 1,200 lines it splits (VR-58). Balance runs use picker valleys.

### Slice 1: the river's level and floods

Mock-up: Engine (five years on six picker valleys: the river's level by month, spates, fords shut, floods past the banks, tiles and things under water, silt, flood lines, sample lines). Done when: a spate's line cites the days of rain behind it; a tile floods only if it is low enough to be reached by height from the river (test); flooded stores and crops are lost with a line; the daily river work stays inside the speed budget (`npm run check` under 40 s).

- Waits for: nothing in 6U; not built beside a 6U slice that changes `map` or `weather`.
- Reading list: `docs/DECISIONS.md` V-150 V-202 V-255; `src/engine/weather/MODULE.md`; `src/engine/map/MODULE.md`; `src/engine/build/MODULE.md` (fords); `docs/WATER_AND_WEATHER.md`

### Slice 2: weather events

Mock-up: Engine (ten years on six valleys: each kind of event with its cause and what it cost, and weather lore). Done when: every event's line cites the spell and days behind it; no event fires outside its spell; a valley's commonest hard event follows its land (the spec form's q2 numbers).

- Waits for: Slice 1.
- Reading list: `docs/DECISIONS.md` V-122 V-150 V-255; `src/engine/weather/MODULE.md`; `src/engine/land/MODULE.md` (dry spells); `src/engine/fire/MODULE.md`; `docs/WATER_AND_WEATHER.md`

### Slice 3: living with the river

Mock-up: Engine (ten years on four valleys: siting above the flood line and who remembered it, banks, the stone bridge, a bridge carried off, foul water, finds, the river spirit, the river road). Done when: a home sited by flood memory cites the remembered flood; once nobody remembers, siting forgets with no special case (test); a timber bridge lost names the flood.

- Waits for: Slice 1; not beside 6U Slice 3 or 4 (both change `build` siting).
- Reading list: `docs/DECISIONS.md` V-244 V-255; `src/engine/build/MODULE.md`; `src/engine/tales/MODULE.md`; `src/engine/faith/MODULE.md`; `docs/WATER_AND_WEATHER.md`

### Slice 4: the land law, ditches and the mill leat

Mock-up: Engine (ten years on four valleys of different rain: the land law's answers by belief, ditches dug, silted and cleared, the leat and pond, fields saved and lost). Done when: under Leave it be no ditch is dug, with a line; a ditch's want cites the parched field and the water carried; the law's answers are law events like every law.

- Waits for: Slice 2 (droughts).
- Reading list: `docs/DECISIONS.md` V-108 V-133 V-157; `src/engine/law/MODULE.md`; `src/engine/land/MODULE.md`; `src/engine/crafts/MODULE.md` (mill); `docs/WATER_AND_WEATHER.md`

### Slice 5: shaping the land

Mock-up: Engine (ten years on four valleys: marsh drained and what was lost, plots levelled, terraces stepped, by whom and why). Done when: each work's want names its strain (land short, a plot wanted, a steep valley); a drained tile's line cites its ditches; marsh reeds and birds go with the marsh.

- Waits for: Slice 4 (the law and the ditch work).
- Reading list: `docs/DECISIONS.md` V-202 V-244; `src/engine/map/MODULE.md`; `src/engine/build/MODULE.md`; `src/engine/land/MODULE.md`; `docs/WATER_AND_WEATHER.md`

### Slice 6: into the mountains

Mock-up: Engine (ten years on four valleys, two walled by mountains: adits and why, rooms cut in the rock and who lives there, props, cave-ins and mine floods). Done when: an adit's want cites its seam, stone, store or home; a cave-in only where a tunnel stood unpropped, with a line naming the missing logs; a mine flood names the groundwater it broke into.

- Waits for: Slice 2 (wet years); not beside 6U Slice 5 if both change `calling`.
- Reading list: `docs/DECISIONS.md` V-030 V-193 V-215 V-227; `src/engine/mine/MODULE.md`; `src/engine/map/MODULE.md`; `src/engine/land/MODULE.md`; `docs/WATER_AND_WEATHER.md`

### Slice 7: rivers that move

Mock-up: Engine (twenty years on four valleys: great floods that cut a new course, the old bend left as a pond, a mill or field stranded; a turned river as a big work, how far it got). Done when: a new course needs a great flood and a low bank, with a line; the river still reaches the map's edge or a lake (the map's water check holds); the turned river is a big-work kind under 6U's rules.

- Waits for: Slices 1 and 3; 6U Slice 7 (big works).
- Reading list: `docs/DECISIONS.md` V-266; `src/engine/map/MODULE.md`; 6U's big works detail once merged; `docs/WATER_AND_WEATHER.md`

### Slice 8: water and weather on screen

Mock-up: UI at 390 px (the weather chip with a warning, the river's level, the flood line and flooded tiles on the map, the land law row, the new works and their tile pages; art for flood water, ditch, bank, stone bridge, adit mouth, terrace). Done when: every new row works while paused; `npm run test:browser` passes with the new checks in their own spec; art in a PixelLab pass inside the spec form's q10 cap.

- Waits for: Slices 1 to 7.
- Reading list: `docs/UI_STYLE.md`; `src/ui/MODULE.md`; `src/render/MODULE.md`; `docs/ART.md`; `docs/ART_DIRECTION.md`

### 6F balance and review

Ten years on six picker valleys with 6U's sameness check, held to the spec form's q2 numbers. Then `phase-review`.
