// The ditch system (6F Slice 4, V-291): hourly, the water carried; once a day, the year's carrying as memories and a ditch
// wanted, the leat a low-water mill wants, and each spring the ditches silting.
import { clockAt, TICKS_PER_DAY, yearNow } from '../core/index.ts';
import { ditchesOf } from '../build/index.ts';
import { removeEntity } from '../entity/index.ts';
import { addMemory } from '../needs/index.ts';
import type { System, SystemContext } from '../sim/index.ts';
import { carriesOf, DITCH_TABLES, noteCarrying } from './tables.ts';
import { tendDrains, wantDrain } from './drain.ts';
import { wantDitch, wantLeat } from './want.ts';

/** Last year's carrying goes; someone who carried `remember` hours this year remembers it (q5). */
function rememberCarrying(ctx: SystemContext): void {
  const { world, content } = ctx;
  const year = yearNow(world, content);
  for (const r of carriesOf(world).filter((x) => (x['year'] as number) < year))
    removeEntity(world, 'carry', r.id);
  const dial = content.seasons.ditch;
  const open = new Set(
    carriesOf(world)
      .filter((x) => !x['remembered'])
      .map((x) => x['person']),
  );
  for (const person of open as Set<number>) {
    const rows = carriesOf(world).filter((x) => x['person'] === person);
    const minutes = rows.reduce((n, x) => n + (x['minutes'] as number), 0);
    const alive = (world.entities['person'] ?? []).some(
      (p) => p.id === person && p['status'] === 'alive',
    );
    if (minutes < dial.remember * 60 || !alive) continue;
    const most = [...rows].sort((a, b) => (b['minutes'] as number) - (a['minutes'] as number));
    const cause = most.find((x) => (x['line'] as number) > 0)?.['line'] as number | undefined;
    if (cause) addMemory(ctx, person, dial.memory, cause);
    for (const x of rows) x['remembered'] = 1;
  }
}

/** On the first day of the silt month: a ditch left silted since last year chokes; every dug
 * ditch silts, with one line. */
function silt(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const clock = clockAt(world.tick, content.calendar);
  const month = content.calendar.monthNames[clock.month];
  if (month !== content.seasons.ditch.silt || state['silt'] === clock.year) return;
  state['silt'] = clock.year;
  const dug = ditchesOf(world).filter((d) => d['state'] === 'dug');
  if (!dug.length) return;
  for (const d of dug.filter((x) => (x['silt'] as number) > 0 && x['fed'])) {
    d['fed'] = 0;
    ctx.emit('build.ditchChoked', {
      causes: [d['dugAt'] as number].filter((l) => l > 0),
      data: { what: d['what'] as string },
    });
  }
  for (const d of dug) Object.assign(d, { silt: (d['tiles'] as number[]).length, said: 0 });
  ctx.emit('build.ditchSilted', {
    causes: dug.map((d) => d['dugAt'] as number).filter((l) => l > 0),
    data: { count: dug.length === 1 ? 'the ditch' : `${dug.length} ditches` },
  });
}

export const ditchSystem: System = {
  id: 'ditch',
  every: 'hour',
  emits: [
    ...['build.ditchWanted', 'build.ditchLeft', 'build.ditchNoWay', 'build.ditchDug'],
    ...['build.ditchSilted', 'build.ditchChoked', 'build.ditchCleared', 'build.leatWanted'],
    ...['build.leatLeft', 'work.tookUpDitching'],
    ...['build.drainWanted', 'build.drainLeft', 'build.marshDrained', 'build.marshReturned'],
  ],
  tables: DITCH_TABLES,
  run(ctx) {
    noteCarrying(ctx);
    const day = Math.floor(ctx.world.tick / TICKS_PER_DAY) + 1;
    if (ctx.state['day'] === day) return;
    ctx.state['day'] = day;
    rememberCarrying(ctx);
    wantDitch(ctx);
    wantLeat(ctx);
    wantDrain(ctx);
    silt(ctx);
    tendDrains(ctx);
  },
};
