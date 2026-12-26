// The restless dead (P8 Slice 7 part 2, V-434 q5, docs/BELOW.md). They walk `nights` nights, from
// hour `night.from` to hour `night.to`; whoever is up within `near` tiles is in their way. They
// strike with `weapon` at `strike` per cent; who sees them keeps memory `dread`. `paths` and
// `ends`: the dark paths whose end so wakes them, once they have raised someone. `words`: the
// lines' parts.
import { list, map, num, obj, ref, str } from './schema';
import { count, id, text } from './schema-fields';

const hour = num({ min: 0, max: 23 });

export const HOST_SCHEMAS = {
  host: obj({
    ...{ nights: num({ min: 1 }), night: obj({ from: hour, to: hour }), near: count },
    ...{ weapon: text, strike: count, dread: ref('memories'), paths: list(id), ends: list(id) },
    words: map(str()),
  }),
};
