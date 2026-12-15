# Spells at work and the burnt-out (Phase 7 Slice 3)

Detail for Slice 3 of `docs/phases/PHASE_7.md`; the design is `docs/MAGIC.md` "Spells (Slice 3)" and "The burnt-out" (V-320), built on learning (`docs/LEARNING_MAGIC.md`, V-330). This file holds the mock-up's measurements and answers (V-332).

## Mock-up (2026-12-15)

Round `questions-p7-s3-1` on the form inbox https://claude.ai/artifact/3uwwnUzqDvnZWWLa2XxfAv; mock-up page https://claude.ai/artifact/LEjAzen5Kkm87QtonfEi9m. Recommendations taken as answers (Morgan 2026-12-14 21:29 UTC, "Continue with your recommendations"); the round stays open for vetoes. A fresh reviewer read the page: 12 findings, 10 taken (the per-valley spread of rest and the table's width only in part). Source and data: `/mnt/project-files/vulcan/p7-s3-mockup/` (`data/run.mjs` the runner, `numbers.py`, `pics.py`, `gen.py` and `body.html` the page, `round.py` the round).

- **Measured (main `b850e80`, two years each on `anvil/1`, `smoke/2`, `tallow/1`, about 6 minutes a valley):** 31 people lived there (5, 10, 16). One Gifted: Vigvald (Tallow, Skarn, life, power 6, untaught). Houses with sleepers fell below 0° on 37, 57 and 62 nights, to -5° or colder on 3, 22 and 32; the coldest was -9° (Smoke, Tallow); their fire was out by 5 am on 86, 79 and 90% of house-nights; someone woke Cold on only 0, 6 and 9 mornings. The middle of a person's lowest rest of the day was 4,900 of 10,000 in all three; below Tired (3,000) on under 0.3% of person-days. Wounds 14, 19, 19 (deep 2, 1, 0); flux 5, 6, 4, killing one in Anvil (Throkk) and one in Smoke (Modin); droughts none, one of 41 days, two of 26 and 21.
- **Found:** beds keep sleepers warm, so warming a house mostly saves firewood and is seldom life or death. Nobody in the three valleys ever worked the healer's job (`heal` 0 days); the hurt are bound and the sick brought draughts by whoever is near. Vigvald's days were mostly carrying, building, cooking and tending the fire, so with spells only in a Gifted's own trade she would almost never cast. Each spell has its own `usesPerDay` in `abilities.json` (kindle 3, soothe 2, read the rain 1) beside the tier's `maxUsesPerDay` (5 for gifted); second spells need power 4 and willpower 6 to 8.
- **Estimated (not measured; nobody casts yet):** warm a room on Tallow's -9° night holds the house near +7° all night (the room-air model, `fire.air`, at a leak of 100 per mille); five casts at 500 take the middle 4,900 to 2,400.

## Answers (V-332; recommendations)

