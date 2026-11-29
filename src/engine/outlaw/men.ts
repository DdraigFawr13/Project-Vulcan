// The lord's men come for outlaws (6E Slice 3, V-260 q7 A; new: before this his men only took
// grain and beat one person). At a reeve's visit (`lord.tithed`), someone who keeps the Lord law
// and saw the camp poach in the lord's forest or strike his tithe barn tells him; at the visit
// after, his men take the outlaws away for good, the line naming who told, and their grown kin
// remember the teller for life. With his favour under the ladder's `men` step they come at once.
import { list, type EntityRow, type SimEvent } from '../core/index.ts';
import { alive, kinOf, personOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { favourAt, lordName, lordRow } from '../lord/index.ts';
import { weigh } from '../law/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { atCamp } from './tables.ts';
import { afterLeaving, leaveCamp } from './woods.ts';

/** The first of those who saw the lord wronged who is still here, grown and keeps his law. */
function teller(ctx: SystemContext, camp: EntityRow): EntityRow | undefined {
  const { world, content } = ctx;
  const def = content.laws.laws.find((l) => l.id === content.lord.tithe.law);
  const loyal = def?.settings.find((s) => s.id === content.defy.outlaw.teller);
  if (!loyal) return undefined;
  return (camp['tell'] as number[])
    .map((id) => personOf(world, id))
    .find(
      (q) =>
        !!q &&
        q['status'] === 'alive' &&
        grown(world, content, q) &&
        weigh(world, content, q.id, loyal).will >= content.laws.answer.obey,
    );
}

/** The lord's men take everyone at the camp; `by` the one who told, if any. */
function take(ctx: SystemContext, camp: EntityRow, cause: number, by: EntityRow | undefined) {
  const { world, content } = ctx;
  const lord = lordRow(world)!;
  const rows = atCamp(world, camp);
  const told = by
    ? `: ${by['name'] as string} told ${lord['reeve'] as string} where they were`
    : '';
  const line = ctx.emit('outlaw.taken', {
    causes: [cause, camp['told'] as number].filter((c) => c > 0),
    actors: [...rows.map((r) => r['person'] as number), ...(by ? [by.id] : [])],
    data: {
      ...{ lord: lordName(lord), reeve: lord['reeve'] as string, where: camp['where'] as string },
      names: list(rows.map((r) => personOf(world, r['person'])?.['name'] as string)),
      told,
    },
  });
  for (const r of rows) {
    if (by?.['status'] === 'alive')
      for (const q of alive(world))
        if (q.id !== by.id && kinOf(world, q, r['person'] as number) && grown(world, content, q))
          addMemory(ctx, q.id, content.defy.outlaw.told, line, by.id);
    leaveCamp(ctx, r, 'gone');
  }
  Object.assign(camp, { told: 0, toldBy: 0 });
  afterLeaving(ctx, camp, line);
}

/** A reeve's visit, line `e`: the men take the camp if told last time or favour is low, else
 * someone who saw the lord wronged tells him. */
export function reeveCame(ctx: SystemContext, camp: EntityRow, e: SimEvent): void {
  const { world, content } = ctx;
  const lord = lordRow(world);
  if (!lord || !atCamp(world, camp).length) return;
  const men = content.lord.favour.ladder.find((s) => s.id === 'men')?.below ?? 0;
  if (camp['told'] || favourAt(world, content) < men) {
    take(ctx, camp, e.id, personOf(world, camp['toldBy']));
    return;
  }
  const q = teller(ctx, camp);
  if (!q) return;
  const deeds = ((camp['deeds'] as string) || '').split('|').filter(Boolean);
  camp['told'] = ctx.emit('outlaw.told', {
    causes: [e.id, ...(camp['tellLines'] as number[])],
    actors: [q.id],
    data: {
      ...{ seer: q['name'] as string, reeve: lord['reeve'] as string },
      ...{ where: camp['where'] as string, deed: list(deeds) },
    },
  });
  Object.assign(camp, { toldBy: q.id, tell: [], tellLines: [], deeds: '' });
}
