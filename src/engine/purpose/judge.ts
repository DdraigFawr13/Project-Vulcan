// The promise judged at the year's turn (Phase 8P Slice 5, V-418), a line quoting what the ledger
// counted: a year with no breach, and no law left standing at what breaks it, lifts standing a
// little; the first such year after a breach halves what the breach still costs, in standing and in
// the holder's memory. The year's recap tells the line (annals `promised.ts`).
import { addCause, easeCause } from '../colony/index.ts';
import type { EntityRow, EngineContent, WorldState } from '../core/index.ts';
import { tableOf, personName } from '../entity/index.ts';
import { lawRow, settingOf } from '../law/index.ts';
import { softenMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { yearStart } from './promise.ts';
import { fill, promiseDef, promiseRow } from './tables.ts';

/** What the year has counted so far, in words ("eight fell sick, and none was sent away"). */
export function tallyWords(content: EngineContent, row: EntityRow): string {
  const { nouns } = promiseDef(content, row).tally;
  const n = row['n'] as number;
  const counts = content.annals.counts;
  return fill(nouns[Math.min(n, nouns.length - 1)]!, { n: counts[n] ?? n });
}

/** The law standing now at what breaks the promise, once it has been broken, in words. */
export function stillBroken(world: WorldState, content: EngineContent, row: EntityRow): string {
  if (!row['broken']) return '';
  for (const [law, settings] of Object.entries(promiseDef(content, row).breaks)) {
    const s = settingOf(world, content, law);
    if (settings.includes(s.id))
      return `the ${content.laws.laws.find((l) => l.id === law)!.law} still stands at ${s.name}`;
  }
  return '';
}

/** Half of what the breach still costs is forgiven. */
function heal(ctx: SystemContext, row: EntityRow): void {
  const { world, content } = ctx;
  easeCause(ctx, row['cost'] as number);
  const held = tableOf(world, 'memory').find((m) => m['line'] === row['broken']);
  if (held) softenMemory(world, content, held);
  row['healed'] = 1;
}

/** At the turn of the year (the tick the new one begins): the old one's judgement. */
export function judgeYear(ctx: SystemContext): void {
  const { world, content } = ctx;
  const row = promiseRow(world);
  if (!row) return;
  const def = promiseDef(content, row);
  const asker = personName(world, row['by']);
  const began = yearStart(content, world.tick - 1);
  const broken = !!row['broken'] && (row['brokeAt'] as number) >= began;
  const how = broken ? (row['how'] as string) : stillBroken(world, content, row);
  const laws = def.sets.map((s) => lawRow(world, s.law)?.['line'] as number | undefined);
  const mends = !how && !!row['broken'] && !row['healed'];
  const cites = [
    ...[row['line'], how || mends ? row['broken'] : 0, how ? 0 : row['last']],
    ...(how ? [] : laws),
  ];
  const causes = [...new Set(cites.filter((l): l is number => typeof l === 'number' && l > 0))];
  const data = { asker, promise: def.name };
  if (how) {
    row['judged'] = ctx.emit('promise.unkept', { causes, data: { ...data, how } });
  } else {
    if (mends) heal(ctx, row);
    row['judged'] = ctx.emit('promise.kept', {
      causes,
      data: {
        ...data,
        tally: tallyWords(content, row),
        mended: mends ? ' Half of the old breach is forgiven.' : '',
      },
    });
    row['kept'] = (row['kept'] as number) + 1;
    const { kept } = content.purpose.promise;
    addCause(ctx, 'promiseKept', kept, fill(kept.text, { asker }), [row['judged'] as number]);
  }
  Object.assign(row, { n: 0, last: 0 });
}
