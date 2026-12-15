// Shape of Vulcan's big works file (src/content/data/works.json, 6U Slice 7, V-288): the Build
// sheet row, when a work is chosen and given up, its size and stages, and the eleven kinds with
// the lean or trouble each answers and how.
import { list, num, obj, oneOf, opt, ref, str } from './schema';
import { id, text } from './schema-fields';

const days = num({ min: 1 });
const cause = obj({ by: num(), days, text });

export const WORKS_SCHEMAS = {
  works: obj({
    // The Build sheet row's name and start level (form defaults: step 2 of 4).
    row: obj({ name: text, start: num({ min: 1, max: 4 }) }),
    // A trouble is a candidate once felt at V-159's bar `felt` days in a season (q2).
    felt: days,
    // Days after a work ends before the next may be chosen (q6); `abandon` days with nothing laid
    // and it is a ruin, a warning at `warn` (q4); `retry` days between looks for ground.
    after: days,
    abandon: days,
    warn: days,
    retry: days,
    // Per cent a finished work answers its cause by (about a fifth, q5).
    answer: num({ min: 0, max: 100 }),
    // The footprint (q3: about a first year's building over the three stages).
    size: obj({ w: num({ min: 2 }), h: num({ min: 2 }) }),
    // Each stage's part, the one of `parts` whose material is most plentiful when it is laid.
    stages: list(obj({ name: text, parts: list(str()) })),
    finished: cause,
    ruined: cause,
    // The bitter memory of those who spoke for a work given up; the words when the elder chose.
    memory: ref('memories'),
    elder: text,
    // The turned river (6F Slice 7, V-304 q2): the river within `reach` of the green, `margin`
    // tiles of river past it each way; a new bed on ground at most `rise` m over the river,
    // away from the homes, at most `longest` tiles.
    river: obj({
      reach: num({ min: 1 }),
      margin: num({ min: 1 }),
      rise: num({ min: 0 }),
      longest: num({ min: 1 }),
    }),
    // The stone circle (P7 Slice 7, V-354 q1, q2): raised beside an aura spot, its footprint at
    // most `near` tiles from it; within `near` tiles of a finished one a Gifted counts `power`
    // stronger, a lesson hour counts `lessons` times and a cast costs `rest` per cent of its rest;
    // those of a people whose magic view is in `speak` speak for it.
    circle: obj({
      near: num({ min: 1 }),
      size: obj({ w: num({ min: 2 }), h: num({ min: 2 }) }),
      power: num({ min: 0 }),
      lessons: num({ min: 1 }),
      rest: num({ min: 0, max: 100 }),
      speak: list(str()),
      // Part 3: a teacher takes a pupil there one day in `trip` (V-354 q2).
      trip: num({ min: 1 }),
    }),
    kinds: list(
      obj({
        id,
        title: text,
        lean: opt(str()),
        trouble: opt(str()),
        by: oneOf('lean', 'store', 'green', 'burial', 'bridge', 'river', 'aura'),
        // Offered only while a law stands at a setting (the turned river: Bend it, V-304 q3), and
        // its own stages (bed, dam, letting in: q4).
        law: opt(obj({ law: str(), to: str() })),
        stages: opt(list(obj({ name: text, parts: list(str()) }))),
        answer: obj({
          kind: oneOf(
            'quick',
            'fish',
            'meat',
            'pilgrim',
            'spoil',
            'fade',
            'bridge',
            'river',
            'none',
          ),
          jobs: list(str()),
        }),
        words: text,
      }),
    ),
  }),
};
