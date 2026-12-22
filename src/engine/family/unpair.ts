// A valley saved before V-401 may hold someone under `COURTING_AGE` courting or wed. On loading
// (worker save.ts) they are unpaired as if it had not been: no partner, no bond, no child on the
// way, no wedding memory, supper or feast day, no open wish to marry or have a child. The one left
// without a house wants a home of their own. Children already born and the ledger's lines stay.
import { today, type EngineContent, type EntityRow, type WorldState } from '../core/index.ts';
import { homeFor } from '../build/index.ts';
import { people, personOf } from '../entity/index.ts';
import { underAge } from './tables.ts';

/** The wishes (self.json kinds) nobody under age holds. */
const WISHES = new Set(['marry', 'child']);

/** Keeps the rows of `table` that pass. */
function keep(world: WorldState, table: string, test: (r: EntityRow) => boolean): void {
  const rows = world.entities[table];
  if (rows?.some((r) => !test(r))) world.entities[table] = rows.filter(test);
}

/** Two who came together: the second is no longer spoken for by the first (band strangers.ts,
 * asks guests.ts), so they settle or walk on by themselves. */
function onTheirOwn(p: EntityRow): void {
  if (!p['guest']) return;
  Object.assign(p, { guest: 0, waits: p['waits'] === -2 ? -1 : p['waits'] });
}

/** Unpairs everyone under age and whoever they were paired with. A world without any is untouched. */
export function unpairYoung(world: WorldState, content: EngineContent): void {
  const young = new Set(
    people(world)
      .filter((p) => underAge(world, content, p))
      .map((p) => p.id),
  );
  const parted = people(world).filter(
    (p) => p['partner'] && (young.has(p.id) || young.has(p['partner'] as number)),
  );
  const pairs = new Map(parted.map((p) => [p.id, p['partner'] as number]));
  for (const p of parted) {
    if ((p['partner'] as number) < p.id && personOf(world, p['partner'])) onTheirOwn(p);
    p['partner'] = 0;
  }
  const either = (r: EntityRow, a: string, b: string) =>
    young.has(r[a] as number) || young.has(r[b] as number);
  keep(world, 'bond', (r) => !either(r, 'a', 'b'));
  const { wed } = content.family.memories;
  keep(
    world,
    'memory',
    (m) => m['memory'] !== wed || pairs.get(m['person'] as number) !== m['about'],
  );
  keep(world, 'holyday', (d) => d['kind'] !== 'wedding' || !either(d, 'about', 'other'));
  const kindOf = (a: EntityRow) =>
    content.self.ambitions.find((d) => d.id === a['ambition'])?.kind ?? '';
  keep(
    world,
    'ambition',
    (a) =>
      !!a['ended'] || !!a['done'] || !young.has(a['person'] as number) || !WISHES.has(kindOf(a)),
  );
  // A wedding supper called for tonight lapses, as one not eaten does (build feast.ts).
  for (const f of world.entities['feast'] ?? [])
    if (f['state'] === 'called' && (f['couple'] as number[]).some((id) => young.has(id)))
      f['on'] = today(world) - 1;
  for (const p of parted)
    if (p['status'] === 'alive' && !homeFor(world, p.id))
      Object.assign(p, { wantsFrom: world.tick, wants: 0 });
}
