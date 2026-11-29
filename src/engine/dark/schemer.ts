// The schemer after the elder's seat (6E Slice 4 part B, V-262 q7 A): a holder whose stage acts
// `gift` presses a gift on a neighbour once in that many days (`dark.gift`, a secret line their
// stage feeds on): the nearest grown-up who is not kin, not the elder and not yet in their debt
// keeps the memory `dark.gift` about them, which leans their vote at the moot (colony.json
// `elder.vote.gift`). Chosen elder, the path ends `elder`. Found out (a third holding the tale of
// the gifts), it ends `shamed` and the gifts' memories go (the ending's `breaks`, end.ts).
import { TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { colonyRow, elderOf } from '../colony/index.ts';
import { alive, darkActs, far, kinOf, personOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { addMemory, memoriesOf } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { endPath } from './end.ts';
import { defOf, openPaths, secretOf } from './tables.ts';

const giftKey = (row: EntityRow) => `gift#${row.id}`;

/** Whom `p` gives to next: the nearest grown-up not kin, not the elder, not yet in their debt. */
function giftTo(ctx: SystemContext, p: EntityRow): EntityRow | undefined {
  const { world, content } = ctx;
  const elder = elderOf(world);
  const owes = (q: EntityRow) =>
    memoriesOf(world, q.id).some(
      (m) => m['memory'] === content.callings.dark.gift && m['about'] === p.id,
    );
  return alive(world)
    .filter((q) => q.id !== p.id && q.id !== elder && grown(world, content, q))
    .filter((q) => !kinOf(world, p, q.id) && !owes(q))
    .sort((a, b) => far(p, a) - far(p, b) || a.id - b.id)[0];
}

/** `p` gives a gift, if one is due. */
function give(ctx: SystemContext, row: EntityRow, p: EntityRow, every: number): void {
  const { world, content, state } = ctx;
  if (world.tick - (state[giftKey(row)] ?? -Infinity) < every * TICKS_PER_DAY) return;
  const q = giftTo(ctx, p);
  if (!q) return;
  state[giftKey(row)] = world.tick;
  const line = ctx.emit('dark.gift', {
    causes: [row['line'] as number],
    actors: [p.id, q.id],
    data: { name: p['name'] as string, to: q['name'] as string, secret: secretOf(row) },
  });
  addMemory(ctx, q.id, content.callings.dark.gift, line, p.id);
}

/** Daily: gifts given; a schemer chosen elder has what they schemed for. */
export function schemerDay(ctx: SystemContext): void {
  const { world, content } = ctx;
  const elder = elderOf(world);
  for (const row of openPaths(world)) {
    const p = personOf(world, row['person'])!;
    if (p['status'] !== 'alive') continue;
    if (elder === p.id && defOf(content, row).ends?.['elder']) {
      const line = (colonyRow(world)?.['line'] as number) || (row['line'] as number);
      endPath(ctx, row, 'elder', line, 'chosen elder at the moot');
      continue;
    }
    const every = darkActs(world, content, p.id).gift;
    if (every) give(ctx, row, p, every);
  }
}
