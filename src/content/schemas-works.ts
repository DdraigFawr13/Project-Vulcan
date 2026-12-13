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
    kinds: list(
      obj({
        id,
        title: text,
        lean: opt(str()),
        trouble: opt(str()),
        by: oneOf('lean', 'store', 'green', 'burial', 'bridge'),
        answer: obj({
          kind: oneOf('quick', 'fish', 'meat', 'pilgrim', 'spoil', 'fade', 'bridge', 'none'),
          jobs: list(str()),
        }),
        words: text,
      }),
    ),
  }),
};
