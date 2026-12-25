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
import { bool, list, map, num, obj, oneOf, opt, ref, str } from './schema';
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
  // The decision cards (Phase 8P Slice 2, V-392, docs/DECISION_CARDS.md): a card is raised from a
  // kind's `lines` (data matching `match`, a value's start), at most one a `week` days (`exempt`
  // kinds aside), a kind resting `rest` days; the `first` kinds go first in a batch; one left
  // `open` days lapses. Each plate's `lever` acts through a law (`law`, `to`), a stock level
  // (`good`, `to`, shown only while the store is under `under`), an ask (`ask`, at priority
  // `level`), a petition (`grant`, `stand`), the Build sheet's great-work row (`build`, `level`), a
  // trouble's asked law (`trouble`) or the valley hearing a secret (`secret`); one with no lever is
  // Say nothing. `paths` limits a plate to those dark paths; `for` gives a path its own cost line.
  // `winter`: on the first day of `month` at `hour`, the store's outlook; `feud`: a feud's act
  // `days` after its turning point, at `hour`, unless the tavern is `dry` or there is `none`. `came` (Slice 3): what
  // came of a choice is followed `seasons` season ends; `stop` kinds carry nothing on, `echo`
  // kinds are not counted; a law shows up to `shown` results.
  cards: obj({
    hour: num({ min: 0, max: 23 }),
    week: count,
    rest: count,
    open: num({ min: 1 }),
    exempt: texts,
    first: texts,
    level: num({ min: 1, max: 4 }),
    winter: obj({ month: text }),
    feud: obj({ days: num({ min: 1 }), hour: num({ min: 0, max: 23 }), dry: text, none: text }),
    came: obj({
      ...{ seasons: num({ min: 1 }), shown: num({ min: 1 }), stop: texts, echo: texts },
      ...{ because: text, caused: text, nothing: text },
    }),
    kinds: list(
      obj({
        id,
        name: text,
        lines: texts,
        match: opt(map(str())),
        actor: opt(map(num({ min: 0 }))),
        kicker: text,
        title: text,
        titles: opt(map(str())),
        body: text,
        plates: list(
          obj({
            id,
            lever: opt(
              oneOf('law', 'stock', 'ask', 'grant', 'stand', 'build', 'trouble', 'secret'),
            ),
            law: opt(text),
            good: opt(text),
            to: opt(text),
            from: opt(texts),
            under: opt(text),
            level: opt(num({ min: 1, max: 4 })),
            trouble: opt(text),
            paths: opt(texts),
            name: text,
            cost: text,
            for: opt(map(str())),
          }),
        ),
      }),
    ),
  }),
};
