// What comes up from below (P8 Slice 7, V-434, docs/BELOW.md). `least`: a cave of fewer joined
// floor tiles holds only old bones; one of `old`
// tiles on the deepest level wakes the dead (host). A breach: `hungry` days from the threat to the coming up,
// `back` days till they come again, `deep` days till they leave for good; a beast that does not
// climb takes `ladder` times as long where the only way up is a ladder. `night`: they come at
// `hour`, stay `stay` minutes and are at most `reach` minutes on the way. `meet`: tiles from the
// beasts at which those waiting at the mine's mouth meet them. `wall`: one gap's wall, `count` of
// `item`, `minutes` for a middling miner, the terrain `kind` it leaves. `post`: a guard post
// within `near` tiles of the mouth guards it. `beasts`: what lives in a cave `from` so many tiles
// (the last that fits; one with `flood` only where a flood reaches), how many, its names, whether
// it climbs, the fight (`counts` as so many men, falls to `tough` deep wounds), what it takes and
// leaves, its sign. `row`: the Caves order on the Build sheet. `words`: the lines' parts.
import { bool, list, map, num, obj, opt, range, ref, str } from './schema';
import { count, id, text } from './schema-fields';

const one = num({ min: 1 });

export const BELOW_SCHEMAS = {
  below: obj({
    ...{ least: one, old: one },
    ...{ hungry: one, back: one, deep: one, ladder: one },
    night: obj({ hour: num({ min: 0, max: 23 }), stay: count, reach: one }),
    meet: count,
    wall: obj({ item: ref('items'), count: one, minutes: one, kind: text }),
    post: obj({ near: one }),
    beasts: list(
      obj({
        ...{ id, from: one, flood: opt(bool()), count: range(), climbs: bool() },
        ...{ one: text, the: text, many: text, weapon: text, strike: count },
        ...{ counts: one, tough: one, takes: obj({ beasts: count, food: count }) },
        ...{ gives: list(obj({ item: ref('items'), count: one })), sign: text },
      }),
    ),
    row: obj({ name: text, settings: list(obj({ id, name: text })), about: text }),
    words: map(str()),
  }),
};
