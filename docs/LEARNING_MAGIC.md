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
