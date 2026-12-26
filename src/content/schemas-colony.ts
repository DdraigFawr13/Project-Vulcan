// Shape of Vulcan's colony file (src/content/data/colony.json, P6.6, V-158, V-159): the colony's
// standing and its causes, the elder, factions and their petitions, and the mood word's causes.
import { bool, list, map, num, obj, oneOf, opt, ref } from './schema';
import { count, id, text } from './schema-fields';

// A cause of standing: `by` points for `days` days, in words.
const cause = { by: num(), days: num({ min: 1 }), text };

export const COLONY_SCHEMAS = {
  colony: obj({
    hour: num({ min: 0, max: 23 }),
    standing: obj({
      // Standing starts at `start` (0 to 100); each `per` points from it lean every answer a point.
      start: num({ min: 0, max: 100 }),
      per: num({ min: 1 }),
      words: list(obj({ word: text, at: count })),
      trusts: text,
      distrusts: text,
      // A winter with at most `most` hungry days a person.
      fedWinter: obj({ ...cause, most: count }),
      // Every `every` days that `share` per cent of the answers keep their laws.
      kept: obj({ ...cause, every: num({ min: 1 }), share: num({ min: 0, max: 100 }) }),
      // Every `every` days a setting with `harsh` (laws.json) stands in winter or a short store.
      harsh: obj({ days: num({ min: 1 }), every: num({ min: 1 }), text }),
      // Every `every` days that someone holds the `hungry` memory and the store has `food` days
      // of food or less: hard times speak without a law.
      storeOut: obj({ ...cause, every: num({ min: 1 }), food: count, hungry: ref('memories') }),
      answered: obj(cause),
      stood: obj(cause),
      ignored: obj(cause),
      elderDied: obj(cause),
    }),
    // The elder: whoever most villagers trust, each through their own eyes (`vote`), from `least`
    // points (voted at the moot); their answer leans friends' (those they shared a tale or a house with in
    // `friendDays`) by `sway`.
    elder: obj({
      least: count,
      sway: count,
      friendDays: num({ min: 1 }),
      founder: count,
      listener: count,
      listeners: count,
      // A dark path the valley knows (6E) costs this much trust.
      known: num(),
      slandered: num(),
      // Folk of their old home raided the valley in the last `days` (P8 Slice 5).
      kin: obj({ by: num(), days: count }),
      keeps: count,
      traits: map(num(), 'traits'),
      roles: map(num()),
      follows: text,
      sides: text,
      vote: obj({
        least: num({ min: 1 }),
        friend: count,
        shared: count,
        plight: count,
        plights: map(text),
        afraid: list(text),
        incumbent: count,
        drop: count,
        looks: text,
        fallen: text,
        // 6E Slice 4 part B: a voter holding a fresh `gifted` memory about a candidate leans
        // `gift` their way; the runner-up of a vote keeps `passed` about the one chosen.
        gift: count,
        gifted: ref('memories'),
        passed: ref('memories'),
      }),
    }),
    // A faction: at least `least` people and `share` per cent of the colony each `strong` points
    // short of keeping one law; its members' answers lean `lean` more against it. It holds
    // together `hold` days, and one formed again within `keepName` days keeps its old name. Its
    // name is a stock name made the valley's own by a `named` pattern (V-318): `{stock}` the stock
    // name without "The", `{who}` a member's name, `{place}` the valley's name.
    faction: obj({
      least: num({ min: 2 }),
      share: num({ min: 0, max: 100 }),
      strong: count,
      lean: count,
      stands: text,
      hold: count,
      keepName: count,
      // No faction forms again against the same law setting within `again` days of one breaking
      // up (V-391), nor is a moot's protest against the same law told again within them.
      again: count,
      named: list(text),
    }),
    petition: obj({ days: num({ min: 1 }) }),
    // The moot (6D Slice 3, V-248): every `every` days, on day `on` of the week, at `hour`, for
    // `hours`, waiting up to `wait` hours more for anyone still on the way; grudge holders stay home while under `share` per cent of the grown-ups; the last
    // `keep` rows are kept. `badBlood` memories about the elder count as a grudge. A changed law
    // is talked over by the `speakers` most trusted who came, each leaning listeners `lean`.
    // The elder's chair `chair.after` days later for `chair.hours`; a grudge heard there cools
    // `chair.heard` times as fast. Over `slack.idle` per cent of the week's work hours idle, the first
    // waiting work of `slack.works` (Build sheet kinds) goes first for a season. `away`: words for each reason someone missed it.
    moot: obj({
      every: num({ min: 1 }),
      on: count,
      hour: num({ min: 0, max: 23 }),
      hours: num({ min: 1, max: 4 }),
      wait: count,
      share: num({ min: 1, max: 100 }),
      keep: num({ min: 2 }),
      badBlood: list(ref('memories')),
      speakers: num({ min: 1 }),
      lean: count,
      swayed: text,
      stirred: text,
      slack: obj({ idle: num({ min: 1, max: 100 }), works: list(text) }),
      chair: obj({
        after: num({ min: 1 }),
        hours: num({ min: 1, max: 4 }),
        heard: num({ min: 1 }),
      }),
      away: map(text),
    }),
    mood: obj({ causes: num({ min: 1 }) }),
    // Troubles (6U Slice 6, V-285): felt (a fresh memory of `memories`) at the faction bar `days`
    // running, one asks the first law step of `asks` left (laws checked in content.test.ts).
    troubles: obj({
      days: num({ min: 1 }),
      ask: text,
      none: text,
      // The valley's own troubles (V-318 q3): one of the trouble's `leans` open or known in the
      // valley is heard at this lighter bar (`least` people, `share` per cent, `days` running).
      land: obj({ least: num({ min: 1 }), share: count, days: num({ min: 1 }) }),
      kinds: list(
        obj({
          id,
          name: text,
          memories: list(ref('memories')),
          asks: list(obj({ law: text, to: text })),
          names: list(text),
          turning: opt(bool()),
          leans: opt(list(text)),
        }),
      ),
    }),
    // Turning points (V-285 q4 to q6): drawn by the storyteller's odds on a calm day (V-380 q5,
    // storyteller.json `turning`), `most` a year, from causes in the last `recall` days.
    turning: obj({
      hour: num({ min: 0, max: 23 }),
      most: num({ min: 1 }),
      recall: num({ min: 1 }),
      // What has to happen before one is drawn (V-331): recap lines since the last.
      heap: obj({ lines: num({ min: 1 }), importance: num({ min: 1, max: 3 }) }),
      // Fists thrown (`blows`): read by the feud's causes and the dark paths (one list, V-318).
      blows: list(text),
      // `title` heads its season's recap and `left` says what it left (6U Slice 8), slots from
      // the line's own words and `{season}`. What a kind does (V-318, content not code): its
      // `mark`, the lines kept as its cause (`from`, plus `blows`; a trouble's only for
      // `troubles`), and the lines that ask for it at once (`now`).
      kinds: list(
        obj({
          ...{ id, weight: num({ min: 1 }), what: text, title: text, left: text },
          mark: oneOf('feud', 'lean', 'elder', 'family', 'hard', 'lord', 'path'),
          ...{ from: opt(list(text)), blows: opt(bool()), now: opt(list(text)) },
          troubles: opt(list(text)),
        }),
      ),
      feud: ref('memories'),
      hard: ref('memories'),
      kin: num({ min: 1 }),
      lordHold: num({ min: 1 }),
    }),
  }),
};
