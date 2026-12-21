# Everyday spells (Phase 8 Slice 1)

Detail for Slice 1 of `docs/phases/PHASE_8.md`; the design is `docs/THREATS.md` sections 2 and 3 and V-374 q4 (keep it fresh, drying wind, green hand, settle a quarrel). This file holds the mock-up's measurements and answers (V-375). How casting works today: `src/engine/gift/MODULE.md` "Spells at work"; `docs/SPELLS_AT_WORK.md` left the reading list for the 86 KB cap, so open only its Build sections if needed.

## Mock-up (2026-12-21)

Round `questions-p8-s1-1` on the form inbox https://claude.ai/artifact/3uwwnUzqDvnZWWLa2XxfAv; mock-up page https://claude.ai/artifact/78pyaD66Jyf5gQEHsCfJ7P. Recommendations taken as answers (Morgan 2026-12-21 15:19 UTC, "Go with everything as recommended"); the round stays open for vetoes. A fresh reviewer read the page: 12 findings, 10 taken (all options shown, q1 named as a new rule for every valley, q2 named as a widening, cold nights left out of mind's count, casts called a ceiling, sources for the Tallow lines); the strip's one-day gap from the table (169 against 170) and a longer glossary left as is.

- **Measured (main `e6e6923`, levers left alone, three years each on `anvil/1`, `smoke/2`, `tallow/1`, 9 to 21 minutes a valley; scratch runner and data in the project files `vulcan/p8-s1-mockup/`):** most people 5/5/5, 5/14/17, 9/15/25. Food spoiled at a store in 38 to 48 of 48 weeks a year (215 to 631 lost a year). Rain fell on 123 to 166 days a year; cut hay lay for 6 to 28 days and was rained on for 0 to 9. In year 1, wool, fleece, linen or logs lay in the open or on the home store's pile on 137 of Anvil's 143 rain days and on all of Smoke's 123 and Tallow's 154; firewood lay almost all in walled stores. A sown field grew on 85 to 170 days (Thawmonth to Harvestmonth). Days with a quarrel (a fresh bad memory about someone living): Anvil 1 to 5, Smoke 7 to 13, Tallow 12 to 40; days with any fresh hurt, cold nights left out: 36 to 152. Lambs: 7 in all, none lost.
- **Found:** in Tallow, Sigmund taught Ket and Vigvald soothe on days 812 and 816 (year 3); in the 196 days left the three life Gifted cast once (Ket eased Ingild's cut arm). Keep it fresh and green hand have work in every valley as V-374 words them; drying wind (hay only) and settle a quarrel (quarrels only) miss the floor of 26 a year in most or calm valleys. Only Tallow taught anyone.
- **Estimated (not measured; nobody casts yet):** at most once a day, the ceiling of casts a year from need-days anywhere in the valley: water 266 to 336, life 85 to 170, air 123 to 166 (with q1), mind 36 to 152 (with q2). Where a Gifted is and what they do cuts these.

## Answers (V-375; recommendations)

- **q1 What rain wets:** a new rule for every valley: wool, fleece, linen, logs and firewood lying in the open or on the home store's pile get wet on a rain day; wet cloth is slowly lost and wet wood burns shorter until two dry days dry it (amounts tuned in the build). Drying wind dries one wet pile, or the cut hay, at once. Cut hay spoils as now.
- **q2 Mind with no quarrel:** settle a quarrel takes a quarrel first; with none near, it eases a fresh hurt someone near them carries (a hungry day, a fright, a grief, a slight from the lord) the same way. Widens V-374's spell. Cold nights stay with warm a room.
- **q3 Who fears it:** anyone who sees a mind Gifted settle or ease, whatever their people's view of magic, takes a memory of meddling with minds; the two whose quarrel softened feel it only if they saw it. The water, air and life spells are seen like any spell (V-334).
- **q4 How often:** when its need is there, at most once a day, 500 rest (V-332). Whether daily is fun is Morgan's at the playtest.

## Defaults (the round's veto list; blank means each stands)

- Each is a new beginner's spell (power 1) learnt right after the school's first spell; read the rain, read the sky, soothe and calm stay.
- Keep it fresh: the store, larder or kitchen they are at; its food spoils at half rate until the next dawn.
- Green hand: a sown field row or herb bed they pass grows a day ahead; a ewe they are near at lambing lambs safe; nothing in winter.
- Drying wind: dries one wet pile, or the cut hay, at once.
- Settle a quarrel: the softened memory fades in half its days left and weighs one less; a lifelong one is never wiped.
- Every spell's line names its need: the week's spoiled food, the rain, the field's sowing, the memory's cause.
- No overcasting an everyday spell. Under Watch they are cast only at home, as every spell. A seer remembers one once a season.
- The build counts each Gifted's own casts with a taught Gifted of each school set up by hand, and again with levers left alone, and says which (LESSONS 2026-12-18).

## Build (2026-12-21, V-376)

- **Code:** gift `everyday.ts` (the four targets, cast by `cast.ts` wherever a taught Gifted is awake), keep `wet.ts` (rain) and `fresh.ts` (kept fresh), crafts `tend.ts` (wet wood), needs `softenMemory`, flock `dampSwaths`, `dryHay`, `weakYoung`, `saveYoung`, build `growAhead`. Dials: work.json `keep.wet` (2 dry days, cloth 2% a day while wet, wet wood 50% of its minutes); gift.json `cast.daily` (`near` 10 tiles, `fresh` 50%, `meddle` memory `saw-mind-turned`, `not` cold-night). Test: `src/engine/gift/everyday.test.ts`.
- **As built:** keep it fresh marks the nearest store with spoiling food within 10 tiles fresh till the dawn after the coming midnight, so a cast in the small hours still covers that night. Drying wind is cast rain or shine on the cut hay not yet dry, else the nearest pile still wet tomorrow (wet two days, or rain today; a pile dried on a wet day gets wet again at midnight, but burns full that day). Wet stays with a load when it is split or hauled. Green hand saves a weak young within 10 tiles, else pulls a sown field within 10 tiles a day nearer ripe, never in winter; herb beds have no growing clock, so they are left out. Settle a quarrel eases the strongest grudge against a living person held by someone who sees the caster, else their strongest fresh hurt with a day or more left; it never eases the fear of a meddling it caused. The meddling memory (mood -3, 84 days, weight 3) goes once a season to each who saw it, like any spell seen, and leans the Strange ways law as witchcraft does (Welcome -4, Watch +4, Drive out +6).
- **Measured (this branch, one year each, a grown founder of each school taught by hand at day 0, Strange ways set to Welcome; scratch runner and data in the project files `vulcan/p8-s1-build/`):** casts a year (all spells, each everyday spell at most once a day):

| Valley | Water | Air | Life | Mind | Uncited casts |
| --- | --- | --- | --- | --- | --- |
| anvil/1 | 337 | 110 | 43 | 196 | 0 |
| smoke/2 | 337 | 105 | 111 | 306 | 0 |
| tallow/1 | 339 | 133 | 89 | 339 | 0 |

- **Under Watch** (measured before the review fixes; Smoke's and Tallow's own law, levers left alone otherwise) a Gifted casts only at home, so the same set-up gave water 13 and 279, air 93 and 4, life 0 and 14, mind 7 and 12. That is the law working (V-334), not a miss.
- **Levers left alone, nobody set up:** no Gifted was taught in year one on any of the three, so no everyday spell was cast; rain wetted piles 28 to 34 days and cloth rotted in 5 to 7 weeks.
- **Open for the playtest and balance:** water and mind cast almost daily once taught; green hand can pull one field forward a day every day; keep it fresh halves the main store's loss most nights.

