// Shape of the gift file (src/content/data/gift.json, P7 Slice 1, V-325). What each dial does:
// engine/core/gift.ts and docs/THE_GIFT.md.
import { list, map, num, obj, ref } from './schema';
import { count, text } from './schema-fields';

const times = obj({ times: num({ min: 1 }), school: num({ min: 0, max: 100 }) });

export const GIFT_SCHEMAS = {
  gift: obj({
    near: count,
    spot: times,
    parent: times,
    raised: ref('tiers'),
    never: list(ref('tiers')),
    cap: obj({ most: num({ min: 1 }), of: num({ min: 1 }) }),
    knack: obj({
      from: ref('tiers'),
      perHours: num({ min: 1 }),
      minutes: num({ min: 1 }),
      made: list(ref('jobs')),
    }),
    study: obj({ awakening: text }),
    jobs: map(list(ref('jobs')), 'schools'),
    sites: map(text),
    words: map(text),
  }),
};
