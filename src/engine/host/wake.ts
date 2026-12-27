// What wakes the dead (V-434 q5): a necromancer who has raised someone is cast out or worn out, or
// the miners open the old dark of the deepest level (below `below.woke`). Nothing else does: the
// storyteller never draws it. They rise at the next dusk; where no grave can open, one line says why.
import type { EntityRow, SimEvent } from '../core/index.ts';
import { clockAt, list } from '../core/index.ts';
import { onGround } from '../build/index.ts';
import { addEntity, personOf, tableOf } from '../entity/index.ts';
import { linesAfter } from '../log/index.ts';
import { burning } from '../rite/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { goalOf, setOut, type Goal } from './goal.ts';
import { countWords, fillWords, nameInLife, restless, walkersOfHost } from './tables.ts';

/** Why line `e` wakes the dead, in words, or undefined when it does not. */
function whyWoken(ctx: SystemContext, e: SimEvent): string | undefined {
  const { world, content } = ctx;
  const { words, paths, ends } = content.host;
  if (e.type === 'below.woke')
    return fillWords(words['why.deep']!, { level: String(e.data['level']) });
  if (e.type !== 'dark.ended' || !paths.includes(String(e.data['path']))) return undefined;
  const by = e.actors[0]!;
  const row = tableOf(world, 'path').find(
    (r) => r['person'] === by && r['path'] === e.data['path'] && r['ended'] === e.tick,
  );
  const end = String(row?.['end'] ?? '');
  // Only one who has raised the dead (a beast has no `of`): sitting and speaking wake nothing.
  if (!ends.includes(end) || !tableOf(world, 'raised').some((r) => r['by'] === by && r['of']))
    return undefined;
  const name = String(e.data['name']);
  return fillWords(words['why.path']!, { name, end: words[`end.${end}`]! });
}

/** Hourly: new lines that wake the dead. One host at a time: another waits its turn as `due`. */
export function listen(ctx: SystemContext): void {
  const { world, state } = ctx;
  const fresh = linesAfter(world.log, state['seen'] ?? 0);
  if (!fresh.length) return;
  state['seen'] = fresh.at(-1)!.id;
  for (const e of fresh) {
    const why = whyWoken(ctx, e);
    if (why) wake(ctx, e.id, why);
  }
}

/** The dead are woken by `line`: they rise at the next dusk. */
export function wake(ctx: SystemContext, line: number, why: string): void {
  addEntity(ctx.world, 'host', {
    ...{
      woke: line,
      why,
      state: 'due',
      nights: 0,
      rose: 0,
      night: 0,
      cairn: 0,
      seen: [],
      ran: 0,
      short: 0,
    },
  });
}

/** The graves that open: filled, a grown-up's, under no cairn, their dead not laid for good before
 * nor out at a necromancer's work. */
function openGraves(ctx: SystemContext): EntityRow[] {
  const { world } = ctx;
  const out = new Set(
    tableOf(world, 'raised')
      .filter((r) => (r['until'] as number) > world.tick)
      .map((r) => r['of']),
  );
  const laid = new Set(
    tableOf(world, 'walker')
      .filter((w) => w['state'] === 'laid')
      .map((w) => w['grave']),
  );
  return onGround(world).filter(
    (g) =>
      g['state'] === 'filled' &&
      !g['young'] &&
      g['rite'] !== 'cairn' &&
      !out.has(g['person']) &&
      !laid.has(g.id) &&
      personOf(world, g['person']),
  );
}

/** Dusk: the woken rise, or those who walked last night rise again. */
export function dusk(ctx: SystemContext, host: EntityRow): void {
  if (host['state'] === 'due') firstNight(ctx, host);
  else nextNight(ctx, host);
}

