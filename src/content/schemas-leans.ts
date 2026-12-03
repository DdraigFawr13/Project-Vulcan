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
    lake: obj({ per: num({ min: 1 }), spring: percent, out: percent, years: num({ min: 1 }) }),
    // Days a flock under its line takes to fail; days failing before a lean is gone.
    season: num({ min: 1 }),
    goneAfter: num({ min: 1 }),
    // The strain a work place's want line names.
    strain: text,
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
          land: oneOf('lake', 'flock', 'trees', 'rock'),
          reach: count,
          least: num({ min: 1 }),
          words: text,
        }),
        // `count`: the tally the bar reads (`made:<item>` or `sold:<item>`).
        known: obj({ count: str(), bar: num({ min: 1 }), words: text }),
        work: obj({
          kind: str(),
          by: oneOf('water', 'pasture', 'trees', 'rock'),
          near: count,
          quick: percent,
          jobs: list(str()),
        }),
        trade: obj({ kind: str(), skill: str() }),
        ask: obj({ what: text, good: str(), count: num({ min: 1 }) }),
        buys: list(ref('items')),
        fails: oneOf('fished', 'flock', 'felled', 'never'),
        third: opt(percent),
        // A buyer leaves this many of a good with no stock level in the store.
        keep: opt(count),
      }),
    ),
    rock: list(str()),
    failWords: obj({ fished: text, flock: text, felled: text }),
  }),
};
