# The storyteller (Phase 8 Slice 4)

Detail for Slice 4 of `docs/phases/PHASE_8.md`; the design is `docs/THREATS.md` section 2 "The storyteller" and V-374 q1. This file holds the mock-up's measurements, the proposed odds and the answers (V-380).

## Mock-up (2026-12-21)

Round `questions-p8-s4-1` on the form inbox https://claude.ai/artifact/3uwwnUzqDvnZWWLa2XxfAv; mock-up page https://claude.ai/artifact/QXAbJUp9GS6MteTpGQEFFp (the proposed odds over three years in six valleys, each valley's neighbours and who may raid, sample lines, a six-valley table). Recommendations taken as answers (Morgan 2026-12-21 15:19 UTC, "Go with everything as recommended"); the round stays open for vetoes. A fresh reviewer read the page: 12 findings, 11 taken (the estimate now applies the recommended quiet spells, the storyteller no longer sizes threats, the temper line moved to the region's settling line, an added "why?" dropped from a game line, the temper thresholds and the 30-year record stated, the wealth list matched to the count, odds marked a ceiling, "usually" for the 251-day gap, q5 states what stays of V-298). Not taken: outlaw raids are counted per `outlaw.raided` line, one line per raid.

- **Measured (main `3535bed`, levers left alone, three years each on `anvil/1`, `smoke/2`, `tallow/1`, `crow/1`, `glen/1`, `ledger/1`, 10, 22, 29, 13, 13 and 11 minutes; scratch runner and data in the project files `vulcan/p8-s4-mockup/`):** living at the end of year 3: 5, 13, 29, 9, 10, 9. Deaths 6 in the 18 valley-years (Anvil 2 wolf bites on day 324, Smoke the flux on day 106 and a wolf bite on day 605, a killing each in Tallow day 956 and Ledger day 428). Turning points 4 or 5 a valley, usually 251 days apart at 07:00 (Smoke days 92, 343, 594, 845; Crow 181, 432, 683, 934): today's three-season `gap` makes them clockwork. Nearest three neighbours' last 30 years (`strangers.years`): no war near any valley; feuds near Smoke (Azgahold) and Tallow (Fjorvik, Granstead); famines near Anvil, Tallow, Crow and Ledger; Glen's only sickness. No dragon in any of the six regions' site lines.
- **Proposed odds (an estimate, worked over the runs by hand; no storyteller code exists):** threats a year = 0.7 + 0.03 a person + 0.0001 a point of wealth, times the temper (calm 0.75, uneasy 1, stormy 1.25), at most 2.5; none in year 1; after a death none for 28 days, then back over 56; none within 14 days of a threat, a turning point or a flood into homes. Wealth: food ÷ 20; cloth, leather, clothes, salt, candles, soap, wax, pots, fleece, hides, flour and draughts 1 each; metal bars 2; loose tools 3; fine things 10; kept beasts 5; weapons, armour, houses and raw stone, ore and logs not counted. Years 2 and 3 come to 0.69 to 1.70 a year (Glen lowest, Tallow highest); a ceiling, since no cause check was applied.

## Answers (V-380; recommendations)