/** What each makes for, in words; those with nobody to seek said together. */
function goesWords(ctx: SystemContext, rows: readonly { to: Goal; dead: EntityRow }[]): string {
  const { words } = ctx.content.host;
  const named = (r: { dead: EntityRow }) => r.dead['name'] as string;
  const said = rows
    .filter((r) => r.to.to)
    .map((r) =>
      fillWords(words[`goes.${r.to.goal}`]!, {
        ...{ dead: named(r), name: r.to.name, their: r.to.their },
      }),
    );
  const green = rows.filter((r) => !r.to.to).map(named);
  if (green.length)
    said.push(
      fillWords(words['goes.green']!, {
        ...{ dead: list(green), make: green.length > 1 ? 'make' : 'makes' },
      }),
    );
  return said.join('; ');
}

function firstNight(ctx: SystemContext, host: EntityRow): void {
  const { world, content } = ctx;
  const { words } = content.host;
  const graves = burning(ctx) ? [] : openGraves(ctx);
  if (!graves.length) {
    const why = burning(ctx) ? 'burn' : onGround(world).length ? 'cairn' : 'grave';
    host['state'] = 'over';
    ctx.emit('host.still', {
      causes: [host['woke'] as number],
      data: { why: words[`still.${why}`]! },
    });
    return;
  }
  const causes = new Set([host['woke'] as number]);
  const rows = graves.map((g) => {
    const to = goalOf(ctx, g);
    const dead = personOf(world, g['person'])!;
    for (const c of [g['buried'] as number, to.line]) if (c > 0) causes.add(c);
    return { g, to, dead };
  });
  const line = ctx.emit('host.rose', {
    causes: [...causes],
    actors: rows.map((r) => r.dead.id),
    data: {
      ...{ count: countWords(content, rows.length), why: host['why'] as string },
      ...{ goes: goesWords(ctx, rows), nights: content.host.nights },
    },
  });
  Object.assign(host, { state: 'walk', rose: line, night: line });
  for (const { g, to, dead } of rows) {
    const id = addEntity(world, 'walker', {
      ...{ host: host.id, grave: g.id, person: dead.id },
      ...{ name: fillWords(words['name']!, { name: dead['name'] as string }) },
      ...{ x: g['x']!, y: g['y']!, z: 0, state: 'in', hurt: '', path: [], stride: 0 },
      ...{ goal: to.goal, to: to.to, gx: to.at.x, gy: to.at.y, stood: 0, met: 0 },
    });
    setOut(
      ctx,
      walkersOfHost(world, host).find((w) => w.id === id)!,
    );
  }
}

function nextNight(ctx: SystemContext, host: EntityRow): void {
  const { world, content } = ctx;
  const up = restless(world, host);
  host['night'] = ctx.emit('host.again', {
    causes: [host['rose'] as number],
    actors: up.map((w) => w['person'] as number),
    data: {
      ...{
        count: countWords(content, up.length),
        names: list(up.map((w) => nameInLife(world, w))),
      },
      night: (host['nights'] as number) + 1,
    },
  });
  host['state'] = 'walk';
  for (const w of up) {
    const g = tableOf(world, 'grave').find((x) => x.id === w['grave'])!;
    const to = goalOf(ctx, g);
    // Said again only of someone new it seeks.
    if (to.to !== w['to'] || to.goal !== w['goal']) w['stood'] = 0;
    Object.assign(w, { goal: to.goal, to: to.to, gx: to.at.x, gy: to.at.y });
    Object.assign(w, { state: 'in', met: 0 });
    setOut(ctx, w);
  }
}

/** Whether it is first light: the dead still walking turn back, once their last fight is done. */
export const isLight = (ctx: SystemContext): boolean =>
  clockAt(ctx.world.tick, ctx.content.calendar).hour === ctx.content.host.night.to;

/** Whether it is the hour they rise. */
export const isHour = (ctx: SystemContext, hour: number): boolean =>
  ctx.world.tick % 60 === 0 && clockAt(ctx.world.tick, ctx.content.calendar).hour === hour;
