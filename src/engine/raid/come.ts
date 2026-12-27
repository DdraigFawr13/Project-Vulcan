// Raiders come in (P8 Slice 5, V-381 defaults): hungry folk slip in at `night.hour` the night
// after the threat; warlike folk refused (or the deadline passed unpaid) come in from the camp.
// They walk in to the store, never a house, and stay `stay` minutes; all that while they are foes the bell, the guard and
// the fight's look see (herding `foesIn`; whoever sees them first raises the cry, defence).
// Then those near weigh standing (herding `fightRaiders`); unbroken, the raiders take food and
// beasts (by night) or what they asked, and go. Unseen, the morning finds what the night took.
import {
  clockAt,
  cheb,
  list,
  TICKS_PER_DAY,
  type EntityRow,
  type WorldState,
} from '../core/index.ts';
import { addEntity, people } from '../entity/index.ts';
import { greenOf } from '../build/index.ts';
import { spotOf } from '../band/index.ts';
import { throwTorch } from '../blaze/index.ts';
import { fromStore, inStore, itemsOf, storeCounts } from '../goods/index.ts';
import { boutOf, fightRaiders, isNight, upAndAbout } from '../herding/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { driveOff } from './siege.ts';
import { kinWords } from './take.ts';
import { raidAsk, goodsWords, raidersOf } from './tables.ts';
import { stepIn, walkIn, walkOff } from './walk.ts';

/** The store's heart: the biggest free stack of food in store, else the green. */
export function storeSpot(world: WorldState, eat: Readonly<Record<string, number>>) {
  const food = itemsOf(world)
    .filter(
      (i) =>
        eat[i['kind'] as string] &&
        !i['holder'] &&
        inStore(world, i['x'] as number, i['y'] as number, i['z'] as number),
    )
    .sort((a, b) => (b['count'] as number) - (a['count'] as number) || a.id - b.id)[0];
  return food ? { x: food['x'] as number, y: food['y'] as number } : greenOf(world);
}

/** Those up and about who see `at` now. */
export function seersOf(ctx: SystemContext, at: { x: number; y: number }): EntityRow[] {
  const folk = ctx.content.wild.folk;
  const sight = isNight(ctx) ? folk.sight.night : folk.sight.day;
  return people(ctx.world).filter(
    (p) => upAndAbout(ctx, p) && cheb(spotOf(p), { ...at, z: 0 }) <= sight,
  );
}

/** Sets the raiders on their way in to the store. */
function goIn(ctx: SystemContext, raid: EntityRow): void {
  const at = storeSpot(ctx.world, ctx.content.life.eat);
  walkIn(ctx, raid, { ...at, z: 0 });
  Object.assign(raid, { state: 'in', came: ctx.world.tick, there: 0, x: at.x, y: at.y });
}

/** Hungry folk come by night: the raid's first line (q1, q5). */
export function comeByNight(ctx: SystemContext, raid: EntityRow): void {
  const { world, content } = ctx;
  const { hour } = clockAt(world.tick, content.calendar);
  if (hour !== content.raids.night.hour) return;
  raid['line'] = ctx.emit('raid.came', {
    causes: [raid['cause'] as number].filter((c) => c > 0),
    data: {
      ...{ count: raid['count'] as number, neighbour: raid['neighbour'] as string },
      record: (raid['record'] as string).replace(/\.$/, ''),
      kin: kinWords(ctx, raid['neighbour'] as string),
    },
  });
  goIn(ctx, raid);
}

/** Refused, at the deadline the camp comes in for what it asked. */
export function storm(ctx: SystemContext, raid: EntityRow): void {
  if (ctx.world.tick < (raid['due'] as number)) return;
  raid['fought'] = ctx.emit('raid.stormed', {
    causes: [(raid['answered'] as number) || (raid['line'] as number)],
    data: {
      ...{ count: raid['count'] as number, neighbour: raid['neighbour'] as string },
      ask: goodsWords(ctx.content, raidAsk(raid), raid['beasts'] as number),
    },
  });
  goIn(ctx, raid);
}

/** Whether the bell answered them (the defence's state, read as data): somebody saw them. */
function rung(ctx: SystemContext, raid: EntityRow): boolean {
  const bell = ctx.world.systems['defence'];
  return !!bell?.['ring'] && (bell['seenAt'] ?? 0) >= (raid['came'] as number);
}

/** Whether they have reached the store and been there their while. */
function done(ctx: SystemContext, raid: EntityRow): boolean {
  const { world, content } = ctx;
  const r = content.raids;
  if (!raid['there']) {
    if (stepIn(ctx, raid) || world.tick - (raid['came'] as number) >= r.fight.reach)
      raid['there'] = world.tick;
    return false;
  }
  const stay = raid['temper'] === 'hungry' ? r.night.stay : r.siege.stay;
  return world.tick - (raid['there'] as number) >= stay;
}

