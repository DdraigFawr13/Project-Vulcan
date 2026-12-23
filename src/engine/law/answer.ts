// The band's answers to a law (P4.8, V-091): worked out for everyone when its setting changes,
// and again for someone when a memory that weighs on it is added. Obeys keeps the law's hours;
// grumbles keeps them and remembers it once done; refuses keeps the customary hours.
import { list, TICKS_PER_DAY, type EntityRow, type LawSettingDef } from '../core/index.ts';
import { addEntity, removeEntity, type Schemas, alive } from '../entity/index.ts';
import { foldOf } from '../log/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { lawDef, lawRow, settingOf } from './hours.ts';
import { shareOf } from './share.ts';
import { spiritsMoved, weigh, type Weighed } from './weigh.ts';

export const LAW_TABLES: Schemas = {
  /** A law whose setting was changed: its setting id, the line that set it and when. */
  law: { law: 'text', setting: 'text', line: 'event', changed: 'int' },
  /** A person's answer to a law: obeys, grumbles or refuses, the willingness behind it, what
   * weighed for and against (words joined by `|`), the memory lines that weighed (`cites`), their
   * signature (`mems`), the line where they last answered and the tick they last changed it. */
  answer: {
    person: 'entity',
    law: 'text',
    answer: 'text',
    will: 'int',
    pro: 'text',
    con: 'text',
    cites: 'events',
    mems: 'text',
    line: 'event',
    at: 'int',
    /** The Rations law (P6.5): food worth left of their share, filled each midnight, and the tick
     * a refuser last took a full plate in a line (rations.ts). */
    left: 'int',
    flouted: 'int',
    /** The setting this person's refusal was last told for (V-391): told once until it changes. */
    told: 'text',
  },
};

export const answersOf = (ctx: SystemContext, law: string): EntityRow[] =>
  (ctx.world.entities['answer'] ?? []).filter((a) => a['law'] === law);

/** Refusals not told yet (V-391), folded into one `law.refused` line for the people in `told`,
 * citing each one's answer line. */
function tellRefused(ctx: SystemContext, s: LawSettingDef, told: Told[]): void {
  if (!told.length) return;
  ctx.emit('law.refused', {
    causes: told.map((t) => t.line),
    actors: told.map((t) => t.person),
    data: {
      names: list(told.map((t) => t.name)),
      what: s.against ?? s.days,
      fold: foldOf(ctx, 'refused'),
    },
  });
}

/** A weighing about to be told; `split` when it settles a split over one stranger. */
type Answering = Weighed & { split?: true };

/** What an answer line gives as its grounds (V-402): only what weighed its way, for keeping the law
 * or against it, with the lines behind it; what is new since their last answer (`row`) first. The
 * other side is on their answer row, which the Laws sheet shows under its own heading. A split's answer
 * (`answerNow`) gives both: what spoke for a stranger speaks against a law that turned them away. */
function grounds(w: Answering, row: EntityRow | undefined): { reasons: string; cites: number[] } {
  if (w.split)
    return {
      reasons: [...w.against, ...w.for].slice(0, 3).join(', ') || 'no more to it',
      cites: w.cites,
    };
  const keeps = w.answer === 'obeys';
  const words = keeps ? w.for : w.against;
  const cites = keeps ? w.citesFor : w.citesAgainst;
  const split = (side: string) => ((row?.[side] as string | undefined) ?? '').split('|');
  const before = split(keeps ? 'pro' : 'con');
  const fresh = row ? words.filter((r) => !before.includes(r)) : [];
  // Nothing new on that side: a change of spirits may be what turned them.
  const moved = row
    ? spiritsMoved([...split('pro'), ...split('con')], [...w.for, ...w.against])
    : 0;
  if (!fresh.length && (keeps ? moved > 0 : moved < 0))
    fresh.push(`in ${keeps ? 'better' : 'lower'} spirits than before`);
  const said = [...new Set([...fresh, ...words])].slice(0, 3).join(', ');
  return { reasons: said || (keeps ? 'no more to it' : 'it asks too much'), cites };
}

interface Told {
  person: number;
  name: string;
  line: number;
}

/** Writes `p`'s answer line and row; a grumbler remembers it. A refusal of a setting not told for
 * this person since the law last changed (`told`, kept across a fresh answer) is returned. */
function record(
  ctx: SystemContext,
  law: string,
  s: LawSettingDef,
  p: EntityRow,
  w: Answering,
  causes: number[],
  row: EntityRow | undefined,
  told = (row?.['told'] as string | undefined) ?? '',
): Told | undefined {
  const fresh = w.answer === 'refuses' && told !== s.id;
  const { reasons, cites } = grounds(w, row);
  const line = ctx.emit('law.answered', {
    causes: [...new Set([...causes, ...cites])],
    actors: [p.id],
    data: {
      name: p['name'] as string,
      now: row ? 'now ' : '',
      verb: ctx.content.laws.words[w.answer],
      answer: w.answer,
      days: s.against ?? s.days,
      reasons,
    },
  });
  const fields = {
    answer: w.answer,
    will: w.will,
    pro: w.for.join('|'),
    con: w.against.join('|'),
    cites: w.cites,
    mems: w.mems,
    line,
    told: fresh ? s.id : told,
  };
  if (row) Object.assign(row, fields, { at: ctx.world.tick });
  else
    addEntity(ctx.world, 'answer', {
      person: p.id,
      law,
      ...fields,
      // A first answer settles too, so one sighting the same day can't turn it (6A review).
      at: ctx.world.tick,
      left: shareOf(ctx, s),
      flouted: -1,
    });
  if (w.answer === 'grumbles' && s.grumbled && !lived(s)) addMemory(ctx, p.id, s.grumbled, line);
  return fresh ? { person: p.id, name: p['name'] as string, line } : undefined;
}

