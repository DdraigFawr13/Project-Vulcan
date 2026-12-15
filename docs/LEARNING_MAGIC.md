# Learning magic and the hedge-witch (Phase 7 Slice 2)

Detail for Slice 2 of `docs/phases/PHASE_7.md`; the design is `docs/MAGIC.md` "Learning (Slice 2)" (V-320), built on the gift (`docs/THE_GIFT.md`, V-325, V-328). This file holds the mock-up's measurements and answers (V-330).

## Mock-up (2026-12-14)

Round `questions-p7-s2-1` on the form inbox https://claude.ai/artifact/3uwwnUzqDvnZWWLa2XxfAv; mock-up page https://claude.ai/artifact/ER7dxLyF4DgT5nMxQos7np. Recommendations taken as answers (Morgan 2026-12-14 21:29 UTC, "Continue with your recommendations"); the round stays open for vetoes. A fresh reviewer read the page: 9 findings, 8 taken (the ninth, trimming the table further, partly). Source and data: `/mnt/project-files/vulcan/p7-s2-mockup/` (`data/run.mjs` the runner, `gen.py` and `pics.py` the page, `round.py` the round).

- **Measured (main `0ab6f55`, the gift live):** Anvil and Glen 5 years, Smoke 4, Tallow 3 (about 25 minutes, four at once). 62 people lived there: 7, 18, 28 and 9. One was Gifted (Vigvald, Tallow, a Skarn founder, life, power 6, untaught); 17 faint. Wandering masters came 3, 3, 1 and 3 times; the schoolrooms wrote 11, 6, 9 and 10 books. The zealot named a witch 2, 2, 12 and 7 times with no magic in the game.
- **Found:** every map has 2 to 4 surface aura spots, so "a valley with an aura spot or a Gifted" (V-320) lets a hedge-witch come to every valley; the town's middle (the median of home beds) is within 30 tiles of a spot in Glen (the spring, 16) and Tallow (the lake, 25), not in Anvil (46) or Smoke (63). Gifted people are rare in small valleys: 1 among 62 people in 17 valley-years (Slice 1: 2 among 37 in 8). Tallow's one Gifted, Vigvald, is a Skarn woman (a people wary of magic) whom the valley's zealot already named a witch on day 70, with no magic seen (6E).
- **Spells within a Gifted's reach (power 3 to 6), from `abilities.json`:** a first spell at power 1 in each school (kindle, read the rain, mend, read the sky, soothe, calm) and a second at power 4 (water sweeten the well, earth shape stone, air fair wind, life healing touch, mind clear sight; fire's is flame lash, a fighting spell left to Phase 8). Slice 3 adds warm a room and find water.

## Answers (V-330; recommendations)

