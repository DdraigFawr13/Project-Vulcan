# Magic on screen, part 2 (Phase 7 Slice 9)

Detail for Slice 9 of `docs/phases/PHASE_7.md`; part 1 is `docs/MAGIC_SCREENS.md` (V-338, V-346). It shows what Slices 6 to 8 built (`docs/STILL_AND_WARDS.md`, `docs/STONES_AND_SKY.md`, `docs/THE_DEAD_AND_FEY.md`), most of which reaches only the ledger today. This file holds the mock-up's measurements and the answers (V-364).

## Mock-up (2026-12-15)

Round `questions-p7-s9-1` on the form inbox https://claude.ai/artifact/3uwwnUzqDvnZWWLa2XxfAv; mock-up page https://claude.ai/artifact/Kt3qnpWn2rPA74bWBtU1Au. Recommendations taken as answers (Morgan 2026-12-14 21:29 UTC, "Continue with your recommendations"); the round stays open for vetoes. A fresh reviewer read the page: taken (Vigvald acting while taken and needing teaching she lacked, so the estimates assume a hedge-witch taught her after she came home; the ward's as-built effects and asker; the torc's two costs and its waking; the false Gifted's real claims and its "shown" end; the hungry stone's quarter-more row; the fey watch worded as kin living, as built; no gilt on a non-magic row; the taken face labelled, not grey alone; one shape per school mark); not taken: a sign for every earlier dark path (they keep the dark-path frame, a default) and rows without a line getting why? (only rows from a line do). Source: `/mnt/project-files/vulcan/p7-s9-mockup/` (`pics/map.py` draws the map parts on a live screenshot from the art sheets; `scenes.py` and `scene.cjs` put the new rows into the live game at 390 px; `data/run.mjs` and `an.py` the runs; `qs.py`, `gen.py`, `round.py` the page and round).

- **On screen today (read from the code):** the still has its art (`furn.still`); the circle's parts are the great works' stone floor and its `work.circle` centrepiece has no frame, so only its name shows; a ward is a row on every tile of its house (the why? dropped, the old "no spell crosses" wording); an enchanted tool's item page has Enchanted, From, Gift and Cost rows without why?; nothing in the worker or UI reads `relic`, `raised`, `skycall`, `blessing`, `feynight`, `taken` or `curse`; a false Gifted has no gift, so nobody's fear of them shows.
- **Measured** (main de080ac, version 7.368, levers left alone; Anvil 6 years, Smoke and Tallow 3.2, since a big valley runs about 8 minutes a year, so the ten years were not reached): 40, 47 and 45 people lived there. Gifted: none in Anvil or Smoke; in Tallow Vigvald and Ket (life, untaught) lived there, and two taught hedge-witches passed through and left without casting. Stone circles, brews, enchantings, wards, raisings, offerings, rain calls and curses: none anywhere. Old artifacts: a torc in Tallow (Ket, coveted by Thornar and Ketvald) and a bow in Anvil (Hrakmar, year 6, coveted by Uzgoth). The Fair Folk only in Tallow (deep lake 17 tiles from the green): 15 lost nights, 8 gifts and bargains, Vigvald taken in year 2 and home in year 3, her gift stronger. One false Gifted in Anvil.
- **Found:** magic's stations stayed empty because no taught Gifted stayed (as Slices 7 and 8 found; two taught hedge-witches left Tallow without casting, for the balance slice). A player meets old artifacts (2 of 3 valleys), the Fair Folk where an old place is near home, and the false Gifted, so the person page and the face strip carry most of this slice in play; the circle, wards and raisings must still be drawn for a valley that keeps a teacher.
- **Estimated (not measured):** the circle, the ward, the raised ewe, the enchanted axe and the false Gifted in the pictures (no Gifted was taught in any run), drawn as if a hedge-witch had stayed and taught Vigvald.

## Answers (V-364; recommendations)

- **q1 The stone circle on the map** grows with the work: low ring stones, then standing stones, then lintels across them, on its 5 by 5 ground.
- **q2 Magic dark paths leave signs on the map** for the player alone, in the dark paths' rings (dashed while the valley does not know, solid once it does): a pale light at the grave on a night the necromancer acts, small lights at the old place on a fey night, an offering at the hungry stone, a raised dead beast lying pale by its home for its season. Drawn from lines the engine already writes; nobody in the valley sees them unless a line says so.
- **q3 A kept artifact** shows on its keeper's Needs tab, a "Kept" section under Tools: what it is, where found, its gift, its cost and how often it struck, who covets it, each from a line with why?; stored, on the store's item page the same way. No face mark.
- **q4 Someone taken by the Fair Folk** keeps a greyed face marked "taken" in the strip until home or mourned; their sheet gives the day taken, the day the year and a day runs out, and the grown kin living to keep watch.
- **q5 A warded house:** the carver's gilt school mark over the door on the map; the door's tile page (and the house's) names what it wards against, what that does as built (sickness half as often, no healing or warming spell from outside the household, the Fair Folk's gifts and bargains stop), the carver, date, asker and pay, with why?.

## Defaults (the round's veto list; blank means each stands)