- **q1 Where a Gifted casts:** in their own work, and in a new job only the Gifted have, "work of the gift" (sitting with the sick, warming a house in a frost, sweetening a foul well), taken up through the work priorities like any job. Widens MAGIC.md's "as part of a job of its trade".
- **q2 What a cast costs:** 500 of the 10,000 rest (the schools' `castingCost.fatigue` 5, read as 5 in 100); about three casts on a typical day before Tired.
- **q3 What pushes an overcast:** a life, a house or a harvest at stake (a deep wound or deadly flux, a lived-in house at -5° or colder, a drought), and only one overcast for each such trouble, never one a day.
- **q4 Burning out:** each overcast, 1 in 10 a step on the burnt-out path (worn, dimmed, spent).
- **q5 Warm a room (new, fire):** cast at bedtime in a frost, it warms the house the caster sleeps in as a good fire would (its air driven towards firewood's heat), all night, with no firewood.

## Defaults (the round's veto list; blank means each stands)

- Spells by school: fire kindle and warm a room; water read the rain, sweeten the well and find water (new); earth mend and shape stone; air read the sky and fair wind; life soothe and healing touch; mind calm and clear sight. Fire's flame lash and other fighting spells wait for Phase 8.
- Effects, to tune in the build: kindle saves a quarter of that fire's day of firewood; mend and shape stone take half the time; soothe heals a day sooner without pain's low mood; healing touch halves festering and healing days; read the rain or the sky lets hay be cut on a day that stays dry; calm keeps the flock in the fold when wolves are near; find water sites a well that does not run dry.
- Each spell keeps its own uses a day and a Gifted casts at most the tier's `maxUsesPerDay` in all; they stop casting once Tired unless they overcast.
- An overcast may work at half strength and costs three times the rest; reaching for a power-8 spell (call the rain, warm wind, ward off sickness, still a fever) is always an overcast.
- The burnt-out (a `callings.json` dark entry on 6E's frame): worn (sleep rests them only three quarters; grey at the temples), dimmed (power falls two; a cast now and then fizzles), spent (tier to none, a lifelong memory). Turns a step back: the valley's thanks (a tale of what they did), a pupil to teach, or a season with no overcast. Ends: at peace teaching a pupil; or bitter, into drink (the drunkard's opening eased) or envy of a new Gifted (Slice 4's hunt).
- Taught children cast only first spells, never overcast and never walk the burnt-out path (V-250 q6).
- A line the first time each spell is cast, then only when a cast changes what happens (a house warmed in a frost, a wound healed early, a well sweetened), every overcast and every fizzle; a count of casts on the person sheet.
- One dark path a person: a Gifted already on another path does not open the burnt-out.

## Build, part 1 (V-341)

Engine `gift/cast.ts`, `warm.ts`, `overcast.ts`; fire `warmRoom` (rows `warm`, `warmBy`); dials gift.json `cast`; abilities.json `warm_room` (fire, power 3, once a day).

- **Where a spell is cast:** in the work already chosen. Kindle at a lit fire within a tender's reach of the cook, baker or tender, adding 360 minutes of fuel, only while the fire holds no more than a tender tops it to. Mend (building, masonry) and shape stone (quarrying, masonry): an hour of that work at twice the pace, as a knack does. Warm a room: lying down at 22:00 or 23:00 when the weather at their tile is 0° or under, in a closed room with a hearth not already warmed tonight, it holds the room's air towards firewood's heat (20°) till 06:00, with no fuel.
- **What it costs:** 500 rest a cast, at most the spell's `usesPerDay` and the tier's `maxUsesPerDay` in a day, none once Tired (under 3,000).
- **Overcast (q3, part 1: the hard frost only):** a grown Gifted spent or Tired, lying down at -5° or colder, warms the house once that cold spell at half strength for 1,500 rest (`gift.overcast`, citing the weather spell). Wounds, flux and droughts come with the healing spells (part 3) and the weather-caller (Slice 7).
- **Lines:** `gift.cast` the first time a person casts each spell and every night a house is warmed in a frost; `gift.overcast` every time. The gift row counts `casts` and `over`.
- **Children:** cast only their first spell (always a first-power one: kindle, mend, soothe, read the rain or the sky, calm) and never overcast.
- **Measured (scratch trace, one year each on `tallow/1` and `smoke/2`; a founder made a taught fire Gifted with kindle and warm a room, another a taught earth Gifted with mend and shape stone; 1.5 and 1.2 minutes a valley-year):** the fire Gifted cast 70 and 201 times (30 and 68 warmed nights, -6° the coldest), the earth Gifted 188 and 104; the middle of their lowest rest of the day stayed 4,900, Tired on 2 and 5 days (Tallow), 7 and 0 (Smoke). Overcasts: none on Tallow, 5 on Smoke (a house at -5° on five cold spells, the caster already Tired). In ordinary runs nobody casts yet: the only Gifted in the mock-up's three valleys was untaught, and the job of the gift (part 3) is what lets a life Gifted cast.

## Build, part 2 (V-342)

The burnt-out as a dark path on 6E's frame: callings.json `burnt-out` (engine dark opens, steps, eases and ends it), engine gift `burnt.ts` (what each stage does to the gift), needs (sleep for the worn). Dials: gift.json `cast.burn`, `toll`, `gone`; the path's own `starve`.

- **The toll:** each overcast, 10 in 100 leaves the memory "Reached past my strength, and it cost me" (`overcast-toll`, fresh 84 days, mood -2). It is the path's opening bar and its feed: the path opens at the frame's next look at the paths (every 28 days at 07:00), and each later toll, once a stage's 7 days are served, takes them a stage on.
- **Worn:** sleep rests them three quarters (rest rises 75%); its sign "sleep never quite rests them, and they are grey at the temples". **Dimmed:** power falls two while the stage holds (spells now past it are not cast), and one cast in five fizzles (`gift.fizzle`: the rest spent, nothing done). **Spent:** the tier goes to none for good, `gift.spent` names the school, and the memory "The gift went out of me" stays for life.
- **Turns:** 84 days with no new toll (the path's `starve`, for "a season with no overcast": tolls come only with overcasts) eases them back a stage, giving the power back; from worn it ends, the gift rested. Teaching a pupil in the gift (a live bond as teacher, held a stage's 7 days) ends it at peace (memory "Made peace with what the gift cost"). The valley's thanks needs magic seen (Slice 4), so it is not a turn yet.
- **Ends:** spent, each day 4 in 100 the going turns bitter: the path ends with the memory "Bitter at the gift that left me", which the drunkard's opening now reads as a loss beside a death in the family. Envy of a new Gifted is Slice 4's hunt, which can read the same memory.
- **Never:** a child (the frame looks only at grown-ups, and children never overcast); one already on another dark path (one path a person).
- **Measured** (smoke/2, 2 years from part 1's forced taught Gifted, toll odds raised to 100 to see the path): the fire Gifted overcast 6 times; the burnt-out opened, went worn then dimmed 10 days on (7 fizzles), eased once after 84 days with no toll, and ended at peace teaching Rurikar. At the real 10 in 100 (same valley, same 2 years): 10 overcasts, one toll, and the path opened and was still worn at the end. Both runs on the part 2 code before its review fixes.

## Build, part 3 (V-345)

Engine gift `job.ts` (the job), `heal.ts` (soothe, healing touch); people jobtable row `gift`; health wound and bout `magic` (the spells laid on it); dials gift.json `cast.job` (`sit` 60, `warmFrom` 16) and `cast.spells` (`does` `heal`); jobs.json `gift`; work.json Care heading; lamp.json `dim` (worked by a candle after dusk).

- **The job (q1):** "Work of the gift" on the Work sheet under Care, shown once someone is taught a gift, taken up at the person's priority like any job, only by a taught, grown Gifted. A life Gifted walks to the nearest hurt (a deep or grave wound) or sick person not being carried and not already sat with, whom a spell of theirs has not touched, and sits up to an hour; a fire Gifted, from 16:00 when the frost is at the hearth, walks to the hearth of a lived-in house not their own and not warmed tonight. The cast is the hourly one (part 1), so it also comes at a healer's dressing or draught.
- **Soothe:** a wound mends a day sooner (a sickness ends a day sooner). **Healing touch:** half the mending left is done at once and a fever's days left are halved; a sickness's days left are halved and a grave case's chance of dying halved. Each once a wound or bout; the line names who and what (`gift.cast`, citing the hurt or sickness line).
- **Overcast (q3, part 3):** a wound that could kill (mortal, or of the gravest severity) or a sickness turned grave, once each, at half strength. A Gifted spent or Tired goes only to those.
- **Not built:** pain's low mood (soothe's "without pain's low mood": no pain mood exists to lift); a drought's overcast waits for the weather-caller (Slice 7).
- **Measured** (scratch trace on the code before its review fixes, one year each; founder 0 made a taught life Gifted with soothe and healing touch, founder 1 a taught fire Gifted with kindle and warm a room; 1.1 to 1.3 minutes a valley-year): `smoke/2` at the default priority, the life Gifted spent 16 hours at the job and cast 8 times (2 deep wounds, 2 sicknesses, every one touched), the fire Gifted 0 hours there (25 warmed nights at home); with the job first for both, the life Gifted 3 hours and 4 casts, the fire Gifted 108 hours and 35 warmed nights. `tallow/1`, the job first: 5 hours and 6 casts, 96 hours and 23 warmed nights. No overcasts and no deaths in the three runs.

## Build, part 4 (V-347)

Engine gift `land.ts` (read, calm, sweeten), `job.ts` (the well); flock columns `covered`/`coverBy`, `calmed`/`calmBy`; line `flock.calmHeld`; dials gift.json `cast.spells` (`does` `read`, `calm`, `sweeten`).

- **Read the rain, read the sky:** at farm or herd work on a wet day (not at midnight), the caster sees the turn and every swath of cut hay is covered till the next midnight: that day's spoil (a fifth) is not lost. The wet day's spoil now falls at its end, the midnight after, not the midnight it began.
- **Calm (q1):** at herd work while the pack is hungry enough to visit, and the flock is out or the pack hungry enough to break a fold, the flock lies quiet till dawn: the pack passes it by, one line citing the cast and the pack's hunger.
- **Sweeten the well:** beside a foul well, at the cleaning job or the work of the gift (the Gifted walks to the nearest foul well no one holds), the well is clean at once; the line cites the fouling.
- **Not built:** find water (siting a well that does not run dry needs well siting; waits for Slice 7 with the weather-caller).
- **Measured** (scratch trace, one year each; founders 0-2 made taught Gifted: water with read the rain and sweeten, mind with calm, air with read the sky; 1.3 minutes a valley-year): `anvil/1` read the rain once and calmed 4 times, the pack never came to a calmed flock; `smoke/2` read the sky once. No well fouled and no hay spoiled in either year.

