// Fires that spread (P8 Slice 6, V-383, docs/FIRE_AND_FAMINE.md). `dry`: days without rain before
// the storyteller may send a fire. `reach`: tiles a fire jumps, and in a gale. `things`: the fire
// table: minutes a thing within reach takes to catch, on average, by weather (0: never), how long
// it `burns` and the buckets that `quench` it once it burns full. `walls`: a wall part's material
// by thing (any other never burns). `pile`: the store kind that burns as a woodpile, and the share
// of its stacks lost. `saves`: a thatch out within this many minutes still stands. `sparks`: worked
// `pieces` that throw a spark onto thatch within `beside` tiles. `see`: tiles a fire is seen from
// awake, and `smoke` the tiles it wakes a sleeper from. `line`: the water line: buckets a minute
// are the people in it times `people` over the tiles to the water (never under `near`); a thing
// burns full after `grows` minutes; each bucket a minute slows what may catch by `damp`; those
// within `beside` tiles of the fire may be scorched. `burns`: the odds: `line` a minute, `rescue`
// going in, `caught` that a burn when the roof falls is mortal; severities and parts. `out`: tiles
// people keep from a burning house. `hard` and `soft`: natures that blame and that forgive.
// `torch`: how often raiders refused fire an empty roof. `words`: the lines' parts.
import { map, num, obj } from './schema';
import { count, share, text, texts } from './schema-fields';

const one = num({ min: 1 });

export const BLAZE_SCHEMAS = {
  blaze: obj({
    dry: count,
    reach: obj({ still: count, gale: count }),
    things: map(obj({ dry: count, rain: count, snow: count, burns: one, quench: one })),
    walls: map(text),
    pile: obj({ store: text, burn: share }),
    saves: count,
    sparks: obj({ pieces: texts, beside: count }),
    see: obj({ day: count, night: count, smoke: count }),
    line: obj({ people: one, near: one, grows: one, damp: count, beside: count }),
    burns: obj({
      ...{ line: share, rescue: share, caught: share, light: text, deep: text },
      parts: texts,
    }),
    out: count,
    hard: texts,
    soft: texts,
    torch: share,
    memories: obj({
      ...{ home: text, line: text, rescued: text, blame: text, forgive: text, shame: text },
    }),
    words: map(text),
  }),
};
