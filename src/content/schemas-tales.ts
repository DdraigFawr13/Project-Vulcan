// Shape of Vulcan's tales file (src/content/data/tales.json, P6.3, V-140, V-155, V-162): which
// ledger events become tales, the words of each at every telling's level, how tales pass and bend,
// the beliefs they leave and the winter evening by the hearth.
import { bool, list, map, num, obj, oneOf, opt, ref, str } from './schema';
import { count, id, text } from './schema-fields';

const percent = num({ min: 0, max: 100 });

export const TALES_SCHEMAS = {
  tales: obj({
    // Per cent a pair passes a tale each hour: eating together, at leisure together, side by side
    // at work, or by a lit hearth on a winter evening; a person hears at most `perDay` new tales a day.
    pass: obj({
      meal: percent,
      leisure: percent,
      work: percent,
      hearth: percent,
      tavern: percent,
      perDay: num({ min: 1 }),
    }),
    // The words each place adds to the line: "Cai told Dilys by the fire: …".
    places: obj({ meal: str(), leisure: str(), work: str(), hearth: str(), tavern: str() }),
    // Per cent a telling bends the tale one level, plus each teller trait's own; `softer` per
    // cent of the bends tone it down instead of up.
    bend: obj({ chance: percent, traits: map(num(), 'traits'), softer: percent }),
    // A belief not fed for this many days drops a step.
    beliefFadeDays: num({ min: 1 }),
    // A tale nobody has told or heard again for this many days is forgotten.
    forgetDays: num({ min: 1 }),
    // 6E Slice 7 (V-327 q3 to q5): marks on the land. Once a `season` (days) a mark brings back its
    // tale to each awake person within `near` tiles (checked each hour) and its
    // kind's `feel` memory (to kin only when `kin`; `grief` to the hanged one's kin); a kind ages
    // away after `lasts` days (0 for good). A hanged body hangs `gibbet.hangs` days, the gibbet
    // stands `stands` days; a fresh dread slows a thief's takes `slow` times. Once a year (`day`,
    // `hour`) the most-told tale held by over `share` per cent of the grown-ups is carved on a
    // stone, if the store has `count` of `item`.
    marks: obj({
      near: num({ min: 1 }),
      season: num({ min: 1 }),
      // The memory a kin who finds a grave robbed holds for life, about the robber if seen.
      robbed: ref('memories'),
      robbedBy: ref('memories'),
      gibbet: obj({ hangs: num({ min: 1 }), stands: num({ min: 1 }), slow: num({ min: 1 }) }),
      // 6E Slice 8 (V-329 q3): the stocks stand `stands` days after they were last used.
      stocks: obj({ stands: num({ min: 1 }) }),
      // 6E Slice 8 (V-329): each mark's tile page, by frame: [title, what it is, what it does].
      page: map(list(text)),
      stone: obj({
        item: ref('items'),
        count: num({ min: 1 }),
        share: percent,
        day: num({ min: 0 }),
        hour: num({ min: 0, max: 23 }),
        // 6E balance: tales never carved, being everyone's everyday (a hall supper, a full plate).
        skip: list(str()),
      }),
      // P8 Slice 11 (V-449): boards on the hall wall. On a season's last day at `hour`, one tale with
      // a `wall` weight, of the last `within` days, held by over `share` per cent of the grown-ups,
      // is begun by the best of them at `skill`, over `evenings` free evenings; a new hall takes the
      // `carry` most told; every `perBeauty` boards make the hall a point more beautiful.
      wall: obj({
        hour: num({ min: 0, max: 23 }),
        within: num({ min: 1 }),
        share: percent,
        skill: ref('abilities'),
        evenings: num({ min: 1 }),
        carry: num({ min: 0 }),
        perBeauty: num({ min: 1 }),
        proud: ref('memories'),
        stung: ref('memories'),
        words: obj({ moot: text, feast: text, over: text, more: text, left: text }),
      }),
      kinds: map(
        obj({
          name: text,
          feel: opt(ref('memories')),
          kin: opt(bool()),
          grief: opt(ref('memories')),
          lasts: count,
        }),
      ),
    }),
    // The words for strength 1 to 4: doubting to certain.
    strength: list(str(), 4),
    // Ordinal words for the colony's years in song titles.
    ordinals: list(str()),
    // By the hearth on a winter evening, each worn garment is mended this much an hour.
    evening: obj({ mend: count }),
    // A byname comes once a tale about someone is held by over `share` per cent of the grown-ups
    // and told `told` times; the `proud` bynames please, the rest sting.
    byname: obj({ share: percent, told: num({ min: 1 }), proud: list(str()) }),
    beliefs: list(obj({ id, about: oneOf('person', 'place', 'law', 'colony'), text })),
    // `event`: the ledger type it copies; `levels`: its words from mildest to worst, filled from the
    // event's data; `truth`: the level of what happened; `belief` forms in whoever holds it at
    // level `from` or worse; `word`: no one sees it, and one awake person brings word of it; `only`: the
    // event's data must hold these values (a serious hurt).
    tales: list(
      obj({
        id,
        // What the tale is called while no song of it is sung (P8 Slice 11); one with `song` titles needs none.
        title: opt(text),
        event: str(),
        only: opt(map(str())),
        truth: count,
        belief: str(),
        from: count,
        word: opt(bool()),
        // Big enough for the hall wall (P8 Slice 11): its weight, and how the one it shows feels.
        wall: opt(obj({ weight: num({ min: 1 }), feel: opt(oneOf('proud', 'stung')) })),
        // Made up (6E): only the second actor, who made it up, holds it at first.
        madeUp: opt(bool()),
        // Title templates for a song made of it (a big event); one is chosen by the seed.
        song: opt(list(str())),
        // The byname each level gives the one it is about ("" for none).
        bynames: opt(list(str())),
        // For each level, the next words in order while that byname is held by someone living
        // (one living holder a word).
        spares: opt(list(list(str()))),
        levels: list(text),
      }),
    ),
  }),
};