- **q1 What brings a hedge-witch:** word of an untaught Gifted's signs (a sign told as a tale in the valley), or a town whose middle lies within a morning's walk (30 tiles) of a surface aura spot. Not every valley: a valley with neither never sees her. Amends V-320's "a valley with an aura spot or a Gifted" (every map has a spot).
- **q2 A season of teaching** makes a Gifted pupil taught and gives the first spell of their school; each later season with a teacher, or a year of reading their school's book, gives the next spell within their power.
- **q3 Teachers in the valley:** a taught, grown Gifted of the same school teaches one pupil at a time as a bond under the Apprentices law (own child first, then kin and friends, as V-189); the hedge-witch and books are the other two ways.
- **q4 Signs:** about one a season for each untaught Gifted, most often when upset or at work of their school; whoever is near sees it and it becomes a tale.
- **q5 The outburst:** once in a life, a grown untaught Gifted under great strain makes a real event of their school that damages things, never people (fire: the room's fire leaps and takes thatch and stores; air: a gust strips a roof; water: the stream rises over a field; earth: a wall cracks and must be mended; life: the flock breaks the fold; mind: a day of dread, a low mood, on all near). It never comes from a child or falls on one (V-250 q6).

## Defaults (the round's veto list; blank means each stands)

- The hedge-witch asks on the green, as a wandering master does, for a bed and food for a season; taking up or letting pass the ask is the player's lever. After the first year, on the first day of a spring or summer month, 15 in 100 while a reason holds (about two years in three); at most one visit a year, never while a master or another hedge-witch is staying.
- She is a grown woman or man of a neighbouring people, Gifted (power 3 to 6) or now and then strong, of the school of the Gifted she heard of, else of the near spot's school; "hedge-witch" for any of them.
- She teaches every untaught Gifted of her school in the valley, children too (beside her at work, or in the schoolroom's lesson hours), and works the season as a healer and herb-gatherer.
- At the season's end the valley talks her over as any guest; she settles if welcomed and either a pupil is unfinished or the town is within a morning's walk of a spot. One settled is a taught Gifted of the valley and can teach.
- A taught Gifted's spells can be written by the schoolroom's scribe as a book of their school, as with a trade book; only a Gifted of that school learns from it, at a year of reading for a season of lessons.
- A long read of any book may still wake a faint gift (V-325); faint is never taught and never casts.
- Every teaching line names the teacher, the book or the hedge-witch; a pupil's first taught line names who taught them.
- A child's signs make tales, never an accusation (V-250 q6). Only grown-ups break out.
- Great strain is a spouse, child, parent or sibling dead; a wound or a near escape from a beast; or a fight or a shaming at the moot.
- A taught Gifted casts nothing until Slice 3; until then being taught shows on the person sheet and in lines only.

## Build, part 1 (V-336)

Engine module `gift` (`learn.ts`, `bonds.ts`, `signs.ts`, `outburst.ts`, `burst.ts`, `witch.ts`) and engine asks `witch.ts`; dials in `gift.json` `learn`, `signs`, `outburst`, `witch`. Small defaults chosen in the build:

- **A season of lessons** is 120 hours with the teacher, both awake within 12 tiles of each other (`learn.hours`, `learn.reach`); a guess to tune. Fighting spells (`effect.kind` `damage`, so flame lash) are never taught (`learn.never`).
- **A valley teacher** teaches only a spell they know; under By choice (the custom) only their own child, kin (a parent or sibling) or a friend; under Every master anyone of their school.
- **Signs:** one in 3,000 awake hours, three times as likely in a low mood (under 4,000, Low or Miserable), twice at work of their school (about one a season); a sign nobody saw is still a line, but only a seen sign sends word.
- **The town's middle** for the witch's spot reason is the green (build `greenOf`), not the median of beds the mock-up measured.
- **Outburst:** 25 in 100 at each great strain. Grief is `health.died` (the dead's spouse, child, parent or sibling); fear is `health.hurt` or `wild.attacked`; rage is a brawl (`defy.brawled`, `tavern.brawled`), a punishment heard at the moot (`defy.punished`) or a witchcraft accusation (`dark.accused`). What each school does, within 8 tiles: fire takes the thatch of the house they are in or nearest and burns up to 3 stacks of stores in it (food, seed, flour, cloth, fleece, flax, clothes, candles); air strips a roof (the thatcher lays it again); earth drops one wall of the nearest house back to a plan for the builders; water drowns 6 rows of the nearest crop (`field.burst`); life, with a flock kept, has beasts trample 6 rows of the nearest sown field; mind gives every grown-up within reach a day of dread (`dread-day`, mood -3). With nothing near, the outburst is a line only.
- **The hedge-witch** is a healer (herbalism 8 to 12), Gifted, 15 in 100 strong, with every spell within her power. She uses the masters' ask and guest path (source `wanderer`), asks in her own line (`witch.asked`), and at her season's end (`witch.taught`) is talked over by the band only if she would stay; otherwise she walks home.
- **Beside her** at work or at the schoolroom's lessons is built as the hours both are awake within reach, wherever that is. A teacher, the hedge-witch too, teaches only a spell they know.
- **A child's sign** is a tale (`gift-sign`, belief `witchcraft`) like a grown-up's; nothing reads that belief yet, and Slice 4 must keep a child's signs from any accusation (V-250 q6).
- **Measured** (4 years on glen/1, anvil/1; 2 on tallow/1; the runner took up every hedge-witch's ask): Glen, no Gifted at first but the spring 25 tiles from the green; Uzgoth, an earth child, born near the spring on day 673, showed 5 signs in 450 days; a hedge-witch came on word of them on day 1120, was taken in, and taught him mend 16 days later; at her season's end she was talked over (he can learn another). Tallow: Vigvald (life, 6) showed 8 signs in 2 years, about one a season; no hedge-witch drew in those 2 years (an earlier run drew one on day 476). Anvil: no Gifted and no spot near, so no signs and no hedge-witch. No outburst in these runs; an earlier Tallow run had one (fear, at a beast, nothing near to harm).
- **A child of any age** is taught beside her (Uzgoth was about one year old); the spec sets no lower age.
- **Part 2** adds books of a school (the scribe writes a taught Gifted's spells; a year of reading gives the next spell) and the taught line on the person sheet.

## Build, part 2 (V-337)

Engine `gift/books.ts` (asked by teach `books.ts`) and worker `giftview.ts`; dial `learn.bookDays`.

- **Writing:** with no child at lessons, the schoolroom's scribe writes a taught, grown Gifted of the valley (not a stranger, not the scribe) before any trade master, when no book of that school (kept or being written) holds as many spells; the most spells first. The sittings are a trade book's; the book holds every spell its master knows at the last sitting, and its level is how many.
- **Reading:** a grown, taught Gifted of the book's school whose next spell is in it reads it at the schoolroom in free time before any trade book. Each day they read counts once; 168 days (`learn.bookDays`, "a year of reading" taken as half a year's days, since nobody reads every evening; a guess to tune) give that spell, `gift.spell` naming the book and citing its line. Untaught, a book teaches nothing: the first spell needs a teacher (q2).
- **The person sheet:** the Skills tab of a taught Gifted says "Taught earth magic: mend, shape stone." with why? to the last spell's line, which names the teacher, hedge-witch or book. Nothing for the untaught (Slice 4 decides what the valley sees).

