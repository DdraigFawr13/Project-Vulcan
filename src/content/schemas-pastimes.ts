// Shape of Vulcan's pastimes file (src/content/data/pastimes.json, 6U Slice 2, V-273): the
// pastimes a grown-up takes up in spare time, the traits and memories that choose them, and what
// each leaves.
import { list, map, num, obj, opt, range, ref, str, bool } from './schema';
import { count, id, text } from './schema-fields';

const kindId = str();

export const PASTIMES_SCHEMAS = {
  pastimes: obj({
    // `doing` is the strip's words ({friend}, {skill}); `spell` the minutes one spell lasts.
    kinds: list(
      obj({
        ...{ id, name: text, doing: text, indoor: bool(), spell: range(), skill: opt(str()) },
        // What a season of it left, on the Spare time block (6U Slice 8): `{n}` brought in,
        // `gave` when any were given away.
        ...{ left: text, none: opt(text), gave: opt(text) },
      }),
    ),
    // Two favourites are drawn from the kinds a person's traits name (`none` without traits).
    traits: map(list(kindId), 'traits'),
    none: list(kindId),
    // A heavy memory puts its kind first, for life.
    memories: map(obj({ kind: kindId, why: text }), 'memories'),
    // Tried after both favourites fail (no water, no log, no free friend).
    fallback: list(kindId),
    // The kind an unfinished ambition adds.
    practice: kindId,
    practiceWhy: text,
    // Per cent of spells after work given to a pastime (the rest is taking it easy).
    evening: num({ min: 0, max: 100 }),
    // Fish and snares catch at 1 / `slower` of a worker's rate (V-273 q2).
    slower: num({ min: 1 }),
    walk: obj({ far: count, near: count }),
    // Tiles from the store a pastime's water, hares or field may lie.
    reach: count,
    carving: obj({
      minutes: num({ min: 1 }),
      wood: str(),
      item: ref('items'),
      gift: ref('memories'),
      things: list(text),
    }),
    // Mending starts on a garment worn under `below` per cent of its life when new.
    mend: obj({ below: num({ min: 0, max: 100 }) }),
    // Each hour of tending adds `perHour` / tiles per cent to a field's yield, at most `most`.
    tend: obj({ perHour: count, most: count }),
    hand: obj({ jobs: list(str()), reach: count }),
    visit: obj({ reach: count }),
    // Children play within `near` tiles of a grown-up and from `tagAge` tag along with a parent
    // within `tagReach`, a step of skill every `every` minutes.
    child: obj({ near: count, tagAge: count, tagReach: count, every: num({ min: 1 }) }),
    // Per cent a walk meets an animal within `sight` at its far end; per cent a carving nicks.
    mishap: obj({ animal: count, sight: count, memory: ref('memories'), nick: count }),
  }),
};
