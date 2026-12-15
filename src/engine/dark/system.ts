// The dark paths system (6E Slice 1, V-250 to V-253): the shadow of callings. Hourly it reads the
// new ledger lines (feeds, takes nobody caught, a thief caught), looks for signs seen and a
// drunkard's winter walk home; daily at callings.json `hour` it walks each path a day (turns,
// going without, the next stage, the valley knowing); every `every` days it looks for openings.
// What a stage does is read where it bites (engine entity `dark.ts`): inn's evenings and brawls,
// defy's taking.
import { clockAt, TICKS_PER_DAY } from '../core/index.ts';
import { linesAfter } from '../log/index.ts';
import { cameTo, mootsOf } from '../colony/index.ts';
import type { System, SystemContext } from '../sim/index.ts';
import { pathDay } from './climb.ts';
import { cures } from './cure.ts';
import { tricks } from './trick.ts';
import { killings } from './kill.ts';
import { openDay } from './open.ts';
import { DARK_TABLES } from './tables.ts';
import { knowing, signs, snow, watchLines } from './watch.ts';
import { uncanny } from './uncanny.ts';
import { foundingWays } from './ways.ts';
import { prophetDay, prophetMoot } from './prophet.ts';
import { schemerDay } from './schemer.ts';
import { zealotDay, zealotMoot } from './zealot.ts';
import { giftedMoot } from './gifted.ts';
import { huntDay, huntKillings } from './hunt.ts';

/** Each hour: a moot held since the last one heard hears the prophecies due and the accusations
 * (6E Slice 4 part B). */
function atMoot(ctx: SystemContext): void {
  const m = mootsOf(ctx.world)
    .filter((x) => x['kind'] === 'moot' && x['state'] === 'held' && (x['line'] as number) > 0)
    .at(-1);
  if (!m || (m['at'] as number) <= (ctx.state['moot'] ?? -1)) return;
  ctx.state['moot'] = m['at'] as number;
  if (!cameTo(m).length) return;
  prophetMoot(ctx, m);
  zealotMoot(ctx, m);
  giftedMoot(ctx, m);
}

export const darkSystem: System = {
  id: 'dark',
  every: 'hour',
  stream: 'paths',
  emits: [
    'dark.opened',
    'dark.stage',
    'dark.eased',
    'dark.sign',
    'dark.lie',
    'dark.known',
    'dark.ended',
    'dark.cure',
    'dark.trick',
    'dark.credit',
    'dark.robbed',
    'dark.blood',
    'dark.killed',
    'dark.uncanny',
    'dark.prophecy',
    'dark.foretold',
    'dark.cult',
    'dark.joined',
    'dark.rite',
    'dark.scattered',
    'dark.blamed',
    'dark.accused',
    'dark.gift',
    'dark.gifted',
    'dark.tested',
  ],
  tables: DARK_TABLES,
  run(ctx) {
    const { world, content, state } = ctx;
    foundingWays(ctx);
    const fresh = linesAfter(world.log, state['seen'] ?? 0);
    if (fresh.length) {
      state['seen'] = fresh.at(-1)!.id;
      watchLines(ctx, fresh);
    }
    signs(ctx);
    uncanny(ctx);
    snow(ctx);
    killings(ctx);
    huntKillings(ctx);
    atMoot(ctx);
    const day = Math.floor(world.tick / TICKS_PER_DAY);
    const c = content.callings;
    if (clockAt(world.tick, content.calendar).hour !== c.hour) return;
    pathDay(ctx);
    prophetDay(ctx);
    zealotDay(ctx);
    huntDay(ctx);
    schemerDay(ctx);
    cures(ctx);
    tricks(ctx);
    knowing(ctx);
    if (day % c.every === 0) openDay(ctx);
  },
};
