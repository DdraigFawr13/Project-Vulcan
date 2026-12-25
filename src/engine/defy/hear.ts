// Crimes heard at the moot (6E Slice 2, V-256 q1 A, q6 A). Someone caught taking or brawling
// is charged (a `crime` row) and goes about as usual until the next moot: they may run, or do it
// again and be heard for both. When a moot has been held, each charged grown-up is heard under the
// law's setting then in force; one sentence a moot. It is carried out only by those at the moot
// who keep the law (grumbling or not): nobody willing, it is not done. Refusers there remember it
// as unfair. The hard sentences leave the punished a grudge naming who caught them and who
// carried it out; casting out leaves their grown kin one against the catcher. No child is
// charged.
import {
  list,
  today,
  type EntityRow,
  type LawDef,
  type LawSettingDef,
  type SentenceDef,
} from '../core/index.ts';
import { cameTo, mootsOf } from '../colony/index.ts';
import {
  addEntity,
  alive,
  kinOf,
  personOf,
  removeEntity,
  tableOf,
  ofPerson,
} from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { boutOf, isDown, openWounds, wound } from '../health/index.ts';
import { settingOf } from '../law/index.ts';
import { lawlessFold } from '../log/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { payFine, setAside } from './fine.ts';
import { hang, refusedRope } from './gallows.ts';
import { noteHeard } from './heard.ts';
import { stepDown } from './ladder.ts';
import { leave } from './leave.ts';
import { defyOf, leavingOf } from './tables.ts';

export type Law = { def: LawDef; s: LawSettingDef };

/** The law that hears `act` (the killing law for a killing, else the Punishment law), and its
 * setting in force. */
export function punishing(ctx: SystemContext, act = ''): Law | undefined {
  const k = ctx.content.defy.hear.killing;
  const def = ctx.content.laws.laws.find((d) =>
    k.acts.includes(act) ? d.id === k.law : d.id !== k.law && d.settings.some((s) => s.punish),
  );
  if (!def) return undefined;
  return { def, s: settingOf(ctx.world, ctx.content, def.id) };
}

/** Whether `p`, caught now for `act`, will be heard at the moot: a grown-up, under a setting
 * that punishes. */
export function willBeHeard(ctx: SystemContext, p: EntityRow, act = ''): boolean {
  return !!punishing(ctx, act)?.s.punish && grown(ctx.world, ctx.content, p);
}

/** `p`, caught at line `caught` doing `act` (the act's own line `deed`), seen by `saw` (the
 * first is who caught them), waits to be heard; `victim` the one struck (0 for none) and `count`
 * what was taken. */
export function charge(
  ctx: SystemContext,
  p: EntityRow,
  act: string,
  lines: { caught: number; deed: number },
  saw: readonly EntityRow[],
  more: { victim?: number; count?: number } = {},
): void {
  // An outlaw in the woods (6E Slice 3) is heard too, in their absence.
  const here = p['status'] === 'alive' || p['status'] === 'outlaw';
  if (!willBeHeard(ctx, p, act) || !here || leavingOf(ctx.world, p.id)) return;
  addEntity(ctx.world, 'crime', {
    ...{ person: p.id, act, line: lines.caught, deed: lines.deed, day: today(ctx.world) },
    ...{ saw: saw.map((q) => q.id), victim: more.victim ?? 0, count: more.count ?? 0 },
  });
}

const hurt = (ctx: SystemContext, id: number): boolean =>
  isDown(ctx.world, id) ||
  !!boutOf(ctx.world, id) ||
  openWounds(ctx.world, id).some((w) => w['severity'] !== 'light');

/** Who at the moot keeps `law` (obeys or grumbles), and who refuses it. */
function answersAt(ctx: SystemContext, law: string, came: readonly number[], p: EntityRow) {
  const { world, content } = ctx;
  const keep: EntityRow[] = [];
  const refuse: EntityRow[] = [];
  for (const id of came) {
    const q = personOf(world, id);
    if (!q || q.id === p.id || q['status'] !== 'alive' || !grown(world, content, q)) continue;
    if (leavingOf(world, id)) continue;
    const a = ofPerson(world, 'answer', id).find((r) => r['law'] === law);
    (a?.['answer'] === 'refuses' ? refuse : keep).push(q);
  }
  return { keep: keep.sort((a, b) => a.id - b.id), refuse: refuse.sort((a, b) => a.id - b.id) };
}

