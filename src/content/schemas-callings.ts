// Shape of Vulcan's callings file (src/content/data/callings.json, 6B Bundle 6, P6.13, V-175, V-189
// q8 and q9): rare roles with a high bar, at most one holder each, and what each pushes.
import { bool, list, map, num, obj, oneOf, opt, ref, str } from './schema';
import { attribute, count, id, text } from './schema-fields';

const percent = num({ min: 1 });

// One test of a bar; `word` says it in the calling's line ({n} the measure, {of}, {skill}).
const testFields = {
  test: oneOf(
    'trait',
    'trusted',
    'friends',
    'tales',
    'lines',
    'attribute',
    'ambition',
    'skill',
    'memory',
    'role',
    'either',
    'tavern',
    'pupil',
    'misery',
    'unseen',
    'befriended',
    'talker',
    'lean',
    'sick',
    'feared',
    // 6E Slice 4: lives in a hermit's cell (engine cell), built; a memory at weight `from` or
    // more; `from` followers (bar `followersOf`); their people's magic `id`; a misfortune
    // in `from` days (dark.misfortune).
    'cell',
    'scar',
    'followers',
    'magic',
    'misfortune',
    // 6U Slice 5: the wanderer's long walks; a dark path walked now.
    'walked',
    'path',
    // 6E Slice 7: graves with goods to rob (build `graves`); things owned (goods `itemsOf`).
    'graves',
    'owns',
    // P7 Slice 4: a Gifted's spell or sign seen; the Strange ways law's setting.
    'giftseen',
    'gifted',
    'casters',
    'law',
    // P7 Slice 6: a taught Gifted of the schools in `id` ("a|b"); a piece `id` stands.
    'taught',
    'station',
    // P7 Slice 6 part 4b: a kindness from one she cursed; her name carried off by the pedlar.
    'kindness',
    'pedlar',
    // P7 Slice 7 part 3: a drought `from` days old (water) or a hard frost (air), by their school.
    'sky',
    // Part 4: a finished stone circle, or a standing stone by an aura spot (entity `holyStone`).
    'stone',
    // P7 Slice 8: buried one close (dark.dead `close`) within `from` days; a book of the dead held.
    'mourns',
    'deadbook',
    // Part 2: `from` hours alone by an old place after dark this season; a ward over their door.
    'fey',
    'warded',
  ),
  word: text,
  any: opt(list(ref('traits'))),
  none: opt(list(ref('traits'))),
  top: opt(num({ min: 1 })),
  share: opt(num({ min: 1, max: 100 })),
  from: opt(count),
  event: opt(str()),
  actor: opt(count),
  attr: opt(attribute),
  id: opt(str()),
  skills: opt(list(ref('abilities'))),
  kin: opt(bool()),
  fresh: opt(bool()),
  foe: opt(bool()),
  not: opt(bool()),
  must: opt(bool()),
  // 6U Slice 5: more events for a `lines` test, within `within` days, `easier` in a known lean.
  events: opt(list(str())),
  within: opt(num({ min: 1 })),
  easier: opt(obj({ lean: str(), from: count })),
  times: opt(num({ min: 1 })),
  rise: opt(count),
};
const test = obj({ ...testFields, or: opt(list(obj(testFields))) });

