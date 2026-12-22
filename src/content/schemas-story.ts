// The storyteller (P8 Slice 4, V-380, docs/STORYTELLER.md): the odds of a threat each day and the
// one clock that paces threats and turning points. `pace`: threats a year = `base` + `person` a
// living person + `wealth` a point of wealth, times the temper's `factor`, at most `most`; none
// before day `quietYear`. `temper`: neighbours' record lines of a `hostile` reason kind (named by
// its `word`), counted,
// pick the last kind whose `from` they reach; `line` names it once on the region's settling line.
// `breather`: after a line of `deaths`, `none` days with no threat, then the odds climb back over
// `back` days. `quiet`: none within `days` of a line of `lines` or of a threat drawn. `wealth`:
// loose items by their good's worth (`goods`), by kind (`items`), never `skip`; `beast` each kept
// animal. `defences`: built works cut raid odds by `cut` each, a rack good held by `racked`, at
// most `most`. `kinds`: a threat kind's weight and the cause it needs (a hostile `neighbour`), and
// whether `defences` cut it; a drawn threat waits `wait` days for its own system to take it.
// `turning`: turning points a year, drawn by odds on a calm day (amends V-298).
import { bool, list, map, num, obj, oneOf, ref } from './schema';
import { count, id, share, text, texts } from './schema-fields';

export const STORY_SCHEMAS = {
  storyteller: obj({
    hour: num({ min: 0, max: 23 }),
    quietYear: count,
    pace: obj({ base: count, person: count, wealth: count, most: count }),
    temper: obj({
      hostile: list(obj({ kind: text, word: text })),
      kinds: list(obj({ id, from: count, factor: count, words: text })),
      line: text,
    }),
    breather: obj({ none: count, back: num({ min: 1 }) }),
    quiet: obj({ days: count, lines: texts }),
    deaths: texts,
    wealth: obj({
      goods: map(count),
      items: map(count, 'items'),
      skip: list(ref('items')),
      beast: count,
    }),
    defences: obj({
      most: share,
      works: list(obj({ kind: text, cut: share })),
      racked: share,
    }),
    kinds: list(obj({ id, weight: num({ min: 1 }), cause: oneOf('neighbour'), defences: bool() })),
    wait: num({ min: 1 }),
    turning: obj({ perYear: num({ min: 0 }) }),
  }),
};
