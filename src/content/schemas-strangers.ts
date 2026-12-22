// Shape of Vulcan's strangers file (src/content/data/strangers.json, Phase 5 Bundle 4, P5.9 and
// P5.14): when people want homes of their own, what draws strangers, why they come and how the
// band weighs them. Rates are percents, days game days, minutes game minutes.
import { bool, list, map, num, obj, opt, range, ref, str } from './schema';
import { count, id, text, texts } from './schema-fields';

const percent = num({ min: 0, max: 100 });

export const STRANGERS_SCHEMAS = {
  strangers: obj({
    // The `kinds` id a traveller from a market day comes with (6D Slice 6, V-257).
    market: str(),
    // The `kinds` id of kin following a newcomer family (6U Slice 6).
    kin: str(),
    // Strangers already on a path (6E Slice 6 part 2, V-333).
    onPath: obj({
      odds: num({ min: 0, max: 100 }),
      kinds: list(obj({ id, path: str(), from: str(), words: text })),
    }),
    // A founder wants a home `after` days in the colony, a newcomer from the day they stay; a home
    // is sited leaning toward their work: every `toward` tiles nearer it count as one tile nearer
    // the green. `work` names the table whose first row is the work of each trade (skill).
    home: obj({ after: count, toward: num({ min: 1 }), work: map(str(), 'abilities') }),
    // The chance a month, thrown daily at `hour` (monthly by the road): `base` percent, times the `food` rate of the first
    // step whose `days` the store lasts everyone (at `eat` food a head a day), times `noBed`
    // percent with no free bed, plus `name` percent for each stranger who stayed, times `winter`
    // percent in winter. The first stranger always comes on `first`.
    draw: obj({
      base: percent,
      food: list(obj({ days: count, rate: percent })),
      noBed: percent,
      name: percent,
      winter: percent,
      eat: num({ min: 1 }),
      hour: num({ min: 0, max: 23 }),
      first: obj({ hall: bool() }),
      // The valley's name abroad (road.ts, V-214): percent a song made here and a living byname
      // holder add to the draw, to at most `most`; a charter (V-242) `charter` more, its `words`.
      fame: obj({ song: percent, byname: percent, most: percent, charter: percent, words: text }),
    }),
    // Who hears of the valley (Phase 8P Slice 4, V-399, notice.ts): each day every neighbour and
    // reason throws a die. A pair weighs `record` for a reason on its record, `wander` for
    // wandering (`alone` with no record), `opened` for a reason a law opens, by `near` over the
    // days of road; `cold` percent from a village refused something small. A changed law is heard
    // once it stood `word` days; groups are `gap` days apart; a pair rests `rest` days. `laws`:
    // the settings that scale `all` or some reasons (`who`, percent), open one, what of them
    // `draws` people (after "that") and the name of what `keeps` them away.
    notice: obj({
      ...{ record: count, wander: count, alone: count, opened: count, near: count },
      ...{ cold: percent, word: count, gap: count, rest: count },
      laws: list(
        obj({
          ...{ law: id, settings: list(str()), all: opt(count), who: opt(map(count)) },
          ...{ opens: opt(str()), draws: opt(text), keeps: opt(text) },
        }),
      ),
    }),
    // `way`: with no neighbours on record, a stranger comes by the road from a place of the founders'
    // people `days` (lowest, highest) away, of site `kind`; `words` name the songs in their line.
    way: obj({ days: range(), kind: text, words: text }),
    // Percents: a stranger comes as a couple, and brings one of `animals` (flock species).
    couple: percent,
    animal: percent,
    animals: texts,
    // What a household brings from home (5B proposal 2, V-162): by the first newcomer's trade,
    // `count` of `item` laid at the green when they stay; `need` percent of it (rounded down,
    // at least 1) when they come fleeing a trouble that is a need.
    goods: obj({
      trades: map(obj({ item: ref('items'), count: num({ min: 1 }) }), 'abilities'),
      need: percent,
    }),
    // A neighbour's reason is read from its last `years` of the region's record.
    years: num({ min: 1 }),
    // Minutes a stranger waits at the green while the band speaks.
    wait: num({ min: 1 }),
    // Story Generator event type to a reason kind; a place with none sends a `wander`er.
    reasons: map(str()),
    kinds: list(obj({ id, name: text, words: text, need: bool() })),
    // A colonist speaks for a stranger when the sum is more than 0: `start`, `same` people or
    // `other` (and `kinFirst` more from a people whose `kin` value is that or more), `sick` when
    // they flee sickness, `devout` toward one in need, `lasts` when food lasts to the `harvest`
    // month or `short` (and `greedy` more for the greedy) when not, then traits and memories;
    // `taught` from the household of a Gifted the stranger (a hedge-witch) taught (V-369).
    weigh: obj({
      start: num(),
      same: num(),
      other: num(),
      kin: count,
      kinFirst: num(),
      sick: num(),
      devout: num(),
      lasts: num(),
      short: num(),
      greedy: num(),
      harvest: text,
      skill: num(),
      traits: map(num(), 'traits'),
      memories: map(num(), 'memories'),
      taught: num(),
    }),
    // The skill a newcomer's home is known for: by the site's `kinds` (mine, hold, port...), else
    // by the first of its culture's site `prefs`. They bring it at a `level` (inclusive range) with
    // a potential at least `reach` above; `nouns` name who has it, `why` says why the place gives
    // it ({place} or {people} filled in). `weigh.skill` speaks for them when nobody is able.
    known: obj({
      kinds: map(ref('abilities')),
      prefs: map(ref('abilities')),
      level: range(),
      reach: count,
      nouns: map(text, 'abilities'),
      why: map(text),
    }),
    // A colonist whose word the law overrode answers it with `dissent` less willingness.
    dissent: num(),
    // A refuser who spoke for a stranger turned away gives them `count` food for the road.
    road: obj({ count: num({ min: 1 }) }),
    law: id,
    memories: obj({ turned: ref('memories'), refused: ref('memories'), feast: ref('memories') }),
    // The pages' words (the worker's): a stranger's page, the Laws page and the Build sheet.
    words: map(str()),
  }),
};