/** What the crimes were, in words: "taking from the store and brawling". */
const didOf = (ctx: SystemContext, rows: readonly EntityRow[]): string =>
  list([...new Set(rows.map((r) => ctx.content.defy.hear.did[r['act'] as string] ?? 'a wrong'))]);

/** The one who caught them (the first who saw the first crime), if still here and grown. */
function catcherOf(ctx: SystemContext, rows: readonly EntityRow[], p: EntityRow) {
  const id = (rows[0]?.['saw'] as number[] | undefined)?.[0] ?? 0;
  const q = personOf(ctx.world, id);
  return q && q.id !== p.id && q['status'] === 'alive' && grown(ctx.world, ctx.content, q)
    ? q
    : undefined;
}

/** Cast out now for `act`; their grown kin hold it against the one who caught them. */
export function castOut(
  ctx: SystemContext,
  p: EntityRow,
  [kin, catcher]: [string | undefined, EntityRow | undefined],
  line: number,
  act: string,
) {
  const { world, content } = ctx;
  leave(ctx, p, undefined, {}, line, act);
  if (!kin || !catcher) return;
  for (const q of alive(world))
    if (q.id !== catcher.id && kinOf(world, q, p.id) && grown(world, content, q))
      addMemory(ctx, q.id, kin, line, catcher.id);
}

/** The sentence's own work on `p`, and the grudges it leaves. */
function carryOut(
  ctx: SystemContext,
  p: EntityRow,
  rows: EntityRow[],
  [kind, by]: [string, EntityRow[]],
  line: number,
) {
  const { world, content } = ctx;
  const sentence = content.defy.punish[kind]!;
  const catcher = catcherOf(ctx, rows, p);
  if (sentence.leave) {
    castOut(ctx, p, [sentence.kin, catcher], line, rows[0]?.['act'] as string);
    return;
  }
  if (sentence.hang) {
    hang(ctx, p, sentence, catcher, line);
    return;
  }
  if (sentence.day)
    addEntity(world, 'sentence', { person: p.id, kind, day: today(world) + 1, line });
  const row = defyOf(world, p.id);
  if (row && (row['step'] as number) > 0) stepDown(ctx, p, row);
  if (sentence.flog)
    wound(
      ctx,
      p,
      { ...sentence.flog, severity: 'light', where: 'green', place: 'on' },
      [line],
      false,
    );
  if (sentence.brand) addEntity(world, 'branded', { person: p.id, kind, line });
  if (sentence.memory) addMemory(ctx, p.id, sentence.memory, line);
  if (sentence.grudge && catcher) addMemory(ctx, p.id, sentence.grudge, line, catcher.id);
  for (const q of sentence.carried ? by : []) addMemory(ctx, p.id, sentence.carried!, line, q.id);
}

/** Whether `p` cannot be heard (true, with a line where it says so): gone or going (fled), dead,
 * no sentence, or out in the woods (6E Slice 3) for any sentence but casting out. */
function absent(
  ctx: SystemContext,
  p: EntityRow,
  [causes, did, law]: [number[], string, string],
  sentence: SentenceDef | undefined,
): boolean {
  const data = { name: p['name'] as string, did, law };
  if (leavingOf(ctx.world, p.id) || p['status'] === 'gone') {
    const told = { ...data, fold: lawlessFold(ctx.world) };
    const line = ctx.emit('defy.fled', { causes, actors: [p.id], data: told });
    noteHeard(ctx, law, 'fled', line);
    return true;
  }
  if (p['status'] !== 'alive' && p['status'] !== 'outlaw') return true;
  if (!sentence) return true;
  if (p['status'] === 'outlaw' && !sentence.leave) {
    noteHeard(ctx, law, 'woods', ctx.emit('defy.inWoods', { causes, actors: [p.id], data }));
    return true;
  }
  return false;
}

