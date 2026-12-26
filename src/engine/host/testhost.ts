// Test mode only (V-041: a direct order, refused outside test mode): the dead woken now, by day or
// night, for the screens' check, since a real waking takes a necromancer or the deepest level. A
// valley with no grave to open gets a burial ground's worth: three nobody knew.
import { openNear, greenOf } from '../build/index.ts';
import { addEntity, alive } from '../entity/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { hostNow } from './tables.ts';
import { dusk, wake } from './wake.ts';

const NAMES = ['Osric', 'Maelin', 'Tarn'];

function graves(ctx: SystemContext, line: number): void {
  const { world } = ctx;
  const green = greenOf(world);
  const like = alive(world)[0];
  if (!like) return;
  const { id: _, ...fields } = structuredClone(like);
  NAMES.forEach((name, i) => {
    const at = openNear(ctx, { x: green.x + 5 + i, y: green.y + 5 }, 8, green) ?? green;
    const dead = addEntity(world, 'person', {
      ...fields,
      ...{ name, status: 'buried', x: at.x, y: at.y, z: 0, partner: 0, mother: 0, father: 0 },
      ...{ household: 0, job: '', doing: '', path: [] },
    } as Parameters<typeof addEntity>[2]);
    addEntity(world, 'grave', {
      ...{ person: dead, x: at.x, y: at.y, by: 0, line, marker: 1, state: 'filled', buried: line },
      ...{ rite: 'bury', goods: '', worth: 0, young: 0, robbed: 0, robber: 0, found: 0 },
    });
  });
}

export function wakeDead(ctx: SystemContext, line: number): void {
  const { world, content } = ctx;
  if (hostNow(world)) return;
  if (!(world.entities['grave'] ?? []).some((g) => g['state'] === 'filled')) graves(ctx, line);
  const why = content.host.words['why.deep']!.replace('{level}', '4');
  wake(ctx, line, why);
  dusk(ctx, hostNow(world)!);
}
