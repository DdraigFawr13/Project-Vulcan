// A calling's bar (6B Bundle 6, V-189 q8 and q9): each test of a stage measures one thing about a
// person (callings.json `test`), passes or not, and says it in words for the line. Tallies of
// ledger lines (`lines` tests) are kept in the system's state by `tally.ts`.
import type { CallingTest, EngineContent, EntityRow, WorldState } from '../core/index.ts';
import { lower, TICKS_PER_DAY } from '../core/index.ts';
import { hardTimes, talkersOf, trustOf } from '../colony/index.ts';
import { robbable } from '../build/index.ts';
import { itemsOf } from '../goods/index.ts';
import {
  alive,
  cellOf,
  kinOf,
  personName,
  personOf,
  pushers,
  tableOf as rows,
} from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { boutOf } from '../health/index.ts';
import { lawRow, settingOf } from '../law/index.ts';
import { heldMemoriesOf, memoriesOf } from '../needs/index.ts';
import { ambitionsOf, rolesOf } from '../self/index.ts';
import { linesTest, pathTest, walkedTest } from './bright.ts';
import { giftedTest, stationTest } from './gifted.ts';

export interface Measure {
  pass: boolean;
  /** The measure the calling's `best` test ranks by. */
  score: number;
  word: string;
  /** The trade skill it speaks of, if any, and a line behind it (0 for none). */
  skill: string;
  cite: number;
  /** 6E: whom a `memory` test's memory is about (0 for none). */
  about?: number;
}

const skillName = (content: EngineContent, id: string): string =>
  lower(content.abilities.find((a) => a.id === id)?.name ?? id);

/** The grown and living, most trusted first (ties to the lower id). */
export function byTrust(
  world: WorldState,
  content: EngineContent,
): { id: number; trust: number }[] {
  return alive(world)
    .filter((q) => grown(world, content, q))
    .map((q) => ({ id: q.id, trust: trustOf(world, content, q).trust }))
    .sort((a, b) => b.trust - a.trust || a.id - b.id);
}

interface Seen {
  world: WorldState;
  content: EngineContent;
  state: Record<string, number>;
  trust: { id: number; trust: number }[];
}

const fill = (word: string, n: number | string, of = 0, skill = ''): string =>
  word.replace('{n}', String(n)).replace('{of}', String(of)).replace('{skill}', skill);

function traitTest(s: Seen, p: EntityRow, t: CallingTest): Measure {
  const held = rows(s.world, 'trait')
    .filter((r) => r['person'] === p.id)
    .map((r) => r['trait'] as string);
  const any = t.any?.find((id) => held.includes(id));
  const pass = (!t.any || !!any) && !t.none?.some((id) => held.includes(id));
  const name = lower(s.content.traits.find((d) => d.id === any)?.name ?? '');
  return { pass, score: pass ? 1 : 0, word: fill(t.word, name), skill: '', cite: 0 };
}

function friendsTest(s: Seen, p: EntityRow, t: CallingTest): Measure {
  const others = alive(s.world).filter((q) => q.id !== p.id);
  const n = talkersOf(s.world, s.content, p).length;
  const pass = others.length > 0 && n * 100 >= (t.share ?? 0) * others.length;
  return { pass, score: n, word: fill(t.word, n, others.length), skill: '', cite: 0 };
}

function skillTest(s: Seen, p: EntityRow, t: CallingTest): Measure {
  const best = rows(s.world, 'skill')
    .filter((r) => r['person'] === p.id && t.skills?.includes(r['skill'] as string))
    .sort((a, b) => (b['level'] as number) - (a['level'] as number) || a.id - b.id)[0];
  const level = (best?.['level'] as number) ?? 0;
  const skill = (best?.['skill'] as string) ?? '';
  const word = fill(t.word, level, 0, skillName(s.content, skill));
  return { pass: level >= (t.from ?? 0), score: level, word, skill, cite: 0 };
}

