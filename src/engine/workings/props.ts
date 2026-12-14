// Props (6F Slice 6, V-295 q5): every tile dug below ground is noted; a miner sets a prop of one
// log while logs can be reached and no standing prop holds the tile, else digs on and the tunnel
// stands unpropped, with a line. Props rot after `rot` days; the miners renew those in workings
// still in use, and old workings lose theirs.
import { TICKS_PER_DAY, type EntityRow, type WorldState } from '../core/index.ts';
import { addEntity } from '../entity/index.ts';
import { itemsOf, inStore, takeFrom } from '../goods/index.ts';
import { shaftsOf } from '../mine/index.ts';
import { able, people, skillOf } from '../band/index.ts';
import { canReach, type Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { cheb, dugOf, held, propsOf } from './tables.ts';
import { breach } from './flood.ts';
import { cleared } from './fall.ts';
import { deepEnd } from './air.ts';

export const dayOf = (world: WorldState): number => Math.floor(world.tick / TICKS_PER_DAY);

/** The shaft whose workings a dug tile belongs to: the one the digger works for, else the
 * nearest one reaching that level; 0 for none. */
export function workingOf(world: WorldState, p: EntityRow, at: Spot): number {
  const live = shaftsOf(world).filter((s) => s['state'] !== 'sent');
  if (live.some((s) => s.id === p['plan'])) return p['plan'] as number;
  let best = 0;
  let far = Infinity;
  for (const s of live) {
    if ((s['depth'] as number) < at.z) continue;
    const d = cheb({ x: s['x'] as number, y: s['y'] as number }, { x: at.x, y: at.y });
    if (d < far) [best, far] = [s.id, d];
  }
  return best;
}

/** A working in words: "iron workings", "cellar", or "old workings" for none. */
export function workingName(ctx: SystemContext, shaft: number): string {
  const row = shaftsOf(ctx.world).find((s) => s.id === shaft);
  const metal = row?.['metal'] as string | undefined;
  if (!metal) return 'old workings';
  return ctx.content.features.some((f) => f.id === metal) ? `${metal} workings` : 'cellar';
}

/** A tile on level 1 or below was dug by `p` under `line` (it was `rock` before): noted, propped
 * if it can be, a fall there cleared, and groundwater broken into floods the working. Call before
 * the ground round it is shown (`openAround`), so fresh groundwater is still unknown. */
export function noteDug(
  ctx: SystemContext,
  p: EntityRow,
  at: Spot,
  line: number,
  rock: number,
): void {
  if (at.z < 1) return;
  const { world, content } = ctx;
  const dial = content.seasons.under.prop;
  const shaft = workingOf(world, p, at);
  cleared(ctx, p, at, line);
  let bare = 0;
  if (!held(world, dial.hold, at.x, at.y, at.z)) {
    const log = logNear(ctx, p, dial.item);
    if (log) {
      takeFrom(world, log, 1);
      const set = ctx.emit('mine.propped', {
        causes: [line],
        actors: [p.id],
        data: { name: p['name'] as string, level: at.z },
      });
      addEntity(world, 'prop', {
        ...{ ...at, shaft, day: dayOf(world), state: 'up', line: set },
      });
    } else bare = bareLine(ctx, p, at, shaft, line);
  }
  addEntity(world, 'dug', { ...at, rock, shaft, line, bare });
  breach(ctx, p, at, line, shaft);
  deepEnd(ctx, p, at, line, shaft);
}

/** The nearest stack of logs `p` can reach that no one holds, one in a store before one lying
 * out; a last log someone may be going for is left to them. */
function logNear(ctx: SystemContext, p: EntityRow, kind: string): EntityRow | undefined {
  const { world, content } = ctx;
  const from = { x: p['x'] as number, y: p['y'] as number, z: p['z'] as number };
  const sought = new Set(people(world).map((q) => q['target'] as number));
  let best: EntityRow | undefined;
  let far = Infinity;
  for (const i of itemsOf(world)) {
    if (i['kind'] !== kind || i['holder'] || (sought.has(i.id) && i['count'] === 1)) continue;
    const at = { x: i['x'] as number, y: i['y'] as number, z: i['z'] as number };
    const d =
      cheb({ x: at.x, y: at.y }, { x: from.x, y: from.y }) * 2 +
      (inStore(world, at.x, at.y, at.z) ? 0 : 1);
    if (d < far && canReach(content, world.map, from, at)) [best, far] = [i, d];
  }
  return best;
}

/** The line that says a stretch is dug unpropped: the stretch's last unpropped tile's, when that
 * lies beside this one, else a new line. */
function bareLine(ctx: SystemContext, p: EntityRow, at: Spot, shaft: number, line: number): number {
  const last = dugOf(ctx.world)
    .filter((d) => d['shaft'] === shaft && d['z'] === at.z)
    .at(-1);
  const near =
    last && cheb({ x: last['x'] as number, y: last['y'] as number }, { x: at.x, y: at.y }) <= 1;
  if (near && (last['bare'] as number) > 0) return last['bare'] as number;
  return ctx.emit('mine.unpropped', {
    causes: [line],
    actors: [p.id],
    data: { name: p['name'] as string, level: at.z },
  });
}

/** Whether a shaft's workings are still in use: a live shaft, or a cellar. */
const inUse = (world: WorldState, shaft: number): boolean => {
  const row = shaftsOf(world).find((s) => s.id === shaft);
  return !!row && !['sent', 'spent'].includes(row['state'] as string);
};

/** The miner who renews props: the living one able to mine with the most skill at it. */
function renewer(ctx: SystemContext): EntityRow | undefined {
  const { world, content } = ctx;
  const job = content.work.mine.job;
  const skill = content.jobs.find((j) => j.id === job)?.skill ?? '';
  let best: EntityRow | undefined;
  for (const q of people(world)) {
    if (q['status'] !== 'alive' || !able(content, q, job)) continue;
    if (!best || skillOf(world, q, skill) > skillOf(world, best, skill)) best = q;
  }
  return best;
}

/** Logs lying in the stores, in row order. */
const storedLogs = (world: WorldState, kind: string): EntityRow[] => {
  const sought = new Set(people(world).map((q) => q['target'] as number));
  return itemsOf(world).filter(
    (i) =>
      i['kind'] === kind &&
      !i['holder'] &&
      !(sought.has(i.id) && i['count'] === 1) &&
      inStore(world, i['x'] as number, i['y'] as number, i['z'] as number),
  );
};

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/** Daily: props past `rot` days rot; in workings still in use the best miner renews rotted ones
 * from the logs in store; one line per working for those renewed and for those left rotted. */
export function rotProps(ctx: SystemContext): void {
  const { world, content } = ctx;
  const dial = content.seasons.under.prop;
  const day = dayOf(world);
  const fresh = new Set<number>();
  for (const r of propsOf(world))
    if (r['state'] === 'up' && day - (r['day'] as number) >= dial.rot) {
      r['state'] = 'rotted';
      fresh.add(r.id);
    }
  const groups = new Map<string, EntityRow[]>();
  for (const r of propsOf(world).filter((x) => x['state'] === 'rotted')) {
    const key = `${r['shaft'] as number}:${r['z'] as number}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  const who = renewer(ctx);
  for (const rows of groups.values()) {
    const shaft = rows[0]!['shaft'] as number;
    const level = rows[0]!['z'] as number;
    const what = workingName(ctx, shaft);
    const left = who && inUse(world, shaft) ? renew(ctx, who, rows, what) : rows;
    const news = left.filter((r) => fresh.has(r.id));
    if (!news.length) continue;
    ctx.emit('mine.propsRotted', {
      causes: news.map((r) => r['line'] as number),
      data: { count: plural(news.length, 'prop', 'props'), what, level },
    });
  }
}

/** `who` renews rotted props from the logs in store, one log each; returns those left. */
function renew(ctx: SystemContext, who: EntityRow, rows: EntityRow[], what: string): EntityRow[] {
  const { world, content } = ctx;
  const kind = content.seasons.under.prop.item;
  const logs = storedLogs(world, kind);
  const done: EntityRow[] = [];
  for (const r of rows) {
    const log = logs.find((l) => (l['count'] as number) > 0);
    if (!log) break;
    takeFrom(world, log, 1);
    done.push(r);
  }
  if (!done.length) return rows;
  const line = ctx.emit('mine.propsRenewed', {
    causes: done.map((r) => r['line'] as number),
    actors: [who.id],
    data: {
      name: who['name'] as string,
      count: plural(done.length, 'prop', 'props'),
      what,
      level: rows[0]!['z'] as number,
      logs: plural(done.length, 'log', 'logs'),
    },
  });
  for (const r of done) Object.assign(r, { state: 'up', day: dayOf(world), line });
  return rows.filter((r) => !done.includes(r));
}
