// Famine (P8 Slice 6, V-383, docs/FIRE_AND_FAMINE.md). `after`: days a hunger trouble stays a cause.
// `hour`: when a day is reckoned; `bare`: days running with nothing to eat in the valley that begin
// one; `ends` days running with food in store for all for `enough` days or more end it. A grown-up with an empty belly for `hours` of a day went
// without; a better day takes `eases` such days off again. `weak`: per cent slower at `work` and
// slower to `heal` for each day without, at most `most`, and per cent likelier to fall `sick`.
// `dies`: from so many days without, the weakest grown-up may die, by `percent` a day. `leaves`:
// from so many, every so many days, one with kin elsewhere may go, at most `most`. `careful`:
// natures that never eat the seed corn. `memory`: what all keep of it. `words`: the lines' parts.
import { list, map, num, obj, ref } from './schema';
import { count, text } from './schema-fields';

const one = num({ min: 1 });
const percent = num({ min: 0, max: 100 });

export const FAMINE_SCHEMAS = {
  famine: obj({
    after: one,
    hour: num({ min: 0, max: 23 }),
    bare: one,
    hours: num({ min: 1, max: 24 }),
    eases: count,
    weak: obj({ work: percent, heal: percent, sick: percent, most: percent }),
    dies: obj({ from: one, percent }),
    leaves: obj({ from: one, every: one, percent, most: count }),
    enough: one,
    ends: one,
    careful: list(ref('traits')),
    memory: ref('memories'),
    words: map(text),
  }),
};
