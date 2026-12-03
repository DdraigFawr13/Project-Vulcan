// Shape of Vulcan's leans file (src/content/data/leans.json, 6U Slice 3, V-276): what land opens
// each valley lean, the bar that makes the valley known for it, its small work place, the trade
// and the lord's ask it draws, and how it fails.
import { list, num, obj, oneOf, opt, ref, str } from './schema';
import { count, id, text } from './schema-fields';

const percent = num({ min: 0, max: 100 });

export const LEANS_SCHEMAS = {
  leans: obj({
    // At most `keep` leans known at once (V-267 q2).
    keep: num({ min: 1 }),
    // Each lake holds `per` fish a tile; each spring `spring` per cent of a full lake comes back.
    // Fished out: under `out` per cent at the spring, `years` springs running.
    // Anglers of a held fish lean go `prefer` steps further for a lake still over `out` per cent.
    lake: obj({
      per: num({ min: 1 }),
      spring: percent,
      out: percent,
      years: num({ min: 1 }),
      prefer: count,
    }),
    // Days a flock under its line takes to fail; days failing before a lean is gone.
    season: num({ min: 1 }),
    goneAfter: num({ min: 1 }),
    // The strain a work place's want line names.
    strain: text,
    // A known lean making under `under` per cent of its bar for a year fails (V-279 q4); a gone
    // lean that was known stays "once known for" `once` days (q5).
    under: percent,
    once: num({ min: 1 }),
    // The wild species game counts (V-279 q1): deer, boar and goats, not wild sheep or hares.
    game: list(str()),
    // Anyone within `near` of the holy spring visits it; a long walk goes to it within `walk`.
    visit: obj({ near: count, walk: count }),
    // Pilgrims to a known holy spring (V-279 q6): one a season, a night's stay and an offering.
    pilgrim: obj({
      offering: obj({ item: ref('items'), count: num({ min: 1 }), words: text }),
      from: text,
      road: text,
      sleep: obj({ tavern: text, hall: text, none: text }),
      at: obj({ ring: text, none: text }),
    }),
    buyer: obj({
      come: list(obj({ month: text, day: num({ min: 1 }) })),
      from: text,
      road: text,
    }),
    kinds: list(
      obj({
        id,
        name: text,
        word: text,
        opens: obj({
          land: oneOf('lake', 'flock', 'trees', 'rock', 'ore', 'salt', 'game', 'spring'),
          reach: count,
          least: num({ min: 1 }),
          words: text,
        }),
        // `count`: the tally the bar reads (`made:<item>` or `sold:<item>`).
        // `from`: the first year counted (V-279 q2); `least` living for the spring's tale.
        known: obj({
          count: str(),
          bar: num({ min: 1 }),
          words: text,
          from: opt(num({ min: 1 })),
          least: opt(num({ min: 1 })),
        }),
        work: obj({
          kind: str(),
          by: oneOf('water', 'pasture', 'trees', 'rock', 'shaft', 'green', 'spring'),
          near: count,
          quick: percent,
          jobs: list(str()),
        }),
        trade: opt(obj({ kind: str(), skill: str() })),
        ask: opt(obj({ what: text, good: str(), count: num({ min: 1 }) })),
        buys: list(ref('items')),
        fails: oneOf('fished', 'flock', 'felled', 'never', 'seams', 'seam', 'hunted', 'unvisited'),
        third: opt(percent),
        // A buyer leaves this many of a good with no stock level in the store.
        keep: opt(count),
        // Ore or salt the miners keep digging for beyond what is wanted while the lean holds.
        dig: opt(count),
        // The name it offers the naming moot once known (V-279 q7; `{What}` the ore lean's metal),
        // spoken for by those whose trade is `by`.
        town: obj({ names: list(text), by: str() }),
      }),
    ),
    rock: list(str()),
    failWords: obj({
      ...{ fished: text, flock: text, felled: text, seams: text, seam: text },
      ...{ hunted: text, unvisited: text, under: text },
    }),
    // The known line of a lean that takes a gone one's place ({old}).
    turn: text,
    // Why the naming moot hears a known lean's name ({word}).
    townWhy: text,
  }),
};
