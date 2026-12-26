// The outbreak system (P8 Slice 6, V-383, docs/FIRE_AND_FAMINE.md): hourly it takes the
// storyteller's outbreak at a real first case (begin.ts), then counts who falls ill of it. The
// illness runs by the health system's own rules; while an outbreak runs a room with more sleepers
// than beds passes it on faster (health `sick.ts`), and HARD LIMIT: no child dies: a child's
// illness never turns grave. It is over once nobody is ill and `ends` days bring no new case.
import { list, TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { alive, personOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { illDef, illsOf } from '../health/index.ts';
import { addMemory } from '../needs/index.ts';
import type { System, SystemContext } from '../sim/index.ts';
import { takeOutbreak } from './begin.ts';
import { OUTBREAK_TABLES, outbreakNow } from './tables.ts';

/** Adds those newly ill of it, and those it killed. Whether anyone is still ill. */
function count(ctx: SystemContext, o: EntityRow): boolean {
  const { world } = ctx;
  let ill = false;
  for (const r of illsOf(world)) {
    if (r['ill'] !== o['ill'] || (r['caught'] as number) < (o['at'] as number)) continue;
    const id = r['person'] as number;
    if (r['state'] === 'coming') {
      ill = true;
      continue;
    }
    const cases = o['cases'] as number[];
    if (r['line'] && !cases.includes(id)) {
      o['cases'] = [...cases, id];
      o['last'] = world.tick;
    }
    if (r['state'] === 'sick') ill = true;
    const died = r['state'] === 'closed' && r['turned'] && personOf(world, id)?.['status'];
    const dead = o['dead'] as number[];
    if ((died === 'dead' || died === 'buried') && !dead.includes(id)) o['dead'] = [...dead, id];
  }
  return ill;
}

/** No child dies in an outbreak: whatever they have, it never turns grave. */
function spareChildren(ctx: SystemContext): void {
  for (const r of illsOf(ctx.world)) {
    if ((r['state'] !== 'coming' && r['state'] !== 'sick') || !(r['crisis'] || r['grave']))
      continue;
    const p = personOf(ctx.world, r['person'] as number);
    if (p && !grown(ctx.world, ctx.content, p)) Object.assign(r, { crisis: 0, grave: 0 });
  }
}

/** Its last line: who fell ill and who died; after deaths, all remember the year. */
function finish(ctx: SystemContext, o: EntityRow): void {
  const { world, content } = ctx;
  const words = content.outbreak.words;
  const name = (id: number) => (personOf(world, id)?.['name'] as string | undefined) ?? '';
  const [cases, dead] = [o['cases'] as number[], o['dead'] as number[]];
  const first = name(o['first'] as number);
  const def = illDef(content, o['ill'] as string)!;
  const line = ctx.emit('outbreak.over', {
    causes: [o['line'] as number],
    actors: dead.length ? dead : [o['first'] as number],
    data: {
      ill: def.name,
      Ill: def.name.charAt(0).toUpperCase() + def.name.slice(1),
      name: first,
      fell: words[cases.length > 1 ? 'many' : 'one']!.replace('{name}', first).replace(
        '{count}',
        String(cases.length),
      ),
      died: dead.length ? words['died']!.replace('{names}', list(dead.map(name))) : words['none']!,
    },
  });
  o['over'] = line;
  if (dead.length)
    for (const p of alive(world)) addMemory(ctx, p.id, content.outbreak.memory, line);
}

export const outbreakSystem: System = {
  id: 'outbreak',
  every: 'hour',
  tables: OUTBREAK_TABLES,
  stream: 'outbreak',
  emits: ['outbreak.began', 'outbreak.over'],
  // The last foul drink's tick + 1 and line (story `causes.ts` reads them).
  initialState: { foul: 0, foulLine: 0 },
  refs: ['foulLine'],
  run(ctx) {
    takeOutbreak(ctx);
    const o = outbreakNow(ctx.world);
    if (!o) return;
    spareChildren(ctx);
    const ill = count(ctx, o);
    const quiet = ctx.world.tick - (o['last'] as number);
    if (!ill && quiet >= ctx.content.outbreak.ends * TICKS_PER_DAY) finish(ctx, o);
  },
};