// What a dark path's stage changes (6E, engine entity `dark.ts`).
const acts = obj({
  go: opt(bool()),
  cups: opt(count),
  brawl: opt(percent),
  snow: opt(percent),
  take: opt(obj({ every: num({ min: 1 }), count: num({ min: 1 }), keep: opt(bool()) })),
  cure: opt(obj({ every: num({ min: 1 }), count: num({ min: 1 }) })),
  kill: opt(percent),
  bend: opt(percent),
  dice: opt(oneOf('cups', 'goods', 'tools')),
  sore: opt(percent),
  shy: opt(bool()),
  // 6E Slice 4 (the strange one): once in this many days, names a hidden thing that is true.
  uncanny: opt(num({ min: 1 })),
  // 6E Slice 4 part B (engine dark `prophet.ts`, `zealot.ts`, `schemer.ts`): makes a prophecy,
  // founds a cult, blames someone for a misfortune, accuses them at the moot, gives a gift once
  // in this many days.
  prophesy: opt(bool()),
  cult: opt(bool()),
  blame: opt(bool()),
  accuse: opt(bool()),
  gift: opt(num({ min: 1 })),
  // 6E Slice 7: the grave-robber opens a grave with goods once in this many days (defy `rob.ts`).
  rob: opt(obj({ every: num({ min: 1 }) })),
  // P7 Slice 3, the burnt-out (engine gift): sleep rests them `worn` per cent; power falls `dim`;
  // `fizzle` per cent of casts fail; `spent`, the gift is gone.
  worn: opt(percent),
  dim: opt(count),
  fizzle: opt(percent),
  spent: opt(bool()),
  // P7 Slice 4, the witch-hunter (engine dark `hunt.ts`).
  hunt: opt(bool()),
  test: opt(bool()),
  track: opt(percent),
  // Part 3, the false Gifted (engine dark `trick.ts`).
  trick: opt(obj({ every: num({ min: 1 }), count: num({ min: 1 }) })),
  // P7 Slice 6, the bargain-witch (engine cunning `bargain.ts`): eases the sick, sells curses.
  cunning: opt(obj({ every: num({ min: 1 }), count: num({ min: 1 }) })),
  curse: opt(obj({ every: num({ min: 1 }), count: num({ min: 1 }) })),
  // P7 Slice 7 part 3, the weather-caller (engine rite `call.ts`): calls once in `every` days of
  // need, `harder` power more, overcasting.
  call: opt(obj({ every: num({ min: 1 }), harder: opt(count) })),
  // Part 4, the hungry stone (engine rite `stone.ts`): offerings of `count` goods, a beast.
  offer: opt(obj({ every: num({ min: 1 }), count: num({ min: 1 }) })),
  beast: opt(obj({ every: num({ min: 1 }) })),
  // P7 Slice 8, the necromancer (engine rite `dead.ts`): sits at the grave, speaks with the dead,
  // raises one, each once in `every` days.
  sit: opt(obj({ every: num({ min: 1 }) })),
  speak: opt(obj({ every: num({ min: 1 }) })),
  raise: opt(obj({ every: num({ min: 1 }) })),
  // Part 2, the fey-touched (engine rite `fey.ts`): lost a night, gifts at the door, bargains of
  // `count` goods, each once in `every` days; `taken` for a year and a day.
  lost: opt(obj({ every: num({ min: 1 }) })),
  gifts: opt(obj({ every: num({ min: 1 }) })),
  bargain: opt(obj({ every: num({ min: 1 }), count: num({ min: 1 }) })),
  taken: opt(bool()),
});
const stage = obj({
  id,
  bar: list(test),
  sign: text,
  hold: opt(num({ min: 1 })),
  feed: opt(
    obj({
      ...{ memory: opt(ref('memories')), event: opt(str()), actor: opt(count) },
      ...{ word: text, lack: opt(text) },
    }),
  ),
  acts: opt(acts),
  seen: opt(obj({ where: oneOf('tavern', 'home', 'any'), text, once: opt(bool()) })),
  teach: opt(ref('memories')),
  lies: opt(list(text)),
  byname: opt(text),
});

