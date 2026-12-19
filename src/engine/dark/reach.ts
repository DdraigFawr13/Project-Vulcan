// What reaching a stage does beyond its acts (6E Slice 1 part B, V-252, V-253): the slanderer's
// tale that never happened (`lies`, a `dark.lie` line the ledger shows beside the truth, copied
// by the tale `slander`), and the valley's byname for them (`byname`). And a path whose grudge
// was against someone now dead or gone ends (`victim`), as does one opened with no grown foe
// when its ending has `none` (V-370).
import { pronouns, type CallingDef, type CallingStage, type EntityRow } from '../core/index.ts';
import { personOf } from '../entity/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { endPath, nameThem } from './end.ts';
import { defOf, secretOf } from './tables.ts';

/** On reaching `stage`: its lie about the one they hold a grudge against, and its byname. */
export function reached(
  ctx: SystemContext,
  row: EntityRow,
  stage: CallingStage,
  p: EntityRow,
  line: number,
): void {
  const victim = personOf(ctx.world, row['about']);
  const lies = stage.lies ?? [];
  if (lies.length && victim && victim['status'] === 'alive') {
    const lie = lies[(p.id + victim.id + line) % lies.length]!;
    ctx.emit('dark.lie', {
      causes: [line, row['opened'] as number],
      actors: [victim.id, p.id],
      data: {
        ...{
          name: victim['name'] as string,
          liar: p['name'] as string,
          path: defOf(ctx.content, row).id,
        },
        lie: lie.replace('{their}', pronouns(victim).their),
        secret: secretOf(row),
      },
    });
  }
  if (stage.byname) nameThem(ctx, p, stage.byname, `${p['name'] as string} ${stage.sign}.`, line);
}

/** The one their grudge was against is dead or gone: the path ends `victim`, when it has one. */
export function victimGone(ctx: SystemContext, row: EntityRow, def: CallingDef): boolean {
  const victim = personOf(ctx.world, row['about']);
  // V-370: a path that must have a foe and opened with no grown one ends at once.
  const none = def.ends?.['victim']?.none;
  if (none && !row['about']) {
    endPath(ctx, row, 'victim', row['line'] as number, none);
    return true;
  }
  // A witch cast out and camping nearby is still hunted (hunt.ts); one taken back ends the hunt.
  const track = def.stages[row['stage'] as number]?.acts?.track;
  if (track && victim?.['status'] === 'outlaw') return false;
  if (!def.ends?.['victim'] || !victim || (victim['status'] === 'alive' && !track)) return false;
  if (victim['status'] === 'alive') {
    endPath(ctx, row, 'victim', row['line'] as number, `${victim['name'] as string} came home`);
    return true;
  }
  const gone = victim['status'] === 'dead' ? 'is dead' : 'left the valley';
  endPath(ctx, row, 'victim', row['line'] as number, `${victim['name'] as string} ${gone}`);
  return true;
}
