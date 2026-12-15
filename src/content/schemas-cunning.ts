// Shape of the cunning crafts file (src/content/data/cunning.json, P7 Slice 6, V-343). What each
// dial does: engine/core/cunning.ts and docs/STILL_AND_WARDS.md.
import { list, map, num, obj, oneOf, opt, ref, str } from './schema';
import { count, id, text } from './schema-fields';

export const CUNNING_SCHEMAS = {
  cunning: obj({
    still: obj({
      piece: text,
      schools: list(ref('schools')),
      minutes: num({ min: 1 }),
      wrong: num({ min: 0, max: 100 }),
      recipes: list(
        obj({
          id,
          makes: ref('items'),
          from: map(count, 'items'),
          name: text,
          only: opt(oneOf('lame')),
        }),
      ),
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
      harms: obj({ fever: text, row: text, beast: text }),
      sour: num({ min: 1, max: 100 }),
      lame: obj({ days: num({ min: 1 }), salve: num({ min: 0, max: 23 }) }),
      find: list(str()),
      deeds: obj({ ease: text, find: text, birth: text }),
    }),
    // Artifacts (P7 Slice 7 part 2, V-354 q3): 1 in `odds` of each source, at most one every
    // `gap` days; costs rolled at `hour`, envy and theft 1 in `days` a day (once a season each),
    // the curse 1 in `curse`; `envy` the coveting memory; the words of a fall and each source.
    relic: obj({
      odds: obj({ curio: count, wrack: count, deep: count, grave: count }),
      gap: num({ min: 1 }),
      hour: num({ min: 0, max: 23 }),
      days: num({ min: 1 }),
      curse: num({ min: 1 }),
      envy: ref('memories'),
      awaken: str(),
      fall: text,
      words: obj({ curio: text, wrack: text, deep: text, grave: text }),
    }),
  }),
};
