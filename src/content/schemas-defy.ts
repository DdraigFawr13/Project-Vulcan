// Shape of Vulcan's defiance file (src/content/data/defy.json, P6.7, V-160): the ladder a
// grievance climbs (grumble, work slowly, refuse, take from the store, brawl, leave), each act's
// dials, the memories it leaves and what leaving costs the colony's standing.
import { bool, list, map, num, obj, oneOf, opt, ref, str } from './schema';
import { count, id, text } from './schema-fields';

export const DEFY_SCHEMAS = {
  defy: obj({
    // Worked out daily at `hour`. An act needs a belief at `belief` or more; each step is held
    // `hold` days before the next, and `cool` days under its bar steps a person down.
    hour: num({ min: 0, max: 23 }),
    belief: num({ min: 1, max: 4 }),
    hold: num({ min: 1 }),
    cool: num({ min: 1 }),
    // A step is a law answer (`answer`) or an act needing `bar` points short of keeping the law,
    // moved by `traits`.
    steps: list(
      obj({
        id,
        name: text,
        answer: opt(str()),
        bar: opt(count),
        // Days on the step below before this one, in place of `hold`.
        hold: opt(num({ min: 1 })),
        traits: opt(map(num(), 'traits')),
      }),
    ),
    slow: obj({ every: num({ min: 2 }) }),
    take: obj({ count: num({ min: 1 }), every: num({ min: 1 }) }),
    // 6E Slice 7: the grave-robber digs at `hour`; what they take is a stash of `item`.
    rob: obj({ hour: num({ min: 0, max: 23 }), item: ref('items') }),
    brawl: obj({
      every: num({ min: 1 }),
      reach: count,
      doing: list(str()),
      deep: num({ min: 0, max: 100 }),
      kinds: list(str()),
      parts: list(str()),
      what: text,
    }),
    // 6E Slice 2 (V-256 q3, q2, q5): `unhurt` per cent a side of a brawl takes no wound; the
    // lighter wound wins; memories for the beaten (`cowed`), a watcher (`saw`, twice about the
    // same winner: cowed), the one cut deep (`deep`), the kin of one who died of it (`killed`)
    // and the beaten one already cowed by the same winner (`shamed`, 6E balance).
    blows: obj({
      unhurt: num({ min: 0, max: 100 }),
      cowed: str(),
      saw: str(),
      deep: str(),
      killed: str(),
      shamed: ref('memories'),
    }),
    // Leaving: `misery` days under `mood`, housemates with them, nobody within `every` days of the
    // last to leave.
    leave: obj({ misery: num({ min: 1 }), mood: count, household: bool(), every: num({ min: 1 }) }),
    // Taking with no law behind it: who went hungry (`memory`) and believes `belief`.
    starving: obj({ memory: ref('memories'), belief: str() }),
    memories: map(ref('memories')),
    // The sentences a Punishment setting's `punish` (laws.json) names: its words, and what it does
    // to someone caught: the next `day` worked to bedtime (`work`) or sat on the `green`, a
    // `memory` they keep, or `leave`, sent out of the valley. A new sentence is a new entry.
    // 6E Slice 2 (V-256): `fine` (goods to the wronged, hear.fine), `flog` (a light wound), `brand`
    // (a mark for life, table `branded`); `grudge` the punished keep about who caught them, `carried`
    // about each who carried it out (at most hear.named), `kin` their grown kin keep about the
    // catcher. Sentences are heard at the next moot (defy `hear.ts`).
    punish: map(
      obj({
        text,
        day: opt(oneOf('work', 'green')),
        memory: opt(ref('memories')),
        leave: opt(bool()),
        fine: opt(bool()),
        flog: opt(obj({ part: str(), kind: str(), what: text })),
        brand: opt(bool()),
        hang: opt(bool()),
        debt: opt(ref('memories')),
        grudge: opt(ref('memories')),
        carried: opt(ref('memories')),
        kin: opt(ref('memories')),
      }),
    ),
    // The hearing (6E Slice 2): carriers named in a line, the fine (`times` what was taken, `brawl`
    // to the one struck, a tool counting `tool`), and each crime's words.
    hear: obj({
      named: num({ min: 1 }),
      fine: obj({ times: num({ min: 1 }), brawl: num({ min: 1 }), tool: num({ min: 1 }) }),
      did: map(text),
      killing: obj({
        law: str(),
        acts: list(str()),
        price: num({ min: 1 }),
        half: num({ min: 1, max: 100 }),
        refused: obj({ by: num(), days: num({ min: 1 }), text }),
        aside: ref('memories'),
      }),
    }),
    standing: obj({ by: num(), days: num({ min: 1 }), text }),
    // Outlaws in the woods (6E Slice 3, V-261; engine outlaw): where the camp goes, its fire and
    // food, poaching, raids, followers, kin's help, the pardon, begging and the snow.
    outlaw: obj({
      hour: num({ min: 0, max: 23 }),
      site: obj({ reach: count, trees: count, near: count, water: count }),
      fire: num(),
      smoke: count,
      food: obj({ eat: count, start: count, yield: map(num({ min: 0 })) }),
      poach: obj({ reach: count, food: count, every: count }),
      raid: obj({ below: count, hour: num({ min: 0, max: 23 }), count, every: count }),
      join: obj({ age: count, every: count, max: count }),
      help: obj({ below: count, every: count, count, hour: num({ min: 0, max: 23 }) }),
      pardon: obj({ half: num({ min: 1, max: 100 }) }),
      beg: count,
      snow: count,
      told: ref('memories'),
      teller: str(),
    }),
  }),
};
