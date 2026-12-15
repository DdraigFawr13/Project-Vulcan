# The stone circle, artifacts, the hungry stone and the weather-caller (Phase 7 Slice 7)

Detail for Slice 7 of `docs/phases/PHASE_7.md`; the design is `docs/MAGIC.md` "Stations", "The weather-caller" and "The hungry stone" (V-320), built on the gift (V-328), learning (V-336, V-339), spells and overcasting (V-332), magic seen (V-334), the still, enchanting and wards (V-343) and big works (V-288). Find water moved here from Slice 3 (`docs/SPELLS_AT_WORK.md`), since it needs well siting. This file holds the mock-up's measurements and answers (V-354).

## Mock-up (2026-12-15)

Round `questions-p7-s7-1` on the form inbox https://claude.ai/artifact/3uwwnUzqDvnZWWLa2XxfAv; mock-up page https://claude.ai/artifact/3ZYdTVhphV19rvsXCyf561 (the circle's place page, an artifact's item page and the ledger drawn into the live game, Glen valley 1, at 390 px). Recommendations taken as answers (Morgan 2026-12-14 21:29 UTC, "Continue with your recommendations"); the round stays open for vetoes. A fresh reviewer read the page: 8 major and 4 minor findings, 11 taken (the jargon list was eased with a words box, not cut). Source and data: `/mnt/project-files/vulcan/p7-s7-mockup/` (`data/run.mjs` the runner, `data/an.py`, `scenes.py` and `scene.cjs` the pictures, `qs.py`, `gen.py` and `body.html` the page, `round.py` the round).

- **Measured (main `1da6ea1`; `anvil/1`, `smoke/2`, `tallow/1`, `glen/1`, 3 years each):** people 6, 19, 32 (Glen 9). Aura spots 3, 3, 4 (Glen 3); nearest from the green 49, 60, 17 (Glen 25) tiles, on an old wood, an old wood, a deep lake (Glen a spring); peaks 90 to 181. Gifted living there: none, none, Vigvald (life 6) and Eirmund (mind 4, came day 840) (Glen: Thura fire 5 and Thura water 4, born years 2 and 3); none taught in 3 years; three taught Gifted strangers in the runs never lived in a valley; 5 to 7 strangers a valley turned away for the hall, no hedge-witch stayed. Droughts 0, 1 (41 days, the only well dry), 2 (26, 21) (Glen 2: 26, 23). River floods (days) 0, 7, 6 (Glen 0). Curios found far out 11, 9, 10 (Glen 5). Prophets opened 2, 3, 2 (Glen 2). Great works: a salting house; none; a well-house then a great granary (Glen a wall); no standing stone.
- **Found:** no valley would have been offered a circle in 3 years (no taught Gifted lived in one), so the circle, the hungry stone and the weather-caller are rare; the balance slice should check a ten-year run sees one. No water or air Gifted grew up anywhere. Curios are common enough for one in 12 to be an old thing. Prophets, the hungry stone's root, opened everywhere. `items.json`'s helm and harp have no cost (`downsides`), so the build gives them one (P7.5).
- **Estimated (not measured):** everything the circle, the cup, Thura and Throkk do in the pictures; Thura is shown grown and taught at her real power 4.

## Answers (V-354; recommendations)

- **q1 Raising a circle:** a great work the moot chooses (a twelfth kind beside V-288's eleven; amends MAGIC.md's "a Build sheet row"), offered once a taught Gifted lives in the valley and the Strange ways law is not at Drive out, spoken for by the Gifted and by those whose people honour magic; raised on dry ground beside the nearest aura spot anyone can walk to, in three stages of stone.
- **q2 What it does:** within 6 tiles a Gifted counts 2 stronger, a lesson counts twice and a cast costs half the rest; a teacher takes a pupil there one day a fortnight; the weather-caller calls there; a place in tales and the hungry stone's ground.
- **q3 Artifacts:** found only, rarely: about one curio in 12 is an old thing instead, as may be a great flood's wrack, the deepest cavern or a grave-robber's dig; each one of `items.json`'s eight kinds with its gift and a cost that fires; kept a year it may wake a gift once (`awakenings.json` `bound-item`).
- **q4 A called rain:** a taught grown Gifted of water a week into a drought calls at the circle or the fields: at power 8 rain the next day and the drought ends; under 8 an overcast, a shower that eases the drought a week, with the overcast's 1 in 10 step toward burning out (V-332 q4); an air Gifted calls the warm wind in a hard frost the same way; asked again each dry spell; a flood within a season after a call is blamed on the caller in a tale.
- **q5 The hungry stone's luck:** real and small, each a line: food or goods, one field row's next harvest a step better; a beast from the flock, one more lamb at the next lambing; the stone asks more each time, at the last a grown-up's life, which the keeper may take, heard under the Killing law.

