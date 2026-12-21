# Phase 8: Threats and the storyteller

Pressure and pacing without scripted plots, watched rather than commanded (plan pillar: indirect control). Built from the plan's Phase 8 file (P8.1 to P8.8), V-015, V-019, V-031, V-140, V-193, and what Phase 7 left here: everyday spells for water, air, life and mind (Morgan's card, V-373), spells in a fight and the restless-dead host (V-320). Spec round `questions-p8-spec-1`, every recommendation (V-374); page https://claude.ai/artifact/3FnJnof3WM5veW5p2eaDaN. Detail: `docs/THREATS.md`.

Hard limits stand (V-250 q6): no harm to children, no sexual violence.

## Status

- [x] Spec round answered 2026-12-21, every rec (V-374)
- [x] Slice 1, everyday spells (engine): mock-up V-375, built 2026-12-21 (V-377, `docs/EVERYDAY_SPELLS.md` "Build")
- [x] Slice 2, the fight (engine): mock-up V-376 (`docs/THE_FIGHT.md`); built 2026-12-21, part 1 V-379, part 2 (trades, bows, breaking, outlaws) V-382
- [ ] Slice 3, defence levers and works (UI): mock-up round `questions-p8-s3-1` answered by recommendation 2026-12-21 (V-378, `docs/THREAT_LEVERS.md`); part 1 built 2026-12-21 (bell, Militia law, safe place, V-384); part 2 next
- [ ] Slice 4, the storyteller (engine): mock-up round `questions-p8-s4-1` answered by recommendation 2026-12-21 (V-380, `docs/STORYTELLER.md`); build next
- [ ] Slice 5, raids and sieges (UI): mock-up round `questions-p8-s5-1` answered by recommendation 2026-12-21 (V-381, `docs/RAIDS.md`); build next
- [ ] Slice 6, fire, outbreak and famine (engine): mock-up round `questions-p8-s6-1` answered by recommendation 2026-12-21 (V-383, `docs/FIRE_AND_FAMINE.md`); build next
- [ ] Slice 7, below: cave beasts, breaches, the restless dead (engine)
- [ ] Slice 8, magic in the fight (engine)
- [ ] Slice 9, dragons (UI)
- [ ] Slice 10, threats on screen (UI)
- [ ] Slice 11, legends: annals, lives, the hall wall (UI)
- [ ] Slice 12, speed pass
- [ ] Balance and review

## The rule all of this keeps (V-015, V-019, V-041)

Nobody, player included, drafts, moves or targets anyone. Each colonist chooses fight, flee or hide from traits, skill, morale, weapons, the Militia law and standing orders; the player pulls only standing levers (Militia law, alarm bell, safe zone, guard posts, what to build). Every threat arrives with a cause in the ledger: a neighbour's record, a mine that opened a cave, a dry thatch and a spark. A valley that burns, starves or is overrun is a story (north star, 2026-11-20).

## Design (VR-62)

Each system's owns, reads, gives, fact home, failure and test: `docs/THREATS.md`.

- **Everyday spells.** One spell per quiet school that answers a common need, so a taught Gifted casts about once a week of their work (V-372 aim); costs rest and can be seen like any spell.
- **The fight.** Grown from the wolf fight and the cry (`herding` `fight.ts`, `cry.ts`): melee and ranged, armour, weapons from the smithy; armourer and bowyer-fletcher trades (V-076); wounds into `health`.
- **Defence.** The Militia law, alarm bell and safe zone, guard posts, weapon racks; walls, gates, traps, watch posts asked for on the Build sheet and sited by colonists (V-049).
- **The storyteller.** Shifts odds only, from content weights, wealth, people, defences and time since the last loss; takes over the turning points' draw (V-266); feeds the skip-ahead stops (P2.7).
- **Threats.** Raids and sieges from named neighbours (V-031); fire spreading by material and weather; outbreaks and famine grown from sickness and hunger; cave beasts and the deep dead only where mining opened a cave (V-193); dragons from the world's record.
- **Legends.** Annals that show a drifted tale beside the truth (V-140), lives of the notable dead, big events carved on the hall wall.

Left out on purpose: conquest and a new lord by force, captives sold away, magic trade (Phase 9).

## Slices and order

Each slice gets a mock-up round, then a fresh build thread (VR-74); over 1,200 lines it splits (VR-58). A path or threat never seen in a real valley is checked at default levers before its slice is called done (LESSONS 2026-12-19).

### Slice 1: everyday spells

Mock-up: Engine (a year of one taught Gifted per school at default levers). Done when: a taught grown Gifted of water, air, life and mind each casts at least 26 times in a year of their work; every cast cites its need; no child overcasts (V-332).

- Reading list: `docs/THREATS.md`; `docs/EVERYDAY_SPELLS.md`; `src/engine/gift/MODULE.md`; `src/engine/keep/MODULE.md`; `src/engine/flock/MODULE.md`; `src/engine/needs/MODULE.md`

### Slice 2: the fight

