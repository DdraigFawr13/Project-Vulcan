// Outbreaks (P8 Slice 6, V-383, docs/FIRE_AND_FAMINE.md). `drunk`: days after a foul drink that the
// fouled water still counts as a cause for the storyteller. `fresh`: days a newcomer from a sick
// neighbour may be the first ill. `warm`: degrees from which the crowded catch `ills.warm`, else
// `ills.cold`. `cart`: tiles from a sick neighbour's cart. `catching`: how many times likelier it is
// caught while the outbreak runs, by water, by nursing or by a shared room; `over`: times that again
// in a house with more sleepers than places. `ends`: days with no new case that end it. `memory`: what
// all who lived through one with a death keep. `words`: the lines' parts.
import { map, num, obj, ref } from './schema';
import { count, text } from './schema-fields';

export const OUTBREAK_SCHEMAS = {
  outbreak: obj({
    drunk: num({ min: 1 }),
    fresh: num({ min: 1 }),
    warm: count,
    ills: obj({ warm: text, cold: text }),
    cart: count,
    catching: num({ min: 1 }),
    over: num({ min: 1 }),
    ends: num({ min: 1 }),
    memory: ref('memories'),
    words: map(text),
  }),
};