/** Whether `s` asks something of the days to come (hours, a share of food, the lord's share), so a
 * grumbler has nothing to remember until they have done it (V-402): at the end of a day worked
 * (system.ts), held back from food (rations.ts), or the share carried (`grudged`). */
const lived = (s: LawSettingDef): boolean => !!s.hours || !!s.share || s.tithe !== undefined;

/** `person` did what `law` asks: a grumbler remembers it, citing their answer. A law that asks no
 * share (Defiant) is carried for by choice, so it leaves nothing to remember. */
export function grudged(ctx: SystemContext, law: string, person: number): void {
  const s = settingOf(ctx.world, ctx.content, law);
  const a = answersOf(ctx, law).find((r) => r['person'] === person);
  if (s.grumbled && s.tithe !== 0 && a?.['answer'] === 'grumbles')
    addMemory(ctx, person, s.grumbled, a['line'] as number);
}

/** Whether everyone weighs `s` while it stands: not the law's start (the custom asks nothing), nor
 * a law answered only when a case splits the band (P6.5). */
export const answered = (ctx: SystemContext, law: string, s: LawSettingDef): boolean => {
  const def = lawDef(ctx.content, law);
  // A law kept by custom (the land law, 6F Slice 4) is answered at its start too.
  return !!def && (s.id !== def.start || !!def.customs) && !def.split;
};

/** Everyone answers the law's new setting `s`, set by line `cause`. */
export function answerAll(ctx: SystemContext, law: string, s: LawSettingDef, cause: number): void {
  // What is left of today's share, and the last full plate, carry over a change of setting, so
  // moving the law back and forth fills no plates (P6.5).
  const kept = new Map<number, { left: number; flouted: number }>();
  for (const a of answersOf(ctx, law)) {
    kept.set(a['person'] as number, { left: a['left'] as number, flouted: a['flouted'] as number });
    removeEntity(ctx.world, 'answer', a.id);
  }
  if (!answered(ctx, law, s)) return;
  const told: Told[] = [];
  for (const p of alive(ctx.world)) {
    const t = record(ctx, law, s, p, weigh(ctx.world, ctx.content, p.id, s), [cause], undefined);
    if (t) told.push(t);
    const was = kept.get(p.id);
    const row = answersOf(ctx, law).find((a) => a['person'] === p.id);
    if (was && row)
      Object.assign(row, { left: Math.min(was.left, shareOf(ctx, s)), flouted: was.flouted });
  }
  tellRefused(ctx, s, told);
}

/** Answers for whoever joined since `s` was set, and again for whoever holds a memory that weighs
 * on `s` and was not weighed yet. A changed
 * answer is a line; the same one keeps its reasons, which match that line, and only notes what
 * was weighed. Someone who changed their answer holds it `settle` days first (P6.5), unless they
 * have just come to stand with a faction (P6.6). */
export function reweigh(ctx: SystemContext, law: string, s: LawSettingDef): void {
  const settle = ctx.content.laws.answer.settle * TICKS_PER_DAY;
  const band = alive(ctx.world);
  const rows = answersOf(ctx, law);
  // Someone who joined since the law was set answers it now, citing the line that set it.
  const set = lawRow(ctx.world, law)?.['line'] as number | undefined;
  const told: Told[] = [];
  const add = (t: Told | undefined) => t && told.push(t);
  for (const p of band)
    if (!rows.some((r) => r['person'] === p.id))
      add(
        record(ctx, law, s, p, weigh(ctx.world, ctx.content, p.id, s), set ? [set] : [], undefined),
      );
  for (const row of rows) {
    const p = band.find((q) => q.id === row['person']);
    if (!p) continue;
    const at = (row['at'] as number | undefined) ?? 0;
    const w = weigh(ctx.world, ctx.content, p.id, s);
    if (w.mems === row['mems']) continue;
    // Standing with a faction is answering afresh, together (P6.6): it does not wait to settle.
    const joined = w.mems
      .split(',')
      .some((k) => k.startsWith('faction:') && !(row['mems'] as string).split(',').includes(k));
    if (at && ctx.world.tick < at + settle && !joined) continue;
    if (w.answer !== row['answer']) add(record(ctx, law, s, p, w, set ? [set] : [], row));
    else row['mems'] = w.mems;
  }
  tellRefused(ctx, s, told);
}

/** `p` answers a law that asks nothing of the day, at one moment (the Strangers law, P5.9, when
 * it settles a split): their weighing of `s`, with `by` more and the reasons of their own put
 * first on each side, replacing any earlier answer. A grumbler remembers it; returns the answer. */
export function answerNow(
  ctx: SystemContext,
  law: string,
  s: LawSettingDef,
  p: EntityRow,
  shift: { by: number; for: string[]; against: string[] },
  causes: number[],
): Weighed['answer'] {
  const w = weigh(ctx.world, ctx.content, p.id, s);
  const dial = ctx.content.laws.answer;
  const will = w.will + shift.by;
  const answer = will >= dial.obey ? 'obeys' : will >= dial.grumble ? 'grumbles' : 'refuses';
  const join = (a: string[], b: string[]) => [...new Set([...a, ...b])];
  const moved: Answering = {
    ...w,
    split: true,
    will,
    answer,
    for: join(shift.for, w.for),
    against: join(shift.against, w.against),
  };
  // Each split is answered afresh: the answer is to this stranger, not a change of mind.
  const row = answersOf(ctx, law).find((a) => a['person'] === p.id);
  if (row) removeEntity(ctx.world, 'answer', row.id);
  const told = record(ctx, law, s, p, moved, causes, undefined, (row?.['told'] as string) ?? '');
  tellRefused(ctx, s, told ? [told] : []);
  return answer;
}