function ambitionTest(s: Seen, p: EntityRow, t: CallingTest): Measure {
  const a = ambitionsOf(s.world, p.id).findLast((r) => r['ambition'] === t.id && r['done']);
  const pass = !!a;
  const skill = pass ? (a['skill'] as string) : '';
  const level = rows(s.world, 'skill').find((r) => r['person'] === p.id && r['skill'] === skill);
  const score = (level?.['level'] as number) ?? 0;
  // With `from`, the ambition's skill must stand there too (the masterwork path, V-207).
  const ok = pass && score >= (t.from ?? 0);
  const word = fill(t.word, score, 0, skillName(s.content, skill));
  return { pass: ok, score, word, skill, cite: ok ? (a!['line'] as number) : 0 };
}

/** The memory a `memory` test reads: held (or only `fresh`), about close kin with `kin`, newest. */
function memoryFor(s: Seen, p: EntityRow, t: CallingTest): EntityRow | undefined {
  const held = t.fresh ? memoriesOf(s.world, p.id) : heldMemoriesOf(s.world, p.id);
  return held
    .filter((m) => m['memory'] === t.id && (!t.kin || kinOf(s.world, p, m['about'] as number)))
    .filter((m) => (m['weight'] as number) >= (t.from ?? 0))
    .sort((a, b) => (b['line'] as number) - (a['line'] as number))[0];
}
function heldTest(s: Seen, p: EntityRow, t: CallingTest): Measure {
  const row =
    t.test === 'memory'
      ? memoryFor(s, p, t)
      : rolesOf(s.world, p.id).find((r) => r['role'] === t.id);
  const cite = (row?.['line'] as number) ?? 0;
  const word = t.word.replace('{about}', personName(s.world, row?.['about'], 'someone'));
  const about = (row?.['about'] as number) ?? 0;
  return { pass: !!row, score: row ? 1 : 0, word, skill: '', cite, about };
}
/** 6E: a tavern pouring ale (a ready cask), its name the measure's word. */
function tavernTest(s: Seen, t: CallingTest): Measure {
  const tavern = rows(s.world, 'tavern').find((r) => r['name']);
  const pours = rows(s.world, 'keg').some(
    (k) => (k['cups'] as number) > 0 && (k['ready'] as number) <= s.world.tick,
  );
  const name = (tavern?.['name'] as string) ?? 'the tavern';
  return { pass: !!tavern && pours, score: 1, word: fill(t.word, name), skill: '', cite: 0 };
}
/** P7 Slice 3: teaches a pupil in the gift now (gift's `giftbond` rows, read as data); no cite,
 * so a turn waits its hold. */
function pupilTest(s: Seen, p: EntityRow, t: CallingTest): Measure {
  const b = rows(s.world, 'giftbond').find((r) => r['teacher'] === p.id && !r['ended']);
  const word = t.word.replace('{about}', personName(s.world, b?.['pupil'], 'a pupil'));
  return { pass: !!b, score: b ? 1 : 0, word, skill: '', cite: 0 };
}
/** 6E: a friend (colony `talkersOf`) holds a calling that cools grievances (the peacemaker). */
function befriendedTest(s: Seen, p: EntityRow, t: CallingTest): Measure {
  const friends = new Set(talkersOf(s.world, s.content, p));
  const by = pushers(s.world, s.content).find((h) => h.push.cool && friends.has(h.person.id));
  const word = t.word.replace('{about}', (by?.person['name'] as string) ?? '');
  return { pass: !!by, score: by ? 1 : 0, word, skill: '', cite: 0 };
}
/** 6E: days in low spirits (defy `misery`) or takes nobody caught (the dark system's tally). */
/** A dark count and the line behind it: misery, takes unseen, 6E Slice 7's graves with goods
 * (build `robbable`, the newest burial cited) and things owned, not worn and not food (the
 * grave-robber's). */
