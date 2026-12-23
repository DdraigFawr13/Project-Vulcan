// A person's ties (8U Slice 5, docs/FIRELIT_CLOTH.md): their family (P6.1), whoever took them in,
// and their masters, apprentices, teachers and pupils (6B Bundle 6, V-189), each other person once
// with a sentence for every tie and the line behind it. Words only; a pure read of the world.
import { content } from '../content/index.ts';
import {
  apprenticesOf,
  bondOf,
  childJobs,
  clockAt,
  people,
  personOf,
  pronouns,
  skillWord,
  taughtOf,
  type EntityRow,
  type WorldState,
} from '../engine/index.ts';
import type { TieView } from './protocol-people.ts';

type Kind = TieView['kind'];
interface Tie {
  id: number;
  kind: Kind;
  text: string;
  why?: number;
}

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const jobName = (id: string) => content.jobs.find((j) => j.id === id)?.name.toLowerCase() ?? id;
/** "Her mother" for someone, by the other's sex. */
const kinWord = (p: EntityRow, q: EntityRow, woman: string, man: string): string =>
  `${cap(pronouns(p).their)} ${q['sex'] === 'f' ? woman : man}`;

/** "Thawmonth, year 2", or "4 Thawmonth, year 2" with its day. */
function when(tick: number, day = false): string {
  const c = clockAt(tick, content.calendar);
  return `${day ? `${c.day} ` : ''}${content.calendar.monthNames[c.month]!}, year ${c.year}`;
}

/** Whom they are wed to, their parents and their children. */
function kinTies(world: WorldState, p: EntityRow): Tie[] {
  const out: Tie[] = [];
  const partner = personOf(world, p['partner']);
  const bond = partner && bondOf(world, p.id, partner.id);
  if (partner && bond?.['state'] === 'wed')
    out.push({
      id: partner.id,
      kind: 'kin',
      text: `${kinWord(p, partner, 'wife', 'husband')} since ${when(bond['since'] as number)}.`,
      why: bond['line'] as number,
    });
  // A couple who came up the road together never wed here: the line is their coming.
  else if (partner && partner['partner'] === p.id) {
    const together = partner['arrived'] === p['arrived'];
    const text = `${kinWord(p, partner, 'wife', 'husband')}.`;
    const why = together && { why: p['arrived'] as number };
    out.push({ id: partner.id, kind: 'kin', text, ...why });
  }
  const born = p['bornLine'] as number | undefined;
  for (const parent of born ? [p['mother'], p['father']] : []) {
    const q = personOf(world, parent);
    if (q)
      out.push({
        id: q.id,
        kind: 'kin',
        text: `${kinWord(p, q, 'mother', 'father')}.`,
        why: born!,
      });
  }
  for (const q of people(world))
    if (q['bornLine'] && (q['mother'] === p.id || q['father'] === p.id))
      out.push({
        id: q.id,
        kind: 'kin',
        text: `${kinWord(p, q, 'daughter', 'son')}, born in year ${q['born'] as number}.`,
        why: q['bornLine'] as number,
      });
  return out;
}

/** Whoever took them in, and the children they took in. */
function fosterTies(world: WorldState, p: EntityRow): Tie[] {
  const out: Tie[] = [];
  const head = personOf(world, p['household']);
  if (p['fostered'] && head)
    for (const q of [head, personOf(world, head['partner'])])
      if (q)
        out.push({
          id: q.id,
          kind: 'kin',
          text: `Took ${pronouns(p).them} in.`,
          why: p['fostered'] as number,
        });
  for (const q of people(world)) {
    const by = q['household'] as number;
    if (q['fostered'] && by && (by === p.id || by === p['partner']))
      out.push({
        id: q.id,
        kind: 'kin',
        text: `${cap(pronouns(p).they)} took ${pronouns(q).them} in.`,
        why: q['fostered'] as number,
      });
  }
  return out;
}

/** Their master or apprentice now; then who taught them and whom they taught, with the levels. */
function teachTies(world: WorldState, p: EntityRow): Tie[] {
  const { they, them, their } = pronouns(p);
  const bonds = apprenticesOf(world).flatMap((a): Tie[] => {
    const under = a['learner'] === p.id;
    if (a['ended'] || (!under && a['master'] !== p.id)) return [];
    const who = `${cap(their)} ${under ? 'master' : 'apprentice'}`;
    const text = `${who} in ${skillWord(content, a['skill'] as string)} since ${when(a['since'] as number, true)}.`;
    const id = (under ? a['master'] : a['learner']) as number;
    return [{ id, kind: 'taught', text, why: a['line'] as number }];
  });
  const taught = taughtOf(world).flatMap((r): Tie[] => {
    const levels = `${skillWord(content, r['skill'] as string)}, ${r['from'] as number} to ${r['to'] as number}`;
    const why = r['last'] as number;
    if (r['learner'] === p.id)
      return [
        { id: r['teacher'] as number, kind: 'taught', text: `Taught ${them} ${levels}.`, why },
      ];
    if (r['teacher'] !== p.id) return [];
    const q = personOf(world, r['learner']);
    const whom = q ? pronouns(q).them : 'them';
    const text = `${cap(they)} taught ${whom} ${levels}.`;
    return [{ id: r['learner'] as number, kind: 'taught', text, why }];
  });
  return [...bonds, ...taught];
}

/** `p`'s ties, family first, and the work a child helps with. */
export function tiesView(
  world: WorldState,
  p: EntityRow,
): { ties?: TieView[]; childhood?: string } {
  const by = new Map<number, TieView>();
  for (const t of [...kinTies(world, p), ...fosterTies(world, p), ...teachTies(world, p)]) {
    const name = (personOf(world, t.id)?.['name'] as string | undefined) ?? 'Someone';
    const view = by.get(t.id) ?? { id: t.id, name, kind: t.kind, said: [] };
    view.said.push({ text: t.text, ...(t.why && { why: t.why }) });
    by.set(t.id, view);
  }
  const jobs = childJobs(world, content, p);
  const { they } = pronouns(p);
  const childhood =
    jobs &&
    (jobs.length
      ? `A child: ${they} helps with ${jobs.map(jobName).join(', ')}.`
      : `A child, too young to work.`);
  return { ...(by.size && { ties: [...by.values()] }), ...(childhood && { childhood }) };
}
