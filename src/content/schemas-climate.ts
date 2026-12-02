// Vulcan's own seasons file (src/content/data/seasons.json): how the forked weather kinds play
// out day by day in the valley (src/engine/weather). Temperatures are degrees C.
import { list, num, obj, ref } from './schema';
import { count, share, text } from './schema-fields';

const iceDays = num({ min: 0, max: 127 });

export const CLIMATE_SCHEMAS = {
  seasons: obj({
    // Added to the valley's yearly mean, one per month in calendar order.
    months: list(num()),
    // The chance each day that a spell of weather ends and a new kind is drawn.
    change: share,
    // The day's wobble, whole degrees either way.
    jitter: count,
    // Yearly rainfall (mm) at which wet and dry weather keep their forked season weights.
    rainfall: num({ min: 1 }),
    kinds: list(
      obj({
        weather: ref('weather'),
        shift: num(),
        wet: share,
        // The spell's words by the valley floor's temperature: the first band it is below.
        words: list(obj({ below: num(), words: text })),
      }),
    ),
    // Freezing degree-days a still-water tile needs to freeze, by depth; warm days thaw at
    // `thaw` times; the count stops at `cap`; `over` is the share of lake water that is "frozen over".
    // The count lives in a tile's low 7 bits (weather.ts), so none of them may pass 127.
    // Snow (V-122): a wet day lays it on tiles at or below 0 degrees C; a day at `snowMelt` or
    // above takes it off; it counts as lying when `snowShare` of the open ground has it.
    snowMelt: num(),
    snowShare: share,
    ice: obj({
      ...{ shallow: iceDays, deep: iceDays, stream: iceDays, river: iceDays },
      ...{ thaw: count, cap: iceDays, over: share },
    }),
    // The river's level (6F Slice 1, V-275), in cm over its usual height: each midnight it keeps
    // `keep` tenths of yesterday's, a wet day of a wet spell adds `rain` (another spell's wet day
    // `shower`), scaled halfway to the valley's rainfall, and `melt` for each tenth of the valley
    // whose snow went that day. In spate (nobody wades it) from `spate` until it falls `ease`
    // under; over its banks past `bank`, a flood until its last tile drains. A corridor tile
    // `reach` tiles from the river goes under past bank + 100 a metre it stands over the river +
    // `spread` a tile out, joined by water; it drains a day for each `drain` cm it stood under and
    // is waded at `wade`; `crosses` still crosses in spate. Water leaves `silt` (fertility `gain` a
    // year left, for `years`) and spoils what lies on the floor of the kinds or goods in `spoil`;
    // a line counts the wet days in the last `days`. Walls of a `soft` material standing in water
    // `fallDays` days fall (spec form q6).
    river: obj({
      ...{ keep: num({ min: 0, max: 9 }), rain: count, shower: count, melt: count },
      ...{ days: num({ min: 1, max: 30 }), spate: count, ease: count, bank: count },
      ...{ spread: num({ min: 1 }), reach: count, drain: num({ min: 1 }), wade: num({ min: 1 }) },
      crosses: list(text),
      soft: list(ref('items')),
      fallDays: num({ min: 1 }),
      // Wading it in spate (mock-up q3): a grown-up cut off from home at dusk (`why`) wades from
      // a bank within `reach`; `swept` of them are swept down and hurt by `what`, `drown` of those drown.
      crossing: obj({
        reach: count,
        swept: share,
        drown: share,
        why: text,
        what: text,
        drowned: text,
      }),
      silt: obj({ years: num({ min: 0, max: 255 }), gain: count }),
      spoil: list(text),
    }),
  }),
};
