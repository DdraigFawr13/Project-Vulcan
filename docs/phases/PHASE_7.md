# Phase 7: Magic

Rare, consequential, visible (plan pillar: "One Gifted hedge-witch changes a decade; an artifact always costs something"). Built from the plan's Phase 7 file (P7.1 to P7.7), V-073, and the eight magic dark paths Morgan chose (V-252, V-318 q5): the necromancer, the fey-touched, hunting the Gifted, the weather-caller, the bargain-witch, the hungry stone, the false Gifted and the burnt-out. Morgan chose to design magic now, with 6E's last slices finished beside it (V-318 q1). The spec's forks were settled on round `questions-p7-spec-1` (every recommendation, V-320); page https://claude.ai/artifact/P1RipFenGF5k5AFPMb6fga. Detail: `docs/MAGIC.md`.

Hard limits stand (V-250 q6): no harm to children, no sexual violence.

## Status

- [x] Magic dark paths chosen (V-318 q5)
- [x] Spec round `questions-p7-spec-1` answered 2026-12-14, every rec (V-320)
- [x] Slice 1, the gift (engine); mock-up V-325, built V-328, `docs/THE_GIFT.md`
- [x] Slice 2, learning and the hedge-witch (engine); mock-up V-330, `docs/LEARNING_MAGIC.md`; built V-336, V-339
- [x] Slice 3, spells at work and the burnt-out (engine); mock-up V-332, `docs/SPELLS_AT_WORK.md`; built V-341, V-342, V-345, V-347
- [x] Slice 4, magic seen: beliefs, the law, hunting the Gifted, the false Gifted (engine); mock-up V-334, `docs/MAGIC_SEEN.md`; built V-349, V-352
- [ ] Slice 5, magic on screen, part 1 (UI; taste board first, VR-56); mock-up V-338, `docs/MAGIC_SCREENS.md`; part 1 built V-346
- [x] Slice 6, the still, the ward-carver, enchanting, the bargain-witch; mock-up V-343, `docs/STILL_AND_WARDS.md`; built V-348 (still), V-350 (enchanting), V-351 (wards), V-353, V-355 (bargain-witch)
- [ ] Slice 7, the stone circle, artifacts, the hungry stone, the weather-caller, find water; mock-up V-354, `docs/STONES_AND_SKY.md`; part 1 circle and find water built (V-356, #361), part 2 artifacts (V-358, #363)
- [ ] Slice 8, the necromancer and the fey-touched; mock-up V-357, `docs/THE_DEAD_AND_FEY.md`
- [ ] Slice 9, magic on screen, part 2 (UI)
- [ ] Balance and phase review

## The rule all of this keeps (V-041, V-073)

Nobody, player included, picks who is Gifted, casts a spell or chooses a target. A taught Gifted casts as part of the work they already chose; the player shapes magic through the Strange ways law, the Build sheet's stations, priorities and stock levels. Every gift, sign, spell and path stage is a ledger line with its cause. A valley that never sees magic, or that burns its witch, is a story (north star, 2026-11-20).

## Design (VR-62)

Each system's owns, reads, gives, fact home, failure and test: `docs/MAGIC.md`.

- **The gift.** Tier rolled at birth from race weights, raised in Gifted families and near the map's aura spots; faint is a knack (a trade now and then a step better), not spells; awakenings from a book or a kept item.
- **Learning.** Only from a Gifted teacher, a book or a hedge-witch who wanders in and may stay. Untaught, the gift shows in signs (spec q3).
- **Spells at work.** Existing ability entries joined to trades (kindle at the hearth, mend at the wall, soothe at the sickbed, read the rain for the hay); casting costs rest; reaching past one's power is overcasting and risks burning out.
- **Magic seen.** Spells and signs are tales whose beliefs move by culture and faith; the lever is the Strange ways law, which gains the Gift (spec q2).
- **Stations.** Enchanting at the smithy, the still, the ward-carver, the stone circle on an aura spot; every artifact has a cost that fires.
- **Dark paths.** The eight, on 6E's frame, each built with the systems it needs.

Left out on purpose: combat spells (Phase 8), the restless-dead host (Phase 8), changelings, love charms, magic trade (Phase 9).

## Slices and order

Each slice gets a mock-up round, then a fresh build thread (VR-74); over 1,200 lines it splits (VR-58). Builds start after the Phase 6 fix bundle and speed pass (V-318 q2); Slice 8 waits for 6E's dead law.

### Slice 1: the gift

Mock-up: Engine (100 births by race; ten years on six valleys: who was Gifted, where, which school, knacks seen). Done when: tier counts across 100 births match the race weights (P7.1); a Gifted parent and an aura spot raise the odds, each with a line; faint never casts.

- Waits for: the speed pass.
- Reading list: `docs/MAGIC.md`; `src/engine/family/MODULE.md`; `src/engine/map/MODULE.md`; `src/engine/people/MODULE.md`; `docs/DECISIONS.md` V-073 V-318 V-320

### Slice 2: learning and the hedge-witch

Mock-up: Engine (who taught whom, books read, the hedge-witch's visits and stays, untaught signs). Done when: an untaught Gifted child casts nothing (P7.2); every teaching names teacher, book or hedge-witch; a hedge-witch comes only on word of an untaught Gifted's signs or to a town within 30 tiles of an aura spot (V-330).

- Waits for: Slice 1.
- Reading list: `docs/MAGIC.md`; `docs/LEARNING_MAGIC.md`; `src/engine/teach/MODULE.md`; `src/engine/asks/MODULE.md`; `src/engine/tales/MODULE.md`

### Slice 3: spells at work and the burnt-out

Mock-up: Engine (casts by spell and trade, rest spent, overcasts, a hard winter's warmed hall). Done when: a warmed room shows in temperature and the caster's rest (P7.3); a cast never exceeds the spell's or the tier's uses a day unless overcast; overcasting can end in the burnt-out path; no child overcasts (V-332).

- Waits for: Slice 2.
- Reading list: `docs/MAGIC.md`; `docs/SPELLS_AT_WORK.md`; `src/engine/needs/MODULE.md`; `src/engine/fire/MODULE.md`; `src/engine/crafts/MODULE.md`; `src/engine/calling/MODULE.md`; `src/engine/dark/MODULE.md`

### Slice 4: magic seen

Mock-up: Engine (beliefs about casters by culture, the Strange ways law with the Gift, hearings, hunts, a false Gifted exposed). Done when: a Skarn-born colonist's belief about a caster moves after seeing a spell (P7.6); no accusation names a child; the hunt and the false Gifted each end three ways in content; a Gifted seen casting can be agreed a witch at the moot while one never seen seldom is (V-334).

- Waits for: Slice 3.
- Reading list: `docs/MAGIC.md`; `docs/MAGIC_SEEN.md`; `src/engine/law/MODULE.md`; `src/engine/tales/MODULE.md`; `src/engine/dark/MODULE.md`; `src/engine/cell/MODULE.md`; `docs/DECISIONS.md` V-262 V-264

### Slice 5: magic on screen, part 1

Taste board for how magic looks (VR-56), then a screen mock-up: the gift on the person sheet (player only, marked secret until seen), spell lines, the Gift on the Laws sheet. Done when: each reads at 390 px with taps at 44 px or more (V-077); nothing on screen recomputes a rule; a secret Gifted shows to the player only, and the Laws page names a Gifted only once known (V-338).

- Waits for: Slice 4.
- Reading list: `docs/UI_STYLE.md`; `docs/MAGIC.md`; `docs/MAGIC_SCREENS.md`; `src/ui/personsheet.ts`; `src/ui/laws.ts`

### Slice 6: the still, the ward-carver, enchanting, the bargain-witch

Mock-up: Engine and UI rows. Done when: an enchanted item names its source materials in the inspector (P7.4); a warded door's inspector names its carver and what it wards against (P7.7); every curse names its buyer in the ledger; no curse touches a child (V-343).

- Waits for: Slice 5.
- Reading list: `docs/MAGIC.md`; `docs/STILL_AND_WARDS.md`; `src/engine/crafts/MODULE.md`; `src/engine/care/MODULE.md`; `docs/DARK_PATHS.md`

### Slice 7: the stone circle, artifacts, the hungry stone, the weather-caller

Mock-up: Engine. Done when: every artifact in content has a cost and it fires (P7.5); a circle stands only by an aura spot; a called rain cites caller and drought; a found well never runs dry (V-354).

- Waits for: Slice 6.
- Reading list: `docs/MAGIC.md`; `docs/STONES_AND_SKY.md`; `src/engine/bigwork/MODULE.md`; `src/engine/weather/MODULE.md`; `src/engine/map/MODULE.md`

### Slice 8: the necromancer and the fey-touched

Mock-up: Engine (ten years on six valleys). Done when: under Burn the necromancer has nothing to raise; nobody under grown is taken, raised against or bargained for; each path ends at least three ways in content.

- Waits for: Slice 7 and 6E Slices 6 and 7 (grave-robber, the dead law).
- Reading list: `docs/MAGIC.md`; `docs/THE_DEAD_AND_FEY.md`; `docs/DARK_PATHS.md`; `src/engine/dark/MODULE.md`; `src/engine/care/MODULE.md`

### Slice 9: magic on screen, part 2

Screen mock-up: stations and circle on the map, path signs, artifacts in the inspector. Done when: each new thing shows at 390 px and its "why?" walks to its cause.

- Waits for: Slice 8.
- Reading list: `docs/UI_STYLE.md`; `docs/MAGIC.md`; `src/ui/itemsheet.ts`; `src/ui/personsheet.ts`

### Balance and review

Ten years on six picker valleys with `npm run same`. Done when: at least 5 of the 8 magic paths seen; valleys with and without a Gifted differ, and no two valleys' Gifted leave the same kind of mark (Morgan, V-320); the playtest: a Gifted child taught by a hedge-witch warms the hall through a hard winter, and a Skarn-born faction wants her banished.

- Waits for: Slice 9.
- Reading list: `docs/MAGIC.md`; `docs/VALLEY_BALANCE.md`; `tools/same.mjs`
