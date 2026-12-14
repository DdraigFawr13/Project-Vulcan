# 6U balance (Slice 9)

The last 6U slice: `npm run same` on four picker valleys against the Slice 1 baseline, held to the spec form's q9 numbers (V-267), with the balance notes earlier slices left. Decision V-314; form round `questions-6u-s9-1` on the inbox, answered by Morgan 2026-12-14 at both recommendations, no veto. Data: `/mnt/project-files/vulcan/6u-s9/` (`main-a9047ee`, `pass1-0ef4756`, `final-835d660`, `ice-9abb94b`).

## Before (main `a9047ee`)

Anvil 1 and Tallow 1 five years, Crow 1 and Smoke 2 four (a big valley's fifth year ran over an hour). Met: 8 lean kinds across the four valleys, nothing to do at most 10% of work hours, 1.3 to 1.5 turning points a year. Missed: first-time order 0.82 at the most alike pair (target 0.6 or less) and ambitions failed 57% of those ended (target 23 to 43%), 80 of the 101 failures being holders who died first.

## What was wrong, and the fix

- **Crow at logs 0** (Slice 7's note; not the lord's forest, which lies 125 tiles off): every tree within felling's 40 tiles of the store was cut by day 350, the one wood a scout found (21 trees) by day 480, and the land within `scout.far` (90) was all seen, so no wood trip had an unseen edge to make for. Crow sat beside 1,343 known trees and its Great Forge fell to ruin. Fix: `land/stand.ts`: with no unseen tile on any way, the trip makes for the nearest known spot past the work areas with `known.least` sources within `known.place` (once a day). Crow's forge now stands (finished day 571 in the first pass, 622 in the final run).
- **The lord's year never fired:** a faction on the Lord law (V-159's) already stood in every valley, and it was a bar. Now one asking the same step is joined, held together `lordHold` days (`colony` `troubleFaction`).
- **Big works too quick:** 46 to 132 days at Slice 7; still 52 to 111 at twice the labour. Parts now cost 4, 6, 7 (was 3, 4, 5) and take 720, 900, 1,080 minutes (was 240, 300, 360): 1,360 stone and logs a work.
- **The master's title:** wanted 22 times on main, won once (the master calling needs skill 12 and a trained apprentice). Now wanted only from skill 9 (`self.json`).
- **Camp lines:** one Crow scout told `land.camped` 53 times in a day, getting up for warmth and lying down again; now one a half day.
- **The tool (round q1, q2):** an ambition cut short by death is "died wanting", apart from failures in life; first-time order is held to story kinds (`events.json` importance 3 or more), with every kind's match beside it; the big work's lines by day.

## After (merged head `835d660` with 6F S6 parts 1 and 2)

Anvil and Tallow 4 years, Crow and Smoke 3 (`tmp/same/table.md` in the data folder).

| Check | Main | After | With ice fix | Target | Met |
| --- | --- | --- | --- | --- | --- |
| Story order match, most alike pair | 0.79 | 0.73 (Smoke, Tallow) | 0.81 (Smoke, Tallow) | 0.6 or less | no |
| Every kind's order, most alike | 0.82 | 0.85 | 0.86 | (was the measure) | - |
| Lean kinds across the four | 8 | 8 | 8 | 3 or more | yes |
| Ambitions failed in life | 22% | 13% | 15% | 23 to 43% | no (too few) |
| Ambitions failed, deaths counted | 57% | 42% | 17% | (was the measure) | - |
| Nothing to do, worst valley | 10% | 7% | 10% | under 15% | yes |
| Turning points a year, fewest | 1.3 | 1.3 | 1 | 1 or more | yes |

Big works: Smoke a barrow in 123 days and a stone bridge in 48; Tallow a well-house in 379; Crow a forge in 112; Anvil (4 people) a salting house, ruined after 167 days. Lord factions now form in all four valleys (Anvil none on main). The master calling came in three valleys.

**With the river ice fix.** Main and After both had the rotten river ice bug (`people/ice.ts`, V-297: 42 of 47 deaths across six valleys), so their deaths, "died wanting" and alive counts are not to be trusted. The last column is merged head `9abb94b` with the fix (#317, V-313): Anvil 4 years, Crow 3, Tallow 3, Smoke 2 (the run was cut at 30 minutes; each valley's finished years are kept). One holder died wanting in 110 ambitions (was 30 of 126); Tallow keeps 28 alive and Crow 26 (were 12 and 21). Failed in life stays too low (15%, Tallow highest at 19%) and story order goes the wrong way (0.81, Smoke and Tallow): with fewer deaths, the bigger valleys tell more of the same story. Big works: Smoke a standing stone in 129 days, Tallow a well-house in 311, Crow a forge in 110; Anvil's weir still building after 484 days.

## Left for the Phase 6 review

- Valleys still keep a similar story order (0.81 with the ice fix): Smoke and Tallow most alike.
- Ambitions now fail in life too seldom (15% with the ice fix); the child ambition fails mostly by death, the title is wanted less.
- The wanderer comes in every valley (its bar: 50 hours in the hills a year, twice anyone else).
- A big valley's fifth year takes over an hour to simulate in the container (hauling, noted 2026-12-03).
