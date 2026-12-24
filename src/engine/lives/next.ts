// Whom to follow next (Phase 8P Slice 6, V-420): when a life ends, up to three living grown-ups it
// touched, each with why; and at the first season's end, those with the most to tell. Reads only.
import { fillWords as fill } from '../annals/index.ts';
import {
  lower,
  pronouns,
  type EngineContent,
  type EntityRow,
  type WorldState,
} from '../core/index.ts';
import { alive, people, personOf, tableOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { recordOf } from '../log/index.ts';
import { skillWord } from '../teach/index.ts';
import { ofValley } from './tables.ts';
import { momentsOf } from './tell.ts';

/** Someone to follow next: who, why in a line, and the ledger line it comes from (0 none). */
export interface Next {
  person: number;
  why: string;
  line: number;
}

interface Tie {
  p: EntityRow;
  why: string;
  line: number;
  slots?: Record<string, string>;
}

const MOST = 3;

/** Their partner, then grown children, then parents. */
function kin(world: WorldState, dead: EntityRow): Tie[] {
  const word = (p: EntityRow, m: string, f: string) => (p['sex'] === 'm' ? m : f);
  const all = people(world);
  const wed = tableOf(world, 'bond').find(
    (b) => b['state'] === 'wed' && [b['a'], b['b']].includes(dead.id),
  );
  return [
    ...all
      .filter((p) => p['partner'] === dead.id || p.id === dead['partner'])
      .map((p) => ({ p, why: word(p, 'husband', 'wife'), line: (wed?.['line'] as number) ?? 0 })),
    ...all
      .filter((p) => p['mother'] === dead.id || p['father'] === dead.id)
      .map((p) => ({ p, why: word(p, 'son', 'daughter'), line: p['bornLine'] as number })),
    ...all
      .filter((p) => p.id === dead['mother'] || p.id === dead['father'])
      .map((p) => ({ p, why: word(p, 'father', 'mother'), line: dead['bornLine'] as number })),
  ];
}

/** Whoever killed them, by the line their death came from. */
function killers(world: WorldState, dead: EntityRow): Tie[] {
  const struck = (e: ReturnType<typeof recordOf>) =>
    e && 'actors' in e
      ? e.type === 'dark.killed' && e.actors[1] === dead.id
        ? e.actors[0]
        : e.type === 'dark.blood' && e.actors[0] === dead.id
          ? e.actors[1]
          : undefined
      : undefined;
  const row = tableOf(world, 'life').find((r) => r['person'] === dead.id);
  return ((row?.['lines'] ?? []) as number[]).flatMap((line) => {
    const p = personOf(world, struck(recordOf(world, line)));
    return p ? [{ p, why: 'killer', line }] : [];
  });
}

/** Those who hold a memory of them, heaviest first: `grief`, or any other that is a reason. */
function remembering(
  world: WorldState,
  content: EngineContent,
  dead: EntityRow,
  grief: boolean,
): Tie[] {
  const { lives, memories } = content;
  return tableOf(world, 'memory')
    .filter((m) => {
      const id = m['memory'] as string;
      if (m['about'] !== dead.id || !m['weight']) return false;
      return grief ? lives.grief.includes(id) : ![...lives.grief, ...lives.passed].includes(id);
    })
    .sort((a, b) => (b['weight'] as number) - (a['weight'] as number) || a.id - b.id)
    .flatMap((m) => {
      const p = personOf(world, m['person']);
      const text = memories.find((d) => d.id === m['memory'])?.text ?? '';
      const memory = (text.startsWith('{about}') ? text : lower(text)).replace(
        '{about}',
        dead['name'] as string,
      );
      const why = grief ? 'grief' : 'memory';
      return p ? [{ p, why, line: m['line'] as number, slots: { memory } }] : [];
    });
}

/** Their master or pupil. */
function craft(world: WorldState, content: EngineContent, dead: EntityRow): Tie[] {
  return tableOf(world, 'apprentice').flatMap((a) => {
    const [other, why] =
      a['learner'] === dead.id
        ? [a['master'], 'master']
        : a['master'] === dead.id
          ? [a['learner'], 'pupil']
          : [0, ''];
    const p = personOf(world, other);
    const slots = { skill: skillWord(content, a['skill'] as string) };
    return p ? [{ p, why, line: a['line'] as number, slots }] : [];
  });
}

/** Up to three living grown-ups to follow after `person`, one from each tie in turn while they
 * last: kin; whoever killed them or holds the heaviest memory of them that isn't grief; their
 * master or pupil; then whoever grieves most. */
export function nextAfter(world: WorldState, content: EngineContent, person: number): Next[] {
  const dead = personOf(world, person);
  if (!dead) return [];
  const ties = [
    kin(world, dead),
    [...killers(world, dead), ...remembering(world, content, dead, false)],
    craft(world, content, dead),
    remembering(world, content, dead, true),
  ];
  const out: Next[] = [];
  const free = (t: Tie) =>
    t.p.id !== person &&
    ofValley(t.p) &&
    grown(world, content, t.p) &&
    !out.some((n) => n.person === t.p.id);
  while (out.length < MOST && ties.some((g) => g.some(free)))
    for (const group of ties) {
      const t = out.length < MOST ? group.find(free) : undefined;
      if (!t) continue;
      const slots = { ...pronouns(t.p), dead: dead['name'] as string, ...t.slots };
      const why = fill(content.lives.next[t.why] ?? '', slots);
      out.push({ person: t.p.id, why, line: recordOf(world, t.line) ? t.line : 0 });
    }
  return out;
}

/** The living grown-ups with the most moments, most first: whom the first season's recap offers. */
export function mostToTell(world: WorldState, content: EngineContent) {
  return alive(world)
    .filter((p) => grown(world, content, p))
    .map((p) => ({ person: p.id, moments: momentsOf(world, content, p.id) }))
    .filter((r) => r.moments.length > 0)
    .sort((a, b) => b.moments.length - a.moments.length || a.person - b.person)
    .slice(0, content.lives.suggest);
}