## Defaults (the round's veto list; blank means each stands)

- The circle is never offered under Drive out; at Watch only the Gifted's own household speaks for it; given up, it is a ruin like any great work.
- A standing stone raised within 6 tiles of an aura spot counts as a circle for the hungry stone only.
- Find water: a taught Gifted of water, asked when a well is wanted or one ran dry in a drought, sites the well; a well so sited never runs dry (build `welldry.ts`), and its page names her; one cast.
- Artifact odds: 1 in 12 curios, 1 in 6 great floods' wrack, 1 in 3 on first reaching the deepest level, 1 in 10 graves with goods robbed; at most one every two years in a valley.
- Artifact costs: envy (one who wants it holds bad blood with its holder), drawing thieves (the light-fingered goes for it first), a curse (a fall, a fever or a soured row about once a season); the helm gets envy, the harp draws thieves; nobody under grown holds one, it goes to the store when its holder dies; a ring's power counts only for a Gifted, and with the circle the higher lift counts, not both.
- A kept artifact wakes a gift after 336 days, 1 in 20 a month, at most to Gifted, once per artifact.
- The weather-caller (a `callings.json` dark entry on 6E's frame) opens on a taught grown Gifted of water in a drought a week old, or of air in a hard frost; stages called once, asked each dry spell, calls harder, blamed for a flood; turns the valley's thanks, a flood bank built; ends the rain-maker, burnt out, or hunted for the flood.
- The warm wind (air, power 8) lifts the day 6 degrees for a day in a hard frost; never thaws river ice faster.
- The hungry stone opens on a devout or melancholic grown-up, or a prophet, after a death, a blight or a lost beast within 84 days of a circle or standing stone raised; stages offerings, beasts, a life asked.
- The life asked is a grown-up the keeper holds bad blood against or an outsider, never a child, never the keeper's kin; a moot may vote the stone down at any stage; turns the stone thrown down, the keeper's kin, a luck that fails; ends the stone broken, the keeper shamed, cast out or hanged, or the stone town (6E's cult town).
- Every called rain, artifact found, cost fired and offering made is a ledger line naming its cause.

## Done when (P7.5)

Every artifact in content has a cost and it fires; a circle stands only beside an aura spot; a called rain's line cites the caller and the drought; a well a Gifted sited never runs dry; nothing in this slice touches a child.

## Part 1 as built (V-356): the stone circle and find water

Engine `src/engine/bigwork/circle.ts`, entity `circle.ts`, gift `water.ts`; content works.json `circle` and kind `circle`, buildings.json `circle-ring`, `circle-upright`, `circle-lintel`, abilities.json `find_water`.

- **Offered:** at a held moot after a fed winter (as every great work), once a grown, taught Gifted lives in the valley (not a hedge-witch passing through), never under Drive out, and only while a surface aura spot has known, walkable ground within 6 tiles reachable from the green (an unscouted spot waits to be found). Its line names the Gifted ("for its Gifted Thura") and cites the first one's teaching.
- **Voices:** nobody speaking, the elder never chooses it alone; a taught Gifted speaks for it first; one whose people honour magic (`honoured`, `sacred`) speaks for it after the known lean of their trade; under Watch only a Gifted's own household speaks for it.
- **Sited:** beside the aura spot nearest the green where it fits (else the next), a 5 by 5 footprint never more than 6 tiles from the spot, on known dry ground like any building (`build siteWork`'s new `keep`); the sited line names the spot ("by the water aura spot at a spring"). Three stages of stone: ring stones, standing stones, lintels. Art: the great works' stone floor for now (screens in Slice 9).
- **What it does (finished):** within 6 tiles a Gifted counts 2 stronger for which spells they may cast (a dimmed one gets them back there), an hour of lessons counts twice, and a cast costs half its rest.
- **Find water:** a water spell at power 2 (taught or read like any), cast once by a taught water Gifted awake above ground for a well planned, else one run dry in a drought; the well never runs dry after (build `foundWell`), a dry one gives water at once, and the well's page says "found by Thura; it never runs dry". Under Watch it is cast only from home, as any spell.
- **A work begun stands:** a circle chosen or building goes on if the law later moves to Drive out (the law's hearing of the Gifted is Slice 4's); only the offer is barred.
- **Left for later parts:** a teacher taking a pupil to the circle a day a fortnight and the weather-caller calling there (part 3), artifacts (part 2), the hungry stone (part 4). Until the teacher's trip, lessons count twice only when teacher and pupil happen to be by the circle.
- **Not measured on a real run:** no valley grew a taught Gifted in the mock-up's 3-year runs, so no circle was offered there; tested on forced valleys only. Flagged for the balance slice.

## Part 2 as built (V-358): artifacts

Engine cunning `relic.ts`, `relicost.ts`, entity `relic.ts`; content cunning.json `relic`, items.json `downsides` (helm envy, harp theft), memories.json `covets`, events `relic.*`.

- **Found only:** 1 in 12 curios come on out on the land, 1 in 6 great floods' wrack found, 1 in 3 first reaching the deepest level, 1 in 10 graves robbed; never two within 672 days (two years). It is one of the 8 artifact kinds in one of its forms (a sword or an axe, a crown or a torc). The finder keeps it if grown and of the valley, else it goes to the store; the line says where and what it gives ("a blow 2 steps surer in a fight").
- **Gifts:** a blade, bow or helm makes its holder's blow surer in a fight (herding `fight.ts`, as skill levels); a ring lifts a Gifted's power by 3 for what they may cast, the greater of it and a circle, never both. The attribute gifts (charisma, willpower, perception, endurance) are recorded but nothing reads them yet: left for the balance slice.
- **Costs (every kind has one):** envy, once a season at most and 1 in 28 a day, a grown-up not of the holder's kin (the greedy first) comes to covet it, a grudge the bargain-witch can sell a curse on; theft, the same odds, one on the light-fingered path takes it from its holder or the store, and the holder holds it against them; the curse (ring, cup), 1 in 84 a day, ill luck on its holder: a fall (a light cut to a leg) or a wasting fever or a soured row, as a bought curse lays them (a witchcraft ward turns the fever, as it does a bought one).
- **Holder dead:** it goes to the store, with a line citing the death (also if the holder leaves or becomes a guest); whoever keeps it next is a thief.
- **Waking:** kept a year by a grown-up, every 28th day of keeping 1 in 20 (awakenings.json `bound-item`) a gift wakes in its holder, up to the Gifted tier, once a thing, as long study wakes one (gift `wakeGift`); a theft starts the year afresh.
- **Not on a page yet:** lines and annals carry it; a held thing on the person sheet waits for the magic screens slice.


## Part 3 as built (V-360): the weather-caller and the day at the circle

Engine `src/engine/rite/` (new module: `call.ts`, `trip.ts`, `blame.ts`), entity `skycall.ts`, weather `called.ts`, calling test `sky`; content callings.json entry `weather-caller` and `dark.sky`, works.json `circle.trip`, events `circle.trip`, `rite.called`, `rite.strained`, `rite.blamed`, tale `sky-blamed`, memories `strained`, `rain-thanks`, `bank-eased`.

- **The day at the circle:** once a circle stands, one day in 14 (by the bond) a teacher and pupil both walk out to it in their working hours and stay till the day's work ends; their lessons there count twice (part 1). One line a day: "Thura took Eirmund to the stone circle for a day of lessons."
- **Opens:** a grown taught Gifted of water in a drought 7 days past its start, or of air in a hard frost (-5 °C, gift.json `cast.hard`), never yet heard at the moot as a witch. The opening line cites the drought.
- **The call:** once in 7 days while the need lasts (5 at the later stages), on a working day, out at the stone circle if one stands (else where they stand), an hour of calling. Power 8 or more (the gift, plus the circle's 2 or a ring's 3, plus 2 at the harder stages): rain tomorrow, and the drought's end cites the call; or the warm wind, 6 °C warmer tomorrow, worked out after the ice, so river ice never thaws faster. Under 8: a shower that takes 7 days off the dry run (the drought eases but goes on), or a breath of 3 °C. Lines `rite.called` (strong, notable, in the annals) and `rite.strained` (weak) cite the drought (or the frost's spell) and the caller's teaching. Rest: a cast's (half at the circle); weak or harder, the overcast's three, with its 1 in 10 toll.
- **What the valley makes of it:** a drought ended by a called rain leaves the caller "the valley thanked me for the rain"; a river flood within 84 days of a call of rain is laid at the caller's door by a grown-up not their kin (`rite.blamed`, once a call, a made-up tale of witchcraft only the blamer holds at first, so fear and the Strange ways law can follow); a flood bank laid after that eases the caller.
- **Stages:** calls; asked (2 calls); harder (2 weak calls: power 2 more, always overcast); blamed (a flood laid at their door). **Turns:** heard at the moot as a witch ends it `hunted`; the overcast toll ends it `burnt` (they may then open the burnt-out); 3 strong calls end it as the Rain-maker; the flood bank steps them back; thanks step them back 1 time in 3. 336 days without a call steps back.
- **Not measured on a real run:** no valley grew a taught water or air Gifted in the mock-up's 3-year runs (V-354), so the path is tested on forced valleys only (`rite.test.ts`); flagged for the balance slice with the circle.
