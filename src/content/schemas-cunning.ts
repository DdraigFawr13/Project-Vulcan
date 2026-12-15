// Shape of the cunning crafts file (src/content/data/cunning.json, P7 Slice 6, V-343). What each
// dial does: engine/core/cunning.ts and docs/STILL_AND_WARDS.md.
import { list, map, num, obj, ref, str } from './schema';
import { count, id, text } from './schema-fields';

export const CUNNING_SCHEMAS = {
  cunning: obj({
    still: obj({
      piece: text,
      schools: list(ref('schools')),
      minutes: num({ min: 1 }),
      wrong: num({ min: 0, max: 100 }),
      recipes: list(obj({ id, makes: ref('items'), from: map(count, 'items'), name: text })),
      sleep: obj({
        hour: num({ min: 0, max: 23 }),
        below: count,
        till: num({ min: 0, max: 23 }),
      }),
      words: map(text),
    }),
    enchant: obj({
      minutes: num({ min: 1 }),
      dig: num({ min: 1 }),
      near: count,
      stone: ref('items'),
      rare: list(ref('items')),
      parts: list(ref('items')),
      warm: count,
      speed: count,
      slow: num({ min: 1, max: 100 }),
      pail: num({ min: 1 }),
      schools: map(
        obj({ gift: text, cost: text, odds: count, gives: text, costs: text, what: text }),
        'schools',
      ),
    }),
    ward: obj({
      schools: list(ref('schools')),
      minutes: num({ min: 1 }),
      hour: num({ min: 0, max: 23 }),
      ground: count,
      sick: num({ min: 1 }),
      pay: list(ref('items')),
      after: map(text),
      feared: text,
    }),
    curse: obj({
      ill: str(),
      buyers: list(ref('traits')),
      grudges: list(ref('memories')),
      pay: list(ref('items')),
      boast: num({ min: 1, max: 100 }),
      fell: text,
      how: obj({ boast: text, moot: text, ward: text }),
    }),
  }),
};