/** The sentence in words, a fine paid as it is said; `short` when it was not paid in full. */
function sentenceText(ctx: SystemContext, p: EntityRow, rows: EntityRow[], sentence: SentenceDef) {
  if (!sentence.fine) return { text: sentence.text, short: false };
  const fine = payFine(ctx, p, rows, sentence.debt);
  return { text: sentence.text.replace('{fine}', fine.words), short: fine.short };
}

/** `p` heard on `rows` at moot `m`. */
function hearOne(ctx: SystemContext, p: EntityRow, rows: EntityRow[], m: EntityRow): boolean {
  const { world, content } = ctx;
  const law = punishing(ctx, rows[0]?.['act'] as string);
  const did = didOf(ctx, rows);
  const causes = [...rows.map((r) => r['line'] as number), m['line'] as number];
  const sentence = law?.s.punish ? content.defy.punish[law.s.punish] : undefined;
  if (absent(ctx, p, [causes, did, law?.def.id ?? ''], sentence)) return true;
  if (!law || !sentence) return true;
  // A flogging waits until they are whole again (DARK_PATHS spec defaults).
  if (sentence.flog && hurt(ctx, p.id)) return false;
  const set = tableOf(world, 'law').find((r) => r['law'] === law.def.id)?.['line'] as number;
  const { keep, refuse } = answersAt(ctx, law.def.id, cameTo(m), p);
  const took = rows.some((r) => r['act'] === 'took' || r['act'] === 'hid' || r['act'] === 'robbed')
    ? 1
    : 0;
  const words = { name: p['name'] as string, did, days: law.s.days, took, law: law.def.id };
  const data = { ...words, fold: lawlessFold(world) };
  if (set > 0) causes.push(set);
  if (!keep.length) {
    const actors = [p.id, ...refuse.map((q) => q.id)];
    noteHeard(ctx, law.def.id, 'undone', ctx.emit('defy.unpunished', { causes, actors, data }));
    return true;
  }
  if (sentence.hang && refusedRope(ctx, p, [keep, refuse], causes, catcherOf(ctx, rows, p)))
    return true;
  const by = keep.slice(0, content.defy.hear.named);
  const { text, short } = sentenceText(ctx, p, rows, sentence);
  const line = ctx.emit('defy.punished', {
    causes,
    actors: [p.id, ...by.map((q) => q.id)],
    data: {
      ...data,
      sentence: text,
      heard: `Heard at the moot for ${did}, `,
      by: `; ${list(by.map((q) => q['name'] as string))} saw it done`,
    },
  });
  noteHeard(ctx, law.def.id, 'done', line);
  carryOut(ctx, p, rows, [law.s.punish!, by], line);
  if (!short) setAside(ctx, p, rows, line);
  for (const q of refuse) addMemory(ctx, q.id, content.defy.memories['unfair']!, line, p.id);
  return true;
}

/** Each hour: a moot held since the last heard hears every charge waiting. */
export function hearCrimes(ctx: SystemContext): void {
  const { world, state } = ctx;
  const m = mootsOf(world)
    .filter((x) => x['kind'] === 'moot' && x['state'] === 'held' && (x['line'] as number) > 0)
    .at(-1);
  if (!m || (m['at'] as number) <= (state['heard'] ?? -1)) return;
  state['heard'] = m['at'] as number;
  // Nobody came: the charges wait for a moot with people at it.
  if (!cameTo(m).length) return;
  // Only charges older than the moot's own line: one caught as it sat waits for the next.
  const crimes = tableOf(world, 'crime').filter(
    (r) => (r['line'] as number) < (m['line'] as number),
  );
  const people = [...new Set(crimes.map((r) => r['person'] as number))].sort((a, b) => a - b);
  for (const id of people) {
    const all = crimes.filter((r) => r['person'] === id).sort((a, b) => a.id - b.id);
    // One sentence a moot, the hardest: a killing is heard first, the rest wait.
    const acts = ctx.content.defy.hear.killing.acts;
    const killings = all.filter((r) => acts.includes(r['act'] as string));
    const rows = killings.length ? killings : all;
    const p = personOf(world, id);
    if (!p || hearOne(ctx, p, rows, m)) for (const r of rows) removeEntity(world, 'crime', r.id);
  }
}