- Every new row that comes from a ledger line has a why? that walks to its cause (the ward row and the enchanted tool's rows get theirs back).
- Where a line should name a magic cause and does not (a harvest or lambing raised by the hungry stone's blessing, a rain called by the weather-caller), the build adds the cause.
- Lines where a Gifted works magic at a station or rite (a brew, an enchanting, a ward, a lesson at the circle, a call, a raising) carry the worker's school mark; lines about magic seen carry none.
- The still's tile page names it, who can work it, draughts in store, the last brew; the circle's says what it does within 6 tiles, who it was raised for, lessons and calls held there, and the hungry stone's offerings (Secret until known).
- The hungry stone's blessed row shows the blessing on its tile page (what, until when, who offered).
- Paths already in the dark-path frame (bargain-witch, witch-hunter, burnt-out) keep it; nothing new is drawn for them.
- A called rain shows on the weather line as called, naming the caller, with why?.
- An enchanted tool keeps its own picture; a stored artifact's item page has the same rows as on its keeper.
- A raised dead worker (one night's labour) is not drawn; only its goods and line.
- The false Gifted's dark-path block shows how many fear them and think well of them, as a real Gifted's Known row does.
- A gilt glint shows over a Gifted on the map for a moment when they cast (held over from Slice 5).
- New map art is drawn by script as stand-ins first; any PixelLab pass waits for Morgan's approved credit cap.

## Done when

Each new thing shows at 390 px and its "why?" walks to its cause (the spec); taps at 44 px or more, text at 11 px or more (V-077); nothing on screen recomputes a rule (GAME-02); map signs and Secret rows show to the player only; nothing touches a child.

## Part 1 as built (V-366)

- **Kept (q3):** worker `keptview.ts` (`keptOf`, `keptView` -> `WalkerView.kept`; `StoreView.kept` for the home store), UI `keptrows.ts` under Tools and on the store's page. Rows: the thing (found where, date, why? to `relic.found`), Its gift (items.json effects; attribute-only gifts say nothing reads them yet), Its cost (downsides, struck N times, why? to `costLine`), Kept long (woke a gift, why?, or may after the awakening's days), Coveted by (held `covets` memories about the keeper naming this thing).
- **Taken (q4):** worker `takenview.ts`: `PersonView.taken` while a `taken` row is open; the people feed resends when one closes. The strip greys the face with "taken" over its foot; the map and Work sheet leave them out (`sheets.ts` `here`); the sheet shows Status (why? to `rite.feyTaken`) and Kin to keep watch, no tabs.
- **Defaults:** ward rows (`wardview.ts`) read "Against X, carved ... ; asked by ...; paid ..." with why?, then It does (the `ward.sick` odds, `ward.ground` tiles, no bought curse; every ward: no healing or warming spell from outside, the Fair Folk's gifts and bargains stop); tile and item key-value lists take a third entry for why? (`dom.ts` `kvList`); the false Gifted's Folk say row reuses giftview `viewWords`, `namedWords`.
- **Test mode:** marks `testmagic.ts`, command `showMagic` (button Show the magic). Browser check `tests/browser/magic2.spec.ts`; unit `worker/kept.test.ts`, `wardview.test.ts`.
- **Left for parts 2 and 3:** tile pages of the still, circle, hungry stone and a raised beast; the called rain on the weather line; magic causes on harvest and lambing lines; map art (circle stages, ward mark, path signs, cast glint).

## Part 2 as built (V-367)

- **Tile pages:** worker `magictile.ts` (`tileMagic` -> `TileView.magic`, sections of rows with why?; UI `keptrows.ts` `magicRows`). A circle or standing stone, on any of its tiles: What (stages laid), Raised (why? to `bigwork.chosen` or its end), and for a circle Near it (works.json `circle`), Lessons (`circle.trip` days) and Calls. The hungry stone's last three offerings and keeper: Secret till the path is known. A blessed field row (Secret, why? to `rite.offered`). A raised beast on its home's tiles (Secret till heard). The still: who may work it, draughts in the store, last brew.
- **Called rain:** the clock's weather words end ", called by X" (worker `weatherOf`); the River sheet they open shows "Called today" with the call's line and why?.
- **Causes:** `field.harvested` cites the blessings of its sowing; `flock.lambed` cites the year's owed lambs (entity `rowBlessings`, `lambBlessings`). A lambing line that year cites them even when the owed lamb came another day.
- **Test mode:** Show the magic also lays a finished circle's row at the tapped tile (no stones) and a call of rain today. Browser check `magic3.spec.ts`; unit `magictile.test.ts`.

## Part 3 as built (V-368)

- **Map signs (q2):** worker `magicmarks.ts` adds to the dark marks (dashed ring till known): a pale light at the mourned one's grave after a necromancer's night there (`rite.sat`, `spoke`, `raised` in the last day), small lights at the old place after a night with the Fair Folk, a bowl at the hungry stone while a keeper walks the path, a pale beast by the door it guards. Words in callings.json `dark.marks`; shapes render `magicsigns.ts`.
- **Wards (q5):** `BuildView.wards`: the carver's school mark in gilt over each carved ward's door (the diamond for a carver with no gift); one home for the school shapes, content `giftshapes.ts`.
- **Cast glint:** `WalkerView.cast` for the hour after a `gift.cast`; a gilt four-point glint walks with them.
- **Circle (q1):** `WorkMark.circle` (stages standing: the one being laid shows, all three finished, the ring alone in a ruin); render `circlestones.ts` draws ten low stones, then standing stones, then lintels over the site. Its label names the circle's own stages. Its tiles keep the stone floor.
- **Checks:** unit `magicmarks.test.ts`; browser `magic4.spec.ts` (alone lane, one month's jump); the circle seen in `magic3.spec.ts`'s shot.