export const CALLINGS_SCHEMAS = {
  callings: obj({
    // Every `every` days at `hour` each calling with no living holder goes to the best who passes
    // its first stage's bar (by the measure of test `best`). Friends are colony `talkersOf`: told or heard a tale lately's.
    every: num({ min: 1 }),
    hour: num({ min: 0, max: 23 }),
    callings: list(
      obj({
        id,
        name: text,
        titles: opt(map(text, 'abilities')),
        kind: opt(oneOf('bright', 'dark')),
        quits: opt(oneOf('path')),
        // Stages: a bright calling reads the first; a dark path (6E) reads every one.
        stages: list(stage),
        best: count,
        push: obj({
          cool: opt(num({ min: 1 })),
          // 6U Slice 5: the hunter, the healer, the wanderer and the troublemaker.
          hunt: opt(obj({ more: count, spare: percent, word: str() })),
          tend: opt(percent),
          walk: opt(percent),
          stir: opt(num({ min: 1 })),
          told: opt(num({ min: 1 })),
          keep: opt(percent),
          apprentice: opt(percent),
          masterwork: opt(
            obj({
              events: map(ref('abilities')),
              names: list(text),
              quality: str(),
              pieces: map(text, 'abilities'),
            }),
          ),
          watch: opt(bool()),
          fade: opt(obj({ belief: str(), by: percent })),
        }),
        turns: opt(
          list(
            obj({
              ...testFields,
              or: opt(list(obj(testFields))),
              end: opt(str()),
              byname: opt(text),
              odds: opt(percent),
              stage: opt(count),
              fed: opt(bool()),
            }),
          ),
        ),
        // An ending's `breaks`: the memory about them everyone held that it takes away (6E Slice 4).
        ends: opt(
          map(
            obj({
              ...{ text, memory: opt(ref('memories')), byname: opt(text) },
              breaks: opt(ref('memories')),
              none: opt(text),
            }),
          ),
        ),
        known: opt(text),
        // P7 Slice 3: days with no feed before a step back, for this path (else dark.starve).
        starve: opt(num({ min: 1 })),
        // 6E Slice 5: what could end a dark path, for the person sheet (`{starve}`: dark.starve).
        endsIf: opt(text),
      }),
    ),
    // The dark paths' frame (6E, V-250 to V-253).
    dark: obj({
      // 6E Slice 5: how a path began (open.ts `how`), for the person sheet.
      began: obj({ history: text, luck: text, nudge: text }),
      // The paths the Strange ways law's page lists (6E Slice 5).
      strange: list(str()),
      // The player's map marks (6E Slice 5 part 2): their words, `{…}` filled by the worker.
      // P7 S9 part 3: the magic paths' signs (worker magicmarks.ts).
      marks: obj({
        ...{ camp: text, lights: text, stash: text, hoard: text, secret: text, known: text },
        ...{ grave: text, fey: text, offering: text, raised: text },
      }),
      luck: num({ min: 0, max: 100 }),
      // 6E balance: days a path opened by history or luck stays shut to anyone else.
      apart: count,
      hold: num({ min: 1 }),
      starve: num({ min: 1 }),
      known: percent,
      seen: num({ min: 1 }),
      rich: obj({ count: num({ min: 1 }), days: num({ min: 1 }) }),
      shamed: ref('memories'),
      snowHour: num({ min: 0, max: 23 }),
      letOff: text,
      believe: num({ min: 0 }),
      lied: obj({ caught: ref('memories'), about: ref('memories') }),
      // 6E Slice 2: the quack's cures and the miser's hoard robbed.
      cure: obj({
        days: num({ min: 1 }),
        trusted: num({ min: 1 }),
        shownUp: ref('memories'),
        what: list(text),
      }),
      robbedBy: ref('memories'),
      // 6E Slice 4: who moves out to a hermit's cell (engine cell) and where it goes: `past`
      // tiles beyond the town ring, `trees` within `near`, water within `water`, `apart` from
      // another cell; `wounds` drive apart as fresh losses of kin do; built in `minutes` of free time; a path ending `home` brings them back; `ways`
      // the Strange ways setting a founding people starts at, by its magic.
      cell: obj({
        traits: list(ref('traits')),
        misery: num({ min: 1 }),
        losses: list(ref('memories')),
        wounds: list(ref('memories')),
        ...{ past: count, trees: num({ min: 1 }), near: num({ min: 1 }), water: num({ min: 1 }) },
        ...{ apart: num({ min: 1 }), minutes: num({ min: 1 }) },
        ...{ home: text, ways: map(text) },
      }),
      // 6E Slice 4 part B: the prophet's prophecy (a kind from the memory behind the path, its
      // day `days` on, true if one of its `events` comes first), the tales that make a follower
      // and the rite every `rite` days; a strange misfortune (`after`: one of its causes is a
      // line of that type); an accusation (`share` per cent of the moot agreeing, a second
      // within `watch` days under Watch casting out); the schemer's gift memory.
      prophecy: obj({
        days: num({ min: 1 }),
        recall: num({ min: 1 }),
        kinds: list(
          obj({
            ...{ id, word: text, none: text, events: list(str()) },
            memories: opt(list(ref('memories'))),
          }),
        ),
        tales: list(str()),
        rite: num({ min: 1 }),
        folk: text,
        drawn: list(ref('traits')),
      }),
      misfortune: list(obj({ event: str(), word: text, after: opt(str()) })),
      accuse: obj({
        share: percent,
        watch: num({ min: 1 }),
        shunned: ref('memories'),
        kin: ref('memories'),
        act: text,
        roles: list(str()),
        outcomes: obj({ shun: text, watch: text, drive: text, again: text, none: text }),
        nobody: text,
      }),
      gift: ref('memories'),
      hunt: obj({
        season: num({ min: 1 }),
        days: num({ min: 1 }),
        tests: list(obj({ id, word: text, memory: ref('memories') })),
      }),
      trick: obj({
        path: str(),
        fail: percent,
        wise: num({ min: 1 }),
        claims: list(text),
        charms: list(text),
        failed: text,
      }),
      // P7 Slice 7 part 3, the weather-caller (engine rite `call.ts`): at power `strong` a rain or
      // the warm wind (`warm` degrees), under it a shower that eases a drought `ease` days or a
      // breath (`breath` degrees); `minutes` at the circle; a flood within `blame` days of a call
      // is laid at the caller's door. A call needs a drought `after` days old; memories `thanks` (a
      // called rain ended it), `bank` (a flood bank laid after a blame), `strained` (a weak call).
      sky: obj({
        ...{
          after: count,
          thanks: ref('memories'),
          bank: ref('memories'),
          strained: ref('memories'),
        },
        ...{ strong: num({ min: 1 }), ease: num({ min: 1 }), warm: num({ min: 1 }) },
        ...{ breath: num({ min: 1 }), minutes: num({ min: 1 }), blame: num({ min: 1 }) },
        words: obj({
          ...{ rain: text, shower: text, warm: text, breath: text, circle: text, harder: text },
          ...{ drought: text, frost: text },
        }),
      }),
      // Part 4, the hungry stone (engine rite `stone.ts`): offerings of the `pay` kind the store
      // holds most; a blessed row yields `row` per cent; the life asked is one the keeper holds a
      // `grudges` memory about, else an outsider.
      stone: obj({
        ...{ path: str(), hour: num({ min: 0, max: 23 }), pay: list(ref('items')) },
        row: num({ min: 100 }),
        grudges: list(ref('memories')),
        words: obj({ row: text, lamb: text, none: text, stone: text, thrown: text }),
      }),
      // P7 Slice 8, the necromancer (engine rite `dead.ts`, docs/THE_DEAD_AND_FEY.md).
      dead: obj({
        ...{ path: str(), schools: list(ref('schools')) },
        ...{ hour: num({ min: 0, max: 23 }), close: list(ref('memories')), grave: num({ min: 1 }) },
        ...{ beast: num({ min: 1 }), guard: num({ min: 1 }), near: num({ min: 1 }), ease: count },
        labour: obj({ hours: num({ min: 1 }), kind: ref('items') }),
        ...{ spoke: ref('memories'), dread: ref('memories'), kin: ref('memories') },
        ...{ act: text, book: ref('items'), beasts: list(str()) },
        words: obj({
          ...{ grave: text, cairn: text, robber: text, hidden: text, tale: text, none: text },
          ...{ beast: text, worker: text, guards: text, works: text, seen: text },
          ...{ filled: text, laid: text },
        }),
      }),
      // Part 2, the fey-touched (engine rite `fey.ts`, docs/THE_DEAD_AND_FEY.md).
      fey: obj({
        ...{ path: str(), schools: list(ref('schools')), places: map(text, 'schools') },
        ...{ near: num({ min: 1 }), alone: num({ min: 1 }), dusk: num({ min: 0, max: 23 }) },
        ...{ dawn: num({ min: 0, max: 23 }), season: num({ min: 1 }), hour: num({ max: 23 }) },
        ...{ finds: list(ref('items')), count: num({ min: 1 }), luck: num({ max: 100 }) },
        ...{ rot: list(ref('items')), pay: list(ref('items')), tier: ref('tiers') },
        ...{ away: num({ min: 1 }), never: num({ max: 100 }) },
        ...{ strange: ref('memories'), lucky: ref('memories'), back: ref('memories') },
        grief: ref('memories'),
        words: obj({
          ...{ hours: text, find: text, rot: text, woke: text, stronger: text },
          ...{ watched: text, alone: text, same: text },
        }),
      }),
    }),
  }),
};