function darkCounted(s: Seen, p: EntityRow, t: CallingTest): [number, number] {
  if (t.test === 'misery')
    return [
      (rows(s.world, 'defy').find((r) => r['person'] === p.id)?.['misery'] as number) ?? 0,
      0,
    ];
  if (t.test === 'graves') {
    const g = robbable(s.world);
    return [g.length, g.reduce((n, r) => Math.max(n, r['buried'] as number), 0)];
  }
  if (t.test === 'owns')
    return [
      itemsOf(s.world).filter(
        (i) =>
          i['owner'] === p.id &&
          i['state'] !== 'worn' &&
          !((s.content.life.eat[i['kind'] as string] ?? 0) > 0),
      ).length,
      0,
    ];
  return [s.state[`unseen#${p.id}`] ?? 0, s.state[`unseen#${p.id}!`] ?? 0];
}

function darkCount(s: Seen, p: EntityRow, t: CallingTest): Measure {
  const [n, cite] = darkCounted(s, p, t);
  return { pass: n >= (t.from ?? 0), score: n, word: fill(t.word, n), skill: '', cite };
}

function countTest(s: Seen, p: EntityRow, t: CallingTest): Measure {
  if (t.test === 'lines') return linesTest(s, p, t);
  const { n, last } =
    t.test === 'tales'
      ? { n: rows(s.world, 'tale').filter((r) => r['person'] === p.id).length, last: 0 }
      : { n: (p[t.attr ?? ''] as number) ?? 0, last: 0 };
  return { pass: n >= (t.from ?? 0), score: n, word: fill(t.word, n), skill: '', cite: last };
}

function trustedTest(s: Seen, p: EntityRow, t: CallingTest): Measure {
  const rank = s.trust.findIndex((x) => x.id === p.id);
  const pass = rank >= 0 && rank < (t.top ?? 1);
  return { pass, score: s.trust[rank]?.trust ?? 0, word: t.word, skill: '', cite: 0 };
}

/** 6E: among the `top` grown-ups who have told the most tales (the `tale.told` tally). */
function talkerTest(s: Seen, p: EntityRow, t: CallingTest): Measure {
  const told = (id: number) => s.state[`tale.told@0#${id}`] ?? 0;
  const rank = alive(s.world)
    .filter((q) => grown(s.world, s.content, q))
    .sort((a, b) => told(b.id) - told(a.id) || a.id - b.id)
    .findIndex((q) => q.id === p.id);
  const pass = rank >= 0 && rank < (t.top ?? 1) && told(p.id) > 0;
  return { pass, score: told(p.id), word: fill(t.word, told(p.id)), skill: '', cite: 0 };
}
/** 6E Slice 2: a lean season (colony `hardTimes`), or others sick of an illness (`kin` only). */
function hardTest(s: Seen, p: EntityRow, t: CallingTest): Measure {
  if (t.test === 'lean') {
    const pass = hardTimes(s.world, s.content);
    return { pass, score: pass ? 1 : 0, word: t.word, skill: '', cite: 0 };
  }
  const sick = alive(s.world)
    .filter((q) => q.id !== p.id && (!t.kin || kinOf(s.world, p, q.id)))
    .map((q) => boutOf(s.world, q.id))
    .filter((b): b is EntityRow => !!b && b['state'] === 'sick');
  const n = sick.length;
  const cite = Math.max(0, ...sick.map((b) => (b['line'] as number) ?? 0));
  return { pass: n >= (t.from ?? 1), score: n, word: fill(t.word, n), skill: '', cite };
}
/** 6E Slice 2: grown-ups holding a fresh memory `id` about `p` (the bully's cowed). */
function fearedTest(s: Seen, p: EntityRow, t: CallingTest): Measure {
  const held = alive(s.world)
    .filter((q) => q.id !== p.id && grown(s.world, s.content, q))
    .map((q) => memoriesOf(s.world, q.id).find((m) => m['memory'] === t.id && m['about'] === p.id))
    .filter((m): m is EntityRow => !!m);
  const n = held.length;
  const cite = Math.max(0, ...held.map((m) => (m['line'] as number) ?? 0));
  return { pass: n >= (t.from ?? 1), score: n, word: fill(t.word, n), skill: '', cite };
}
/** 6E Slice 4: lives in their built cell (engine cell); the measure's word is where. */
function cellTest(s: Seen, p: EntityRow, t: CallingTest): Measure {
  const c = cellOf(s.world, p.id);
  const pass = !!c?.['built'];
  const word = fill(t.word, (c?.['where'] as string) ?? '');
  return { pass, score: pass ? 1 : 0, word, skill: '', cite: pass ? (c['built'] as number) : 0 };
}
/** 6E Slice 4 part B: a held memory at weight `from` or more, the newest; the word's {n} says it. */
function scarTest(s: Seen, p: EntityRow, t: CallingTest): Measure {
  const m = heldMemoriesOf(s.world, p.id)
    .filter((x) => (x['weight'] as number) >= (t.from ?? 1))
    .sort((a, b) => (b['line'] as number) - (a['line'] as number))[0];
  const text = s.content.memories.find((d) => d.id === m?.['memory'])?.text ?? '';
  const said = lower(text.replace('{about}', personName(s.world, m?.['about'], 'someone')));
  const cite = (m?.['line'] as number) ?? 0;
  const about = (m?.['about'] as number) ?? 0;
  return { pass: !!m, score: m ? 1 : 0, word: fill(t.word, said), skill: '', cite, about };
}

