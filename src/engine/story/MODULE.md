# story

Storyteller (V-380): threat odds; one clock for threats and turning points.

Detail: `docs/STORYTELLER.md`, `docs/THREATS.md` §2.

- **Public API:** `index.ts`: `storySystem` (hourly, before turning, stream `danger`), `threatsDue(world, kind?)` (drawn threats for a kind's own system to take: set `state` `taken` and cite `line` and the record in its first line), a neighbour barred (`raidBar`) is no cause, one paid in the last `lured.years` counts `lured.times` over; `oddsNow`, `calmNow` (turning asks it); `odds.ts` also holds `paceOf`, `wealthOf`, `breatherOf`, `defenceCut`.
- **Content:** `storyteller.json` (`STORY_SCHEMAS`, schemas-story.ts): `hour`, `quietYear`, `pace`, `temper` (hostile reason kinds and words, the three tempers, the settling line's words), `breather`, `quiet`, `deaths`, `wealth`, `defences`, `kinds`, `wait`, `turning.perYear`.
- **Odds (`odds.ts`):** threats a year = `pace.base` + `person` × the living + `wealth` × wealth, × the temper's factor (region `temperOf`), at most `pace.most`; 0 before day `quietYear`, in a quiet spell, and in a breather (0 for `breather.none` days after a death, back over `back`). Wealth: loose items by `wealth.items` else their good's `wealth.goods`, never `skip`; `beast` per kept animal. Defences: each built work's `cut` and `racked` per rack good held, at most `defences.most`, on kinds with `defences` only.
- **The clock (`system.ts`):** each hour reads new lines: a `deaths` line sets `death`, a `quiet.lines` line sets `quiet`. At `hour`, threats not taken in `wait` days lapse; then one roll on the day's odds × the share of kind weight whose cause stands (`neighbour`, `causes.ts`: or `dry` for a fire, `crowd` for an outbreak); on a hit one kind by weight and one cause (a raid: one of region `hostileOf`'s lines, or a village refused in need `asks.visit.raid` times) becomes a `threat` row; `threat` set. `calmNow`: `quiet.days` since `quiet` and `threat`.
- **State owned:** table `threat` (kind, neighbour, reason, record, line, at, state); state `seen`, `death`, `quiet`, `threat` (ticks + 1).
- **Invariants:** draws only from `danger`; writes no line (each threat's own system tells it, citing its cause); reads people, items, flocks, defence works, racks and the region record.
- `bookThreat` (P8 Slice 9): a threat booked, not drawn (a dragon's visit), on the same clock and quiet spell.
- **Tests:** `story.test.ts` (a raid only from a hostile neighbour or one refused twice, never in the first year; the temper on the settling line; 14 days apart and lapsing; the breather; a flood holds turning points; pace, wealth and racked arms).
