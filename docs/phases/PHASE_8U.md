# Phase 8U: Firelit cloth, the UI rework

Morgan asked for "mockups on completely reworking the UI and new graphic designs" (2026-12-22) and picked Firelit cloth over three rounds: dark cloth menus, a band of people below the map, and map people who can be told apart. Pictures: https://claude.ai/artifact/PQYyxebjRDhCWDMp4PSG13. Answers, where every screen of today goes, colours and art: `docs/FIRELIT_CLOTH.md`. Mock-up source: project files `vulcan/ui-rework-mockup/`.

**Approved by Morgan 2026-12-22, "Approved, start building"** (V-397; round `spec-approval-ui-rework-1`, page https://claude.ai/artifact/FsU34g4xRZrpTGDuJqm7mS): every recommendation (q1 to q5), no veto, no notes.

## Status

- [x] Look picked, rounds `questions-ui-rework-1` to `-3`, 2026-12-22
- [x] Spec round answered 2026-12-22 (V-397)
- [x] Slice 1, the cloth on every screen (UI), 2026-12-22 (V-400). No 8P playtest first (Morgan, 2026-12-22)
- [x] Slice 2, what isn't drawn yet: round `questions-8u-s2-1`, answered 2026-12-22, every recommendation (V-398)
- [x] Slice 3, the main screen (UI): part 1, the band, news, pins and "!" (V-404); part 2, the top line, menu, map buttons and valley's page (V-405), 2026-12-23
- [x] Slice 4, People, Stores, Moot and Laws (UI): part 1, Stores and By work (V-407); part 2, By home, Moot, Laws (V-408), 2026-12-23
- [x] Slice 5, one person and the book (UI): one person (V-409); the book (V-410), 2026-12-23
- [x] Slice 6, tapped things, cards and wide screens (UI): part 1, tapped things and cards (V-411); part 2, wide and start screens (V-412), 2026-12-23
- [x] Slice 7, light, night, snow and fire on the map (UI), 2026-12-23 (V-414)
- [x] Slice 8, map people: round `questions-8u-s8-1` (V-413), recommendations taken; part 1, standing and walking (V-415); part 2, work and hurts (V-416), 2026-12-23
- [x] Review (V-419)
- [ ] Fixes: `PHASE_8U_REVIEW.md` §4, §7

## What stays

The game under it. No rule, number, law, save or engine line changes; the same seed writes the same ledger. Levers stay V-041's: nothing here orders one person or marks a tile. Every tap target is 44 px, every lever works while paused, text is 11 px or more, and the page still computes no rule (GAME-02).

## What it replaces

- V-037: oak, iron and paper, the three faces (Slice 1 rewrote `docs/UI_STYLE.md`), and "sheets at most 40%" (q1, from Slice 3).
- "Ember means on and nothing else": new colour roles in FIRELIT_CLOTH "Colours".
- The look, not the words, of the decision card (V-390, V-394), the bell's place (V-378 q2), the river plate's place (V-306) and the town words' place (V-329).
- V-166 for faces, and in Slice 8 for people on the map. Its light, buildings and ground stay.

## Order against the play pass and Phase 8 (q5)

Slice 1 does not wait for the 8P playtest (Morgan, 2026-12-22). If Morgan later finds the cards wanting, they are reworked before Slice 6 dresses them. Slices 1 to 6 run in order; 8P Slice 4 (engine only) may build beside them. 8P Slices 5 and 6 and Phase 8's open screens (Slices 5, 9, 10, 11) come after Slice 6 and are drawn in the new look. Pinning (Slice 3) is the start of 8P Slice 6's following, which grows it rather than adding a second mark. Phase 8 Slice 10's alarm on the top bar loses that bar, so its mock-up asks where it goes.

## Design (VR-62)

- **Needs you.** Owns nothing: the worker works it out from V-391's alerted needs, a Miserable mood and the red + of today's strip, and sends one flag and its word per person. Fact home: the worker's people view. Fails: more than four, so the last place counts the rest. Test: exactly those people are flagged.
- **The band.** Reads: that flag, today's notable lines, pins. The page only lays out the order the worker sends. Fails: a quiet day fills from the latest news, then whoever has lived here longest, so it is never empty. Test: order and count at 5, 18 and 60 people.
- **Pins.** Owns: a page setting kept per valley on the device; never a command, never in the save. Fails: a pinned person who dies or leaves loses the pin.
- **Faces and figures.** Owns: one parts table (people, age, hair, dress, hat, tool) that draws the face, the band figure and, in Slice 8, the map person. Reads: race, age, sex, trade and the look a person already has. Gives: a picture, drawn once and kept. Test: every people and age draws; the same person always looks the same.
- **Homes list.** Reads: who sleeps where. Fails: someone with no home goes under "No home yet".

## Slices

Sizes are estimates. A slice over 1,200 lines splits (VR-58). Each merges with the game whole.

### Slice 1: the cloth on every screen

New tokens, two faces (Almendra, Gentium Book Plus), cloth, seams, buttons and tabs baked to images by a script, on every screen in today's layout and sizes. UI_STYLE rewritten. Try: the whole game in the new look. Done when: no old token or art piece is left in `src/ui`; text contrast is 4.5 to 1 on every cloth; the new images total at most 150 KB; the map's frame time on a production build is within 10% of main's at 18 people; every browser spec passes with only looks changed.

- Reading list: `docs/FIRELIT_CLOTH.md`; `docs/UI_STYLE.md`; `src/ui/MODULE.md`; `src/ui/tokens.css`; `src/ui/cloth.css`

### Slice 2: what isn't drawn yet

A design round, run while Slice 1 builds; Slices 3 and 6 wait for its answers. Draws: faces and figures for all seven peoples, children, the dead and the taken; a tapped tile, person, animal and building (q2); the decision card, the speed list and Jump ahead (q4); the valley's own page; several alerts at once; one wide screen (q3); each checked in colour-blind views. Done when: Morgan has answered, and FIRELIT_CLOTH's "Not drawn" list is empty.

- Reading list: `docs/FIRELIT_CLOTH.md`; `docs/DECISION_CARDS.md`; `docs/WATER_ON_SCREEN.md`; `docs/DARK_SCREENS.md`; `src/ui/MODULE.md`

### Slice 3: the main screen

The top line, the band, the line under it, the five-word menu and the three map buttons; ⋯, the portrait strip and the plate go. Also the valley's page, "!" on the map, and the pin on today's person sheet. Menu words open today's sheets as full pages (FIRELIT_CLOTH "Between Slices 3 and 4"). Done when: every control of today's top bar, ⋯, strip and time plates is reached in the taps the table lists, and every lever still works; the bell is one tap; the band is right at 5, 18 and 60 people; at 390 × 664 (a phone browser with its bars showing) at least 40% of the height is clear map; the menu pads for the safe area (checked with a made-up inset).

- Reading list: `docs/FIRELIT_CLOTH.md`; `docs/UI_STYLE.md`; `docs/QUIET_VALLEY.md`; `src/ui/hud.ts`; `src/ui/play.ts`

### Slice 4: People, Stores, Moot and Laws

People by home and by work, Stores with Goods and Building, asks and petitions on the Moot, all sixteen laws on one page. Done when: every lever of today's Work, Build, Stock, Asks and Laws sheets is on the new pages and sends the same command (a test compares the lists); 60 people list as homes of one line, those who need you first; "What came of it" (V-395) shows in an opened law.

- Reading list: `docs/FIRELIT_CLOTH.md`; `docs/UI_STYLE.md`; `src/ui/work.ts`; `src/ui/laws.ts`

### Slice 5: one person and the book

Ties, Needs, Memory, Health, Skills and Work, with the pin; Yesterday (with "What people talk of"), Ledger, Region, Stops and Saves. A person's ledger lines close their Memory page; Trips stays a tab of the Ledger. Done when: every row of today's person page has a place, dark-path and gift marks among them, and "why?" works on each.

- Reading list: `docs/FIRELIT_CLOTH.md`; `docs/UI_STYLE.md`; `docs/DARK_SCREENS.md`; `docs/MAGIC_SCREENS.md`; `src/ui/personsheet.ts`

### Slice 6: tapped things, cards and wide screens

As Slice 2's answers say. Done when: each kind of tap opens its sheet; a card's choices fit 390 px and work while paused; at 1280 px the map and a page show side by side.

- Reading list: `docs/FIRELIT_CLOTH.md`; `docs/UI_STYLE.md`; `src/ui/panel.ts`; `src/ui/cloth-main.css`; `src/ui/title.ts`

### Slice 7: light on the map

Day shade, light that stays in its room, bright snow, flames that start small and grow. Done when: each is set beside its picture (project files `page3/gn.jpg`, `gw.jpg`, `gf.jpg`) on Tallow 1 and a fresh reviewer finds no missing part; light fades over the dusk hours of today's day shade; frame time as in Slice 1.

- Reading list: `docs/FIRELIT_CLOTH.md`; `docs/ART_DIRECTION.md`; `src/render/MODULE.md`; `src/render/firelight.ts`

### Slice 8: map people

Designed: `docs/MAP_PEOPLE.md`. Two builds: standing and walking; work and the rest. Done when: in a crowd of 18, no two people on screen share dress, hair and hat; every job motion still shows.

- Reading list: `docs/MAP_PEOPLE.md`; `src/render/MODULE.md`; `src/render/people.ts`; `src/render/at-work.ts`

### Review

The `phase-review` skill, plus the blind `playtest` skill if it has merged by then.

- Reading list: `docs/FIRELIT_CLOTH.md`; `docs/UI_STYLE.md`