/** 6E Slice 4 part B: the grown who follow `p`, holding a tale of theirs (callings.json
 * `dark.prophecy.tales`) at `dark.believe` or worse, and devout or gloomy, kin or a friend. */
export function followersOf(world: WorldState, content: EngineContent, p: EntityRow): EntityRow[] {
  const d = content.callings.dark;
  const stories = new Set(
    rows(world, 'story')
      .filter((x) => x['about'] === p.id && d.prophecy.tales.includes(x['tale'] as string))
      .map((x) => x.id),
  );
  const friends = new Set(talkersOf(world, content, p));
  const drawn = new Set(d.prophecy.drawn);
  const leans = (q: EntityRow) =>
    kinOf(world, q, p.id) ||
    friends.has(q.id) ||
    rows(world, 'trait').some((r) => r['person'] === q.id && drawn.has(r['trait'] as string));
  return alive(world).filter(
    (q) =>
      q.id !== p.id &&
      grown(world, content, q) &&
      leans(q) &&
      rows(world, 'tale').some(
        (x) =>
          x['person'] === q.id &&
          stories.has(x['story'] as number) &&
          (x['level'] as number) >= d.believe,
      ),
  );
}

/** 6E Slice 4 part B: followers, their people's magic, or a strange misfortune lately (the dark
 * system's `misfortune` tally: the line, its tick and its kind). */
function faithTest(s: Seen, p: EntityRow, t: CallingTest): Measure {
  if (t.test === 'scar') return scarTest(s, p, t);
  if (t.test === 'followers') {
    const n = followersOf(s.world, s.content, p).length;
    return { pass: n >= (t.from ?? 1), score: n, word: fill(t.word, n), skill: '', cite: 0 };
  }
  if (t.test === 'magic') {
    const magic = s.content.cultures.find((c) => c.id === p['culture'])?.magic ?? '';
    const pass = !!magic && magic === t.id;
    return { pass, score: pass ? 1 : 0, word: fill(t.word, magic), skill: '', cite: 0 };
  }
  const at = s.state['misfortune@'] ?? -Infinity;
  const pass = s.world.tick - at < (t.from ?? 1) * TICKS_PER_DAY;
  const what = s.content.callings.dark.misfortune[s.state['misfortune#'] ?? 0]?.word ?? '';
  const cite = pass ? (s.state['misfortune'] ?? 0) : 0;
  return { pass, score: pass ? 1 : 0, word: fill(t.word, what), skill: '', cite };
}

/** P7 Slice 4: `p` holds a tale of a living Gifted's spell or sign (gift.json `sheet.tales`) heard
 * in `from` days, naming them; `kin`, one about `p` held by another (their own gift seen). */
