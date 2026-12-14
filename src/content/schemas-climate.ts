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
    // `fallDays` days fall (spec form q6). The River sheet shows the last `shown` days' levels
    // (6F Slice 8, V-306), kept in the weather's state.
    river: obj({
      ...{ keep: num({ min: 0, max: 9 }), rain: count, shower: count, melt: count },
      ...{ days: num({ min: 1, max: 30 }), spate: count, ease: count, bank: count },
      ...{ spread: num({ min: 1 }), reach: count, drain: num({ min: 1 }), wade: num({ min: 1 }) },
      crosses: list(text),
      soft: list(ref('items')),
      fallDays: num({ min: 1 }),
      shown: num({ min: 1, max: 60 }),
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
      // A great flood (6F Slice 7, V-304): `over` cm or more past the banks and higher than any
      // the valley has seen. It takes a tile of low bank it covers beside the river across from a
      // point of land with `bend` or more river tiles in its 25 than the bank has (the bank on a
      // bend's outside), at most one within `apart` tiles of another, and leaves the river tile
      // beside the point as sand; a neck of flooded ground at most `neck` tiles across that skips
      // `skip` or more tiles of river is cut, the stretch left a pond.
      great: obj({
        ...{ over: count, bend: num({ min: 1, max: 25 }), apart: count },
        ...{ neck: num({ min: 1 }), skip: num({ min: 1 }) },
      }),
      spoil: list(text),
    }),
    // Hard weather (6F Slice 2, V-283; weather events.ts): a drought after `days` without rain
    // between the months `from` and `to`, unwatered rows withering `wither` days in until
    // `witherTo`; a gale on the first wet day at `warm` or over of a `weather` spell (`chance`),
    // felling `trees`, stripping `thatch` and throwing `hurdles` of each; thunder on a wet day after
    // one at `heat` or over in `from` to `to`: `hail` flattens `flatten` per cent of a field,
    // `bolt` strikes, `roof` of strikes a thatched roof, which burns `burn` of the goods inside;
    // the pass shuts after `days` with snow on `share` of the land; a rockfall after a thaw from
    // `cold` to `warm` or the `rainDays`th wet day, `perThousand` scree tiles (at most `most`),
    // rolling `roll` tiles. Someone beside a falling tree or rock is hurt at `chance`, `deep` of
    // them badly.
    storms: obj({
      drought: obj({
        ...{ days: count, from: text, to: text, wither: count, witherTo: text },
        // Days into a drought that streams shrink to pools and the well runs dry (part 3); the share
        // of a pail's rows one trip waters in a drought (6F Slice 9, V-312 q1).
        ...{ streams: count, well: count, carry: share },
      }),
      gale: obj({
        ...{ weather: ref('weather'), warm: num(), chance: share },
        ...{ trees: share, thatch: share, hurdles: share, parts: list(text) },
      }),
      thunder: obj({
        ...{ from: text, to: text, heat: num(), hail: share, flatten: num({ min: 0, max: 100 }) },
        ...{ bolt: share, roof: share, burn: share },
        // Lightning strikes one of the `among` highest lone trees (V-318).
        among: count,
      }),
      snowedIn: obj({ share, days: count }),
      rockfall: obj({
        ...{ cold: num(), warm: num(), rainDays: count, perThousand: num({ min: 0 }) },
        ...{ most: share, roll: count },
      }),
      hurt: obj({ chance: share, deep: share }),
      // Gales and thunder break at `hour` (sky.ts). Weather lore (part 2, V-283 q4): at `lore.hour`
      // the best sky-reader is right `base` per cent of the time, `decade` more a ten years of age
      // past 20, `level` a farming level and `year` a year lived here, at most `most`; on a storm
      // sky that breaks nowhere they warn falsely as often as they are wrong.
      hour: num({ min: 1, max: 23 }),
      lore: obj({
        ...{ hour: num({ min: 1, max: 22 }), base: count, decade: count, level: count },
        ...{ year: count, most: num({ min: 0, max: 100 }) },
      }),
    }),
    // Living with the river (6F Slice 3, V-287): someone `seen` years or older in the valley when a
    // flood tops gets `memory`, citing it (a higher flood replaces it); homes and stores keep off
    // ground under the highest flood a living grown-up remembers, paying `below` to stand there
    // (build floodline.ts). A flood `over` cm past the banks carries off a `part` at `chance`.
    living: obj({
      ...{ memory: ref('memories'), seen: count, below: count },
      // A flood bank (q3) of at most `most` tiles stands `over` cm higher than the flood it answers.
      bank: obj({ over: count, most: count }),
      lose: list(obj({ part: text, over: count, chance: share })),
      // Part 2 (V-287): a wooden bridge `years` old wants stone once someone of `trade` lives
      // here; a flooded well wants `minutes` of cleaning; a flood over `tiles` leaves a `kind`
      // find at `chance`. River ice is rotten where it is under `thin` degree-days past freezing
      // and melting today; a first step on it breaks at `breaks`, `drown` of those drown, and
      // once it has broken the colony steps warily on it for `days` days (V-313).
      stone: obj({ years: count, trade: text }),
      foul: obj({ minutes: count, how: text }),
      finds: obj({ tiles: count, chance: share, kind: text, list: list(text) }),
      ice: obj({
        ...{ days: count, thin: count, breaks: share, drown: share },
        ...{ what: text, drowned: text },
      }),
    }),
    // Ditches and the mill leat (6F Slice 4, V-291): a year's water carrying past `carry` hours
    // wants a ditch to the field that carried most, at most `most` tiles from water at least as
    // high; a tile takes `dig` minutes, clearing silt `clear`; rows within `near` tiles never dry.
    // Someone who carried `remember` hours in a year keeps `memory`; a withered field's farmer
    // keeps `withered`. A stream mill stood for low water wants a leat and pond of `pond` tiles.
    ditch: obj({
      ...{ carry: count, most: count, dig: count, clear: count, near: count },
      ...{ remember: count, memory: ref('memories'), withered: ref('memories'), pond: count },
      silt: text,
    }),
    // Shaping the land (6F Slice 5, V-292): under Bend it, when a new field lies farther from the
    // green than marsh within `reach`, up to `tiles` of it (at least `least`) are drained by a
    // ditch and turn to `ground` `days` after it is dug; faithful of `refuse` will not dig it; a
    // choked drain gives `back` tiles a day back to marsh. A rough plot is levelled with `level`
    // parts; a field rising `rise` m a step loses `soil` in a wet run of `days` until terraced.
    shape: obj({
      drain: obj({
        ...{ tiles: count, least: count, reach: count, days: count, back: count },
        ...{ ground: ref('terrain'), refuse: list(text) },
      }),
      level: obj({ part: text }),
      wash: obj({ days: count, rise: count, soil: count }),
      terrace: obj({ part: text }),
    }),
    // Into the mountains (6F Slice 6, V-295): a dug tile below with no standing prop of one
    // `item` within `hold` tiles gets one while it is held; a prop rots after `rot` days. An
    // unpropped tile falls at 1 in `odds` a day, `times` that after `wet` wet days running or a
    // thaw within `thaw` days; whoever is under it is hurt as `hurt` says, 1 in `killed` dies.
    // `rain` wet days running flood a shaft's lowest workings until `dry` dry days; groundwater
    // broken into floods the working `seep` days; work waits within `reach` tiles of a flood.
    under: obj({
      prop: obj({ item: ref('items'), hold: count, rot: count }),
      fall: obj({
        ...{ odds: count, wet: count, times: count, thaw: count, killed: count },
        hurt: obj({
          ...{ wound: text, parts: list(text), what: text, where: text, at: text, died: text },
        }),
      }),
      flood: obj({ rain: count, dry: count, seep: count, reach: count }),
      // Bad air past `far` tiles from the shaft on level `level`+ (`hours`, `reach`, 1 in `faint`);
      // lost past `far` at 1 in `odds` a tile (`dark` times with no candle), sought after `missed`
      // minutes, found within `sight`, out alone after `days`; knockers (V-272 q8).
      air: obj({ level: count, far: count, odds: count, reach: count, hours: count, faint: count }),
      lost: obj({
        ...{ far: count, odds: count, dark: count, missed: count, sight: count, days: count },
      }),
      knock: obj({
        ...{ belief: text, strength: count, escape: count, heard: text, shrine: count },
        ...{ near: count, kind: text },
      }),
    }),
  }),
};
