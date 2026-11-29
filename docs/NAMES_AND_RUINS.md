# Names, ruins and the fall (6D Slice 7)

Detail for Slice 7 of `docs/phases/PHASE_6D.md`, from the mock-up form (V-259, https://claude.ai/artifact/3LTsv2jZngvJtJQrjF1L83; Morgan 2026-11-28 "keep going with your recommendations for everything after I do the spec forms", so every recommendation). Built in two parts (q5 A): part A names; part B the fall, free homes and ruins.

## Mock-up answers

- **q1 A, the moot names the town.** The first moot held once the town is a village hears up to three names grown from its story: the tale most of the living hold that has a name in `town.json` `names.tales`, the founder with the most living kin (their name and one of `founder.ends`), and the first wedding (one of `wedding.names`). Each who came speaks for the name that pulls them most (`pull`: a tale seen 2 or heard 1; the founder or the couple themselves 3, their kin 2; the couple's friends 1); most voices win, the elder breaks a tie; someone pulled by none says nothing. The line names the name, what it is after and who spoke for which.
- **q2 A, a stage falls after a season.** A stage falls back only once a need it climbed on has been unmet for a whole season (84 days); the line names every death and leaving in that season, latest first. (Part B.)
- **q3 A, free homes first, then ruin.** A household that needs a home takes a free one that fits before a new one is planned, its line saying whose it was; a home empty a full year with nobody needing it loses its roof and becomes a ruin, which stands, is told of in tales and can be mended for a roof's cost. (Part B.)
- **q4 A, a fall is felt once.** Everyone feels a fall once (a mild sorrow); living beside a ruin weighs a little each day; no new reason to leave. (Part B.)
- **q5 A, two parts.** Names first; then the fall and ruins.

Settled defaults (the form's list, unchanged): the name is kept for good, and a charter granted later confirms it; a valley chartered before it is a village keeps the charter's old-tongue name (V-242). A lane or street is named once a home stands on it, after what stands on it (well, tavern, loom, forge, shrine, mill), else the first household on it; the widest road to the green is the High Street; short worn ways get no name. A town never falls because newcomers wait for homes ("every household has a home" counts only on the way up). A fall has no feast. A ruin gets a tale held first by those who knew the household. The hall goes quiet after 4 weeks with no moot of 3 or more. The market right taken back stops market days (needs Slice 6). Ruins and street names are drawn in Slice 8; until then it is all in the ledger.

## Part A: the names

- **The town's name (`town/name.ts`, system `townname`).** Hourly, from `names.stage` (Village), once the town system's state `since` (the tick the stage was reached) is passed by a held moot (colony `moot` rows, read as data), unless the town has a name or the lord a charter: the offers (`offersOf`), the vote, and `town.named` citing the moot and each offer's line (the story's event, the founder's arrival, the wedding). Table `town` (one row: name, line, at, from). `townName` and `townNamed` (own name, else the charter's) feed the stage lines, the top bar, recaps and the Region sheet ("by its own folk").
- **The charter confirms it.** Lord `grantCharter` reads the `town` row as data: with a name, the charter keeps it and its line ends with `charter.own`.
- **Street names (`town/streets.ts`).** Daily, a road row (not `next`) of `streets.least` (6) tiles or more, or any lane or High Street, with a built home within `streets.near` (2) tiles, takes a name: `streets.high` for the High Street; else the first `streets.by` furniture kind within `near` of it; else `streets.household` after the first household on it; never a name already given. `town.streetNamed` cites the road's laid (or planned) line and the home's. Table `street` (road, name, line); `streetName(world, road)` for Slice 8's map.
- **Tests:** `town/names.test.ts`.
