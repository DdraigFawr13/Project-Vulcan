// Shape of Vulcan's health file (src/content/data/health.json, P5.6, P5.8, V-114 to V-116): blood,
// body parts, wound severities and kinds, the accidents of risky work, healing, festering, lasting
// marks, care, the sickroom, mourning and burial. Chances are per cent unless named `per`.
import { bool, list, map, num, obj, oneOf, opt, ref, str } from './schema';
import { count, id, text, texts } from './schema-fields';

const pair = list(num({ min: 0, max: 100 }), 2);

export const HEALTH_SCHEMAS = {
  health: obj({
    // Blood runs 0 to `full`; under `faint` they cannot stand; a wound bleeding slow or fast drains
    // that much an hour; unwounded blood comes back `regain` an hour.
    blood: obj({ full: num({ min: 1 }), faint: count, slow: count, fast: count, regain: count }),
    parts: list(obj({ id, name: text, limb: opt(text) })),
    // `share` of accidents; `days` to heal in bed with daily dressing; `bleed` 0 none, 1 slow,
    // 2 fast; `down` means they cannot walk (any wound to a `downLimb` that bleeds does too);
    // `mortal` per cent bleed fast whatever is done; `fester` and `mark` [cared, uncared].
    severities: list(
      obj({
        id,
        name: text,
        share: count,
        days: num({ min: 1 }),
        bleed: num({ min: 0, max: 2 }),
        down: bool(),
        mortal: opt(count),
        fester: opt(pair),
        mark: opt(pair),
      }),
    ),
    // `name` ("broken {part}") and `a` ("a {severity} break to {their} {part}"); `minor` the
    // words for a wound that does not bleed (a light one: "a bruise to her arm").
    wounds: list(
      obj({ id, name: text, a: text, fester: opt(pair), minor: opt(obj({ name: text, a: text })) }),
    ),
    // Each hour of `work` (a person's job, `mine:<task>` for mining) carries `perHour` in
    // `chance.per`, times skilled ÷ (skilled + level), times `worn` per cent with a worn tool.
    // `where` names the place in lines ("the shaft"), `at` its word ("in", "at").
    accidents: list(
      obj({
        id,
        work: texts,
        perHour: count,
        wound: text,
        parts: texts,
        what: text,
        where: text,
        at: text,
      }),
    ),
    chance: obj({ per: num({ min: 1 }), skilled: num({ min: 1 }), worn: num({ min: 1 }) }),
    downLimb: text,
    upAt: num({ min: 0, max: 100 }),
    // Per cent of a healing day an hour counts for: abed and dressed (`bed`), abed but not
    // dressed within `dressEvery` hours (`undressed`), up and about (`up`), roughly bound only
    // (`rough`, times the rest).
    heal: obj({
      bed: count,
      undressed: count,
      up: count,
      rough: count,
      dressEvery: num({ min: 1 }),
    }),
    // Festering can start in a wound's first `days`; fever lasts `fever` days and kills `dies`.
    fester: obj({ days: num({ min: 1 }), fever: num({ min: 1 }), dies: count }),
    herbs: obj({ item: text, every: num({ min: 1 }), days: num({ min: 1 }), fester: count }),
    // Illnesses (P5.7, V-136): `catch` and `spread` in `sick.per`, `grave` and `dies` per cent,
    // `immune` days (-1 never again); `world` ones come only with strangers.
    ills: list(
      obj({
        id,
        name: text,
        a: text,
        catch: count,
        days: list(num({ min: 1 }), 2),
        shows: count,
        abed: bool(),
        grave: count,
        graveName: opt(text),
        dies: count,
        spread: count,
        immune: num({ min: -1 }),
        world: opt(bool()),
        mark: opt(text),
      }),
    ),
    sick: obj({
      per: num({ min: 1 }),
      coldHours: num({ min: 1 }),
      foulNear: count,
      // The illness a foul drink exposes to (an `ills` id).
      foulIll: text,
      warmLake: num({}),
      // The belief (tales `beliefs` id) that the warm lake sickens, and the strength that acts on it.
      lakeBelief: text,
      believe: num({ min: 1 }),
      shun: num({ min: 1 }),
      shunNear: count,
      night: count,
      draughtEvery: num({ min: 1 }),
      draught: num({ min: 1 }),
      skillCut: count,
      nurseCut: count,
      cutMost: count,
      shorten: count,
      shortenMost: count,
      fresh: num({ min: 1 }),
      turning: num({ min: 1 }),
      soap: obj({ ills: texts, cut: count }),
    }),
    // The herb garden (build/herbs.ts): `w` by `h` beds of part `bed`, laid out in a `sow` month
    // when the herb store ran dry for someone within `within` days.
    garden: obj({
      w: num({ min: 1 }),
      h: num({ min: 1 }),
      bed: text,
      sow: texts,
      within: num({ min: 1 }),
    }),
    kit: obj({
      tool: text,
      stitch: texts,
      set: texts,
      perSkill: count,
      hand: count,
      most: count,
    }),
    marks: list(
      obj({
        id,
        name: text,
        limb: opt(text),
        part: opt(text),
        effect: text,
        by: num({ min: 1, max: 100 }),
        text,
        ill: opt(text),
      }),
    ),
    // Binding and dressing minutes (shorter with the job's skill, `skilled` dial); a call is heard
    // `hear` tiles away on the same level; someone not home `missing` hours after work is looked for.
    care: obj({
      job: ref('jobs'),
      bind: num({ min: 1 }),
      dress: num({ min: 1 }),
      skilled: num({ min: 1 }),
      hear: count,
      missing: count,
    }),
    sickroom: obj({ hurt: num({ min: 1 }), beds: num({ min: 1 }) }),
    // The sick-house under the Sickness law (P6.5): its house size and beds.
    sickhouse: obj({ size: str(), beds: num({ min: 1 }) }),
    mourn: obj({
      close: ref('memories'),
      band: ref('memories'),
      burial: ref('memories'),
      saw: ref('memories'),
      near: count,
      unburied: count,
    }),
    burial: obj({
      w: num({ min: 1 }),
      h: num({ min: 1 }),
      minutes: num({ min: 1 }),
      marker: ref('items'),
      job: ref('jobs'),
      // 6E Slice 7 (V-327): the dead law; a pyre's and a cairn's stuff from the store (short of
      // it, the dead are buried); grave goods by the dead's faith (a tool of their trade, their
      // cloak and `bread` for the road, two of the store's goods, or nothing).
      law: str(),
      pyre: obj({ item: ref('items'), count: num({ min: 1 }) }),
      cairn: obj({ item: ref('items'), count: num({ min: 1 }) }),
      bread: ref('items'),
      goods: map(oneOf('tool', 'cloak', 'two', 'none'), 'faiths'),
    }),
    // The words the Health tab, the Work sheet's footnote and the grave, burial-ground and
    // sickroom pages read (P5.6, P5.8): sentences with
    // `{slots}` filled by the worker, never worked out on the page.
    words: map(text),
  }),
};