- **q1 Who may raid:** a neighbour whose last 30 years hold a war, a feud or a famine; the valley's temper by such lines among its nearest neighbours: none calm, one to three uneasy, four or more stormy. Five of the six test valleys can be raided; Glen never is.
- **q2 Pace by growth:** about one a year for a hamlet, about one and a half at 20 people, about two at 30 with a full store, never more than two and a half. How big a threat is belongs to its own slice.
- **q3 The breather:** any death of one of the valley, of any cause: 28 days with no new threat, then the odds climb back over 56.
- **q4 Defences:** walls, watch posts and keeping arms lower raid odds by up to a third (a proposed number); never wealth, never bigger raids; beasts, fire and sickness ignore them.
- **q5 One clock:** a threat, a turning point, a flood into homes or a death each starts a quiet spell of at least 14 days before the next threat or turning point; turning points stay about one a year, at most two, drawn by odds instead of the three-season gap (amends V-298's timing); an elder's death or a killing still turns at once.

## Defaults (the round's veto list; blank means each stands)

- The first year is quiet: no raid, breach, dragon, spreading fire or outbreak before day 336. Wolves, outlaws, weather, floods and turning points keep their own causes.
- Wolves, outlaws, weather and floods keep their own pace; the storyteller does not count or stop them, but a death they cause still brings the breather.
- Wealth as counted above.
- A kind is chosen only if its cause stands now: a hostile neighbour (raid), a mine into a cave (breach), a dragon in the region's history (dragon), thatch or timber in a dry spell (fire), a crowded house or a foul well (outbreak); none standing, nothing comes.
- Temper factors as above. Proposal: the region's own settling line names the temper once.
- Two threats never within 14 days of each other.
- The storyteller writes no line of its own: each threat's first line names its cause; skip-ahead stops on it (the Attacks stop).
- Odds on their own seeded stream: the same seed brings the same threats on the same days.

## Build (V-388)

- **Module `src/engine/story`** (`MODULE.md`), content `storyteller.json`. Hourly before turning, stream `danger`: reads new lines (a death starts the breather; a turning point, a flood into homes or a death starts the quiet spell); at 06:00 lets undrawn threats lapse, then rolls the day's odds × the share of kind weight whose cause stands and, on a hit, writes a `threat` row (kind, neighbour, reason kind, the record's line, citing the settling line). No line of its own; each kind's own slice takes its rows (`threatsDue`) and tells the first line. Until Slice 5, a drawn raid lapses after 7 days, and still starts a quiet spell.
- **Kinds:** the raid's cause (a hostile neighbour, region `hostileOf`) and the fire's (`dry`: three days without rain, thatch standing, no snow, V-435) and the outbreak's (`crowd`: a house over its places, or a foul drink lately, V-438) and the breach's (`cave`: an opened cave with something quiet in it, no Wall up order, V-441) are checked; the restless dead are never drawn, but their rising starts a quiet spell (V-442); a dragon's visits are booked, never drawn, but each starts a quiet spell and waits one out (V-444).
- **Hostile:** the record's `hunger` reason kind (famine, a bad harvest, cold or dry years began, as the mock-up measured), a feud or a war; the settling line names them as "hunger", "a feud", "war". Temper by their count (region `temperOf`), named once on the settling line.
- **Wealth:** as the round, with raw gold and silver ore, obsidian, aura-stone and herbs at 0, wares 1, the helm artifact not counted.
- **Defences:** a built watch post 0.15, guard post 0.1, each rack good held 0.04, at most 0.33, on raids only. Walls count once Slice 5 builds them.
- **Turning points:** the three-season `gap` is gone; at 07:00 with enough since the last (V-331) and a kind ready, on a calm day, at 2.4 a year by odds (V-426; 1.6 before) (`storyteller.turning.perYear`); at most two a year; the elder's death and a killing still at once.
- **Measured (P8.7; build commit with turning at 1 a year; three years each, Smoke 2.2 and Tallow 2.1 years, time-boxed; runner and data in the project files `vulcan/p8-s4-build/`):** mean daily odds in years 2 and 3 (threats a year, after quiet spells and breathers), threats drawn, turning points:

| Valley | Temper (hostile lines) | Odds y2 / y3 | Threats drawn | Turning points (days) | Deaths |
| --- | --- | --- | --- | --- | --- |
| Anvil | uneasy (1) | 0.86 / 0.83 | 2 (Kraghthar, hunger) | 333, 643, 729 | 1 |
| Smoke | uneasy (1) | 1.23 / 0.25 (to day 755) | 1 (Azgahold, feud) | none | 0 |
| Tallow | stormy (4) | 1.33 / 0.18 (to day 699) | 0 | 240, 328, 344 | 1 |
| Crow | uneasy (3) | 0.77 / 0.99 | 0 | 248, 395 | 1 |
| Glen | calm (0) | 0.57 / 0.76 | 0 (no hostile neighbour) | 543, 951 | 2 |
| Ledger | uneasy (3) | 0.99 / 1.11 | 2 (Holmholm, Ketilfjord, hunger) | none | 0 |

  Every drawn threat names a hostile neighbour's record line; none in a first year. Pace at the end: 0.79 (Glen, 8 people) to 2.12 (Tallow, 23 people, wealth 3,074). Turning points came 10 in 16.3 valley-years (0.6 a year, two valleys none), short of "about one a year", so `turning.perYear` went to 1.6; re-run on Crow, Ledger and Smoke (same seeds; the day's roll is the same draw, so the days match where both hit): Crow 248, 395 in 3 years, Ledger 133, 247 by day 951, Smoke 226 by day 615, about 0.65 a year. Turning points are now rare and uneven (a kind must be ready on a calm day); left to the Phase 8 balance slice with the three-run limit spent.
- **Left:** any `health.died` brings the breather, an outlaw dying at the camp too.
