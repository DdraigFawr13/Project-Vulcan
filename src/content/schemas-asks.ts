// Shape of Vulcan's asks file (src/content/data/asks.json, 6C Slice 3, V-225): what the colony is
// asked for, by whom and by when.
import { bool, list, map, num, obj, oneOf, opt, range, str } from './schema';
import { text } from './schema-fields';

// What an ask wants: a tool kind or goods (item kinds or goods joined by `|`), a count or a share, or
// both: the share, never under the count, which `what` names as {count} (V-430).
const want = {
  ...{ what: text, tool: opt(str()), good: opt(str()) },
  ...{ count: opt(num({ min: 1 })), share: opt(num({ min: 1, max: 100 })), quality: opt(str()) },
};

const help = { heard: text, what: text, kind: str(), count: num({ min: 1 }) };

export const ASKS_SCHEMAS = {
  asks: obj({
    // The lord asks from his `from`th visit (the first tithe year's is his second).
    from: num({ min: 1 }),
    // Midwinter, for an ask due by then: the 0-based month and its day.
    midwinter: obj({ month: num({ min: 0, max: 11 }), day: num({ min: 1, max: 28 }) }),
    // Minutes in 100 a grumbler at the Lord law takes over the lord's ask.
    grumble: num({ min: 100 }),
    // Days between further tries at an ask's tool once `count` + 1 tries fell short (V-238).
    retry: num({ min: 1 }),
    lord: obj({
      // Tempers whose lord doubles what a passed or late ask costs.
      double: list(str()),
      // The lord's ask by his temper: its words, either a tool kind the smith makes (`count` of
      // at least `quality`) or goods of an item kind or good (`count`, or `share` in 100 of the
      // store), due by his next visit or by midwinter.
      asks: list(obj({ temper: str(), ...want, due: oneOf('visit', 'midwinter') })),
    }),
    // A village's regard from `start`, moved by an ask done, half given, passed or late; its asks are due in
    // `days`; `comes` is who comes by the home road for one ({place}).
    regard: obj({
      ...{ start: num({ min: 0, max: 100 }), done: num(), half: num() },
      ...{ passed: num(), late: num() },
      ...{ days: num({ min: 1 }), comes: text },
      words: obj({ done: text, half: text, passed: text, late: text }),
    }),
    // When villages ask (Phase 8P Slice 4, V-399): a day's odds are `yearly` over the year, but
    // asks are `gap` days apart, no kind comes twice in `again` days and no village asks more than
    // `most` times in them. A cause on a village's record weighs `record`, any other 1. What is
    // ready is fetched within `fetch` days.
    calls: obj({
      ...{ yearly: num({ min: 0 }), gap: num({ min: 0 }), again: num({ min: 1 }) },
      ...{ most: num({ min: 1 }), record: num({ min: 1 }), fetch: num({ min: 1 }) },
    }),
    // What villages ask for and because of what: a reason on the `record`, the village's `kinds`,
    // the season (`months`, first and last), or what the valley is known for (`leans`, a want
    // each); `words` say why after "which" (the record's kind has its own). `need`: a real need.
    // Asked only if the valley holds some, can always gather it (`raw`) or has the workplace `at`.
    // `said` names it shortly in what is told of the ask afterwards (else `what`); `halved` is half
    // of it in words (else "half of" `what`).
    village: list(
      obj({
        ...{ id: str(), record: opt(str()), kinds: opt(list(str())), months: opt(range()) },
        ...{ words: opt(text), need: opt(bool()), raw: opt(bool()), at: opt(str()) },
        ...{ said: opt(text), halved: opt(text) },
        ...{ ...want, what: opt(text), leans: opt(map(obj(want))) },
      }),
    ),
    // The second visit, `days` after the ask is settled: what a helped village sends when the
    // food left is under `food.days` or someone is `sick` (else its gift); a small thing refused
    // keeps a village from asking for `cold` days; `raid` refusals in need are a cause for raids.
    visit: obj({
      ...{ days: range(), cold: num({ min: 0 }), raid: num({ min: 1 }), raided: text },
      food: obj({ days: num({ min: 0 }), ...help }),
      sick: obj(help),
    }),
    // The gift sent back for an ask done, by the village's kind (`else` for the rest).
    gifts: map(obj({ kind: str(), count: num({ min: 1 }) })),
    // The shrine's yearly ask by its faith's first sacred tag; the faithful's memories.
    shrine: obj({ done: str(), half: str(), passed: str(), asks: map(obj(want)) }),
    // A turned-away stranger's ask to stay a season (`feud` for one fleeing a feud), open
    // `answer` days; those who spoke against them gain the `against` memory.
    guests: obj({ what: text, feud: text, answer: num({ min: 1 }), against: str() }),
    // Wandering masters (6C Slice 7, V-236): from year `from`, at the strangers' hour on the first
    // day of each of `months` (0-based), 1 in 100 `odds` (plus `fame` per cent of the road's
    // fame) a master comes, at most one a year; skill drawn in `level`, potential `reach` above;
    // from a neighbour known for the skill, else the lord's seat `far` days off. At the green they
    // ask for `what`, open `answer` days. Each of `trades`: a `noun`, the `skill` and the `ways`
    // of it they may know; a `book` one (the scholar) takes another trade's and brings a book.
    masters: obj({
      ...{ from: num({ min: 1 }), months: list(num({ min: 0, max: 11 })) },
      ...{ odds: num({ min: 0, max: 100 }), fame: num({ min: 0 }), answer: num({ min: 1 }) },
      ...{ level: list(num({ min: 1 })), reach: num({ min: 0 }), far: num({ min: 1 }), what: text },
      // The words of their lines: a seat's or the road's reason, the scholar's book, whom they taught.
      words: obj({
        ...{ seat: text, road: text, carrying: text, book: text, shelf: text, kept: text },
        ...{ taught: text, nobody: text },
      }),
      trades: list(
        obj({
          ...{ noun: str(), skill: opt(str()), ways: opt(list(str())) },
          book: opt(bool()),
        }),
      ),
    }),
    // A dream `days` unfulfilled asks to be backed, open `answer` days: goods for a house or by
    // the dream's skill ({name} the dreamer); the dreamer's memories.
    dreams: obj({
      ...{ days: num({ min: 1 }), answer: num({ min: 1 }), backed: str(), unbacked: str() },
      late: str(),
      ...{ house: obj(want), skills: map(obj(want)) },
    }),
  }),
} as const;