/** After `stay` minutes in, those near may stand; then the raiders take what they came for. */
export function settle(ctx: SystemContext, raid: EntityRow): void {
  const { world, content } = ctx;
  const r = content.raids;
  if (!done(ctx, raid)) return;
  const at = { x: raid['x'] as number, y: raid['y'] as number };
  const seers = seersOf(ctx, at);
  const raiders = raidersOf(world, raid).filter((x) => x['state'] === 'in');
  const temper = raid['temper'] as 'hungry' | 'warlike';
  const fought = fightRaiders(
    ctx,
    ctx.rng(),
    {
      ...{ neighbour: raid['neighbour'] as string, raiders, weapon: r.fight.weapon[temper] },
      ...{
        strike: r.fight.strike,
        at,
        cause: (raid['fought'] as number) || (raid['line'] as number),
      },
    },
    seers,
  );
  if (fought.ended === 'on') return;
  if (fought.ended !== 'none') raid['fought'] = fought.line;
  if (fought.ended === 'broke') {
    bar(ctx, raid, fought.why, fought.line);
    raid['ended'] = 'broke';
  } else
    take(
      ctx,
      raid,
      seers.length > 0 || rung(ctx, raid),
      fought.ended === 'none' ? fought.ran : '',
      fought.ended === 'none' ? 0 : fought.off,
    );
  // Refused, those who came for their ask may fire an empty roof as they go (V-383).
  if (raid['answer'] === 'refuse' && raiders.some((x) => x['state'] === 'in'))
    throwTorch(ctx, at, raid['neighbour'] as string, (raid['fought'] || raid['line']) as number);
  walkOff(ctx, raid);
  raid['state'] = 'gone';
  leftBehind(ctx, raid);
}

/** Takes up to `want` food from the store, the most plentiful kind first; what was taken. */
export function foodFrom(
  { world, content }: SystemContext,
  want: number,
  out = false,
): [string, number][] {
  const counts = [...storeCounts(world, Object.keys(content.life.eat), out)].sort(
    (a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1),
  );
  const goods: [string, number][] = [];
  let left = want;
  for (const [k] of counts) {
    if (left <= 0) break;
    const got = fromStore(world, k, left, out);
    goods.push([k, got]);
    left -= got;
  }
  return goods;
}

/** What they carry off: food and beasts by night, else the ask; one line, naming those who keep
 * arms and would not stand (`ran`). Those magic drove off (`off`) carry nothing. */
function take(ctx: SystemContext, raid: EntityRow, seen: boolean, ran: string, off: number): void {
  const { world, content } = ctx;
  const r = content.raids;
  const up = raidersOf(world, raid).filter((x) => x['state'] === 'in').length - off;
  let goods: [string, number][];
  let beasts: number;
  if (raid['temper'] === 'hungry') {
    goods = foodFrom(ctx, r.night.carry * up);
    beasts = driveOff(ctx, Math.floor(up / r.night.beasts));
  } else {
    goods = raidAsk(raid).map(([k, n]) => [k, fromStore(world, k, n)] as [string, number]);
    beasts = driveOff(ctx, raid['beasts'] as number);
  }
  const line = ctx.emit('raid.took', {
    causes: [(raid['fought'] as number) || (raid['line'] as number)],
    data: {
      neighbour: raid['neighbour'] as string,
      goods: goodsWords(content, goods, beasts),
      unseen: seen ? '' : r.words['unseen']!,
      ran: ran ? ` ${ran}.` : '',
    },
  });
  raid['paid'] = line;
  raid['ended'] = seen ? 'took' : 'unseen';
}

/** Unseen, the first up at `night.found` finds what the night took. */
export function findLoss(ctx: SystemContext, raid: EntityRow): void {
  const { world, content } = ctx;
  if (clockAt(world.tick, content.calendar).hour < content.raids.night.found) return;
  const p = people(world).find((q) => upAndAbout(ctx, q));
  if (!p) return;
  raid['ended'] = 'took';
  const took = world.log.find((e) => e.id === raid['paid']);
  if (took?.data['goods'] === content.raids.words['nothing']) return;
  ctx.emit('raid.found', {
    causes: [raid['paid'] as number],
    actors: [p.id],
    data: {
      ...{ name: p['name'] as string, neighbour: raid['neighbour'] as string },
      goods: (took?.data['goods'] as string) ?? '',
    },
  });
}

/** A broken raid keeps that neighbour away `bar.years` (V-381 proposal). */
export function bar(ctx: SystemContext, raid: EntityRow, why: string, line: number): void {
  const { world, content } = ctx;
  const year = content.calendar.daysPerMonth * content.calendar.monthsPerYear;
  addEntity(world, 'raidBar', {
    ...{ neighbour: raid['neighbour'] as string, why, line },
    until: world.tick + content.raids.bar.years * year * TICKS_PER_DAY,
  });
}

/** Raiders left down are tended, to walk home in `home.days`; the dead are buried. */
function leftBehind(ctx: SystemContext, raid: EntityRow): void {
  const { world, content } = ctx;
  const all = raidersOf(world, raid);
  const down = all.filter((x) => x['state'] === 'down');
  const neighbour = raid['neighbour'] as string;
  const cause = raid['fought'] as number;
  if (down.length) {
    ctx.emit('raid.tended', {
      causes: [cause],
      data: { names: list(down.map((x) => x['name'] as string)), neighbour },
    });
    for (const x of down) x['until'] = world.tick + content.raids.home.days * TICKS_PER_DAY;
  }
  for (const x of all.filter((y) => y['state'] === 'dead')) {
    ctx.emit('raid.buried', { causes: [cause], data: { name: x['name'] as string, neighbour } });
    x['state'] = 'buried';
  }
}

/** Raiders tended long enough walk home. */
export function sendHome(ctx: SystemContext): void {
  for (const x of ctx.world.entities['raider'] ?? []) {
    if (x['state'] !== 'down' || ctx.world.tick < (x['until'] as number)) continue;
    // Struck down in a fight still going on: nobody has tended them yet.
    if (boutOf(ctx.world, x.id)) continue;
    const raid = (ctx.world.entities['raid'] ?? []).find((r) => r.id === x['raid']);
    ctx.emit('raid.home', {
      causes: [(raid?.['fought'] as number) || 0].filter((c) => c > 0),
      data: { name: x['name'] as string, neighbour: x['home'] as string },
    });
    x['state'] = 'home';
  }
}