Mock-up: Engine (a sample fight's ledger; ten wolf and outlaw fights by trait). Done when: a sample fight's ledger explains each colonist's choice (P8.1); no child fights or is struck; armour and weapon change the wounds in a table.

- Reading list: `docs/THREATS.md`; `docs/THE_FIGHT.md`; `docs/WILD_AND_FLOCK.md`; `src/engine/herding/MODULE.md`; `src/engine/health/MODULE.md`; `src/engine/crafts/MODULE.md`; `src/engine/law/MODULE.md`

### Slice 3: defence levers and works

Taste board for how fights look (VR-56), then a screen mock-up: the Militia law, the bell, guard posts, works on the Build sheet. Done when: ringing the alarm sends non-militia to the safe place, or a nearer home (V-378), without any individual order (P8.2); every lever works while paused at 390 px.

- Reading list: `docs/UI_STYLE.md`; `docs/THREATS.md`; `docs/THREAT_LEVERS.md`; `src/engine/law/MODULE.md`; `src/engine/build/MODULE.md`; `src/engine/defence/MODULE.md`

### Slice 4: the storyteller

Mock-up: Engine (threat rates across six valleys by wealth and year). Done when: event rates across seeds in a table (P8.7); no threat without a cause in the ledger; a death lowers the odds for a while.

- Reading list: `docs/THREATS.md`; `docs/STORYTELLER.md`; `src/engine/turning/MODULE.md`; `src/engine/colony/MODULE.md`; `src/engine/sim/MODULE.md`

### Slice 5: raids and sieges

Mock-up: UI. Done when: a raid arrives with a reason from the neighbour's record (P8.3); a valley at peace with every neighbour is never raided; no raider strikes a child.

- Reading list: `docs/THREATS.md`; `docs/RAIDS.md`; `src/engine/region/MODULE.md`; `src/engine/lord/MODULE.md`; `src/engine/outlaw/MODULE.md`; `docs/ARCHITECTURE.md`

### Slice 6: fire, outbreak and famine

Mock-up: Engine. Done when: fire spreads by material and weather in a table (P8.6); every outbreak names its first sick; famine follows a hunger trouble, never a full store.

- Reading list: `docs/THREATS.md`; `docs/FIRE_AND_FAMINE.md`; `src/engine/fire/MODULE.md`; `src/engine/care/MODULE.md`; `src/engine/weather/MODULE.md`; `src/engine/health/MODULE.md`

### Slice 7: below

Mock-up: Engine. Done when: breaches happen only where mining opened a cave (P8.4); under Burn the necromancer raises no host; no child's grave is raised.

- Reading list: `docs/THREATS.md`; `docs/INTO_THE_MOUNTAINS.md`; `docs/THE_DEAD_AND_FEY.md`; `src/engine/workings/MODULE.md`; `src/engine/wild/MODULE.md`; `src/engine/dark/MODULE.md`

### Slice 8: magic in the fight

Mock-up: Engine. Done when: a Gifted casts in a fight only once they chose to fight, under the Strange ways law; each fighting cast is seen and told; an overcast in a fight can feed the burnt-out.

- Reading list: `docs/THREATS.md`; `docs/MAGIC.md`; `docs/MAGIC_SEEN.md`; `src/engine/gift/MODULE.md`

### Slice 9: dragons

Mock-up: UI. Done when: a dragon's demands follow from its record and the colony's wealth (P8.5); a valley whose region holds no dragon never meets one.

- Reading list: `docs/THREATS.md`; `src/engine/region/MODULE.md`; `src/engine/entity/MODULE.md`; `docs/UI_STYLE.md`

### Slice 10: threats on screen

Screen mock-up: fights, raiders, beasts and fire on the map; the alarm on the top bar; a fight's summary. Done when: each shows at 390 px and its "why?" walks to its cause; the art list for the PixelLab pass is written.

- Reading list: `docs/UI_STYLE.md`; `docs/THREATS.md`; `docs/ART.md`; `src/ui/hud.ts`; `src/ui/personsheet.ts`

### Slice 11: legends

Screen mock-up: annals, lives, the hall wall. Done when: every annal line links to its events (P8.8); a drifted tale shows beside the truth.

- Reading list: `docs/UI_STYLE.md`; `docs/THREATS.md`; `src/engine/annals/MODULE.md`; `src/engine/tales/MODULE.md`; `src/engine/marks/MODULE.md`

### Slice 12: speed pass

Done when: a town year at 30 living runs in under 10 minutes headless (Phase 7: up to 24); the same stories on two seeds.

- Reading list: `docs/THREATS.md`; `src/engine/sim/MODULE.md`; `tools/same.mjs`

### Balance and review

Ten years on six picker valleys with `npm run same`. Done when: the playtest, three years with one raid, one breach and one outbreak watched without commanding anyone, the annals read as a true account; every threat kind seen; ambitions failed in life inside 23 to 43%; the weather-caller and the four unseen towns re-measured.

- Reading list: `docs/THREATS.md`; `docs/VALLEY_BALANCE.md`; `docs/PHASE_7_REVIEW.md`; `tools/same.mjs`
