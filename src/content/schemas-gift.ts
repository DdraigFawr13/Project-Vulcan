// Shape of the gift file (src/content/data/gift.json, P7 Slice 1, V-325). What each dial does:
// engine/core/gift.ts and docs/THE_GIFT.md.
import { list, map, num, obj, oneOf, opt, ref } from './schema';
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
    sheet: obj({
      ...{ tags: obj({ secret: text, known: text }), tier: map(text, 'tiers'), bands: map(text) },
      ...{ power: text, faint: text, came: map(text), untaught: text, taught: text, lesson: text },
      ...{ spells: text, rest: text },
      ...{ cast: text, over: text, never: text, secret: text, unsaid: text, secretNote: text },
      ...{ known: text, heard: text, child: text, burnt: text, stages: map(text), gone: text },
      ...{ tales: list(text), marked: list(text), list: text, listRow: text },
      ...{ listNote: text, listNone: text },
    }),
    words: map(text),
    learn: obj({
      hours: num({ min: 1 }),
      reach: count,
      never: list(text),
      bondHour: num({ min: 0, max: 23 }),
      bookDays: num({ min: 1 }),
    }),
    signs: obj({
      perHours: num({ min: 1 }),
      upset: obj({ below: num(), times: num({ min: 1 }) }),
      work: num({ min: 1 }),
      words: map(list(text), 'schools'),
    }),
    outburst: obj({
      chance: num({ min: 0, max: 100 }),
      near: count,
      stores: count,
      rows: count,
      grief: list(text),
      fear: list(text),
      rage: list(text),
      burns: list(text),
      dread: ref('memories'),
      schools: map(
        obj({ does: oneOf('fire', 'field', 'wall', 'roof', 'flock', 'dread'), words: text }),
        'schools',
      ),
      why: map(text),
    }),
    witch: obj({
      noun: text,
      from: count,
      months: list(count),
      odds: num({ min: 0, max: 100 }),
      strong: num({ min: 0, max: 100 }),
      skill: ref('abilities'),
      level: list(count),
      reach: count,
    }),
    cast: obj({
      rest: count,
      over: num({ min: 1 }),
      burn: num({ min: 0, max: 100 }),
      toll: ref('memories'),
      gone: ref('memories'),
      frost: num(),
      hard: num(),
      nights: list(num({ min: 0, max: 23 })),
      job: obj({ id: ref('jobs'), sit: count, warmFrom: num({ min: 0, max: 23 }) }),
      spells: map(
        obj({
          does: oneOf('kindle', 'warm', 'hand', 'heal', 'read', 'calm', 'sweeten'),
          jobs: opt(list(ref('jobs'))),
          minutes: opt(count),
        }),
        'abilities',
      ),
      words: map(text),
    }),
  }),
};