function giftSeenTest(s: Seen, p: EntityRow, t: CallingTest): Measure {
  const tales = new Set(s.content.gift.sheet.tales);
  const day = Math.floor(s.world.tick / TICKS_PER_DAY);
  const stories = new Map(
    rows(s.world, 'story')
      .filter((x) => tales.has(x['tale'] as string) && (x['about'] === p.id) === !!t.kin)
      .map((x) => [x.id, x]),
  );
  const held = rows(s.world, 'tale')
    .filter((r) => stories.has(r['story'] as number) && (r['person'] === p.id) !== !!t.kin)
    .filter((r) => day - (r['heard'] as number) <= (t.from ?? 0))
    .map((r) => stories.get(r['story'] as number)!)
    .filter((x) => t.kin || personOf(s.world, x['about'])?.['status'] === 'alive')
    .sort((a, b) => (b['event'] as number) - (a['event'] as number));
  const top = held[0];
  const who = top ? personName(s.world, top['about'] as number) : '';
  return {
    pass: !!top,
    score: held.length,
    word: fill(t.word, who),
    skill: '',
    cite: (top?.['event'] as number) ?? 0,
  };
}

/** P7 Slice 4: law `id` stands at setting `event`. */
function lawTest(s: Seen, t: CallingTest): Measure {
  const pass = settingOf(s.world, s.content, t.id ?? '').id === t.event;
  const cite = pass ? ((lawRow(s.world, t.id ?? '')?.['line'] as number) ?? 0) : 0;
  return { pass, score: pass ? 1 : 0, word: t.word, skill: '', cite };
}

/** 6E's tests (dark paths). */
function darkTest(s: Seen, p: EntityRow, t: CallingTest): Measure {
  if (FAITH.has(t.test)) return faithTest(s, p, t);
  if (t.test === 'cell') return cellTest(s, p, t);
  if (t.test === 'feared') return fearedTest(s, p, t);
  if (t.test === 'lean' || t.test === 'sick') return hardTest(s, p, t);
  if (t.test === 'tavern') return tavernTest(s, t);
  if (t.test === 'pupil') return pupilTest(s, p, t);
  if (t.test === 'befriended') return befriendedTest(s, p, t);
  if (t.test === 'talker') return talkerTest(s, p, t);
  if (t.test === 'giftseen') return giftSeenTest(s, p, t);
  if (t.test === 'law') return lawTest(s, t);
  if (t.test === 'gifted') return giftedTest(s.world, s.content, p, t);
  if (t.test === 'station') return stationTest(s.world, t);
  return darkCount(s, p, t);
}
/** One test of `p`; a `not` test passes when the test fails. */
export function measure(s: Seen, p: EntityRow, t: CallingTest): Measure {
  const m = measureOne(s, p, t);
  return t.not ? { ...m, pass: !m.pass, cite: 0 } : m;
}
const FAITH = new Set(['scar', 'followers', 'magic', 'misfortune']);
const DARK = new Set([
  ...FAITH,
  'tavern',
  'pupil',
  'befriended',
  'misery',
  'unseen',
  'talker',
  'lean',
  'sick',
  'feared',
  'cell',
  'graves',
  'owns',
  'giftseen',
  'law',
  'gifted',
  'station',
]);
function measureOne(s: Seen, p: EntityRow, t: CallingTest): Measure {
  if (DARK.has(t.test)) return darkTest(s, p, t);
  switch (t.test) {
    case 'trait':
      return traitTest(s, p, t);
    case 'trusted':
      return trustedTest(s, p, t);
    case 'friends':
      return friendsTest(s, p, t);
    case 'skill':
      return skillTest(s, p, t);
    case 'ambition':
      return ambitionTest(s, p, t);
    case 'memory':
    case 'role':
      return heldTest(s, p, t);
    case 'walked':
      return walkedTest(s, p, t);
    case 'path':
      return pathTest(s, p, t);
    case 'either': {
      const all = (t.or ?? []).map((o) => measure(s, p, o));
      return (
        all.find((m) => m.pass) ?? all[0] ?? { pass: false, score: 0, word: '', skill: '', cite: 0 }
      );
    }
    default:
      return countTest(s, p, t);
  }
}

export type { Seen };
