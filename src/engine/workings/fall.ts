// Cave-ins (6F Slice 6, V-295 q5, q7): each day an unpropped tunnel tile may fall, three times
// as likely in a wet run or after a thaw. The tile is rock again (dug again like rock); whoever is
// under it is hurt as in a rock fall, one in ten killed; anyone cut off beyond it waits until the
// others dig through. The line names the missing or rotted props and the logs held.
import { greenOf } from '../build/index.ts';
import type { EntityRow, RngStream } from '../core/index.ts';
import { addEntity, people, removeEntity } from '../entity/index.ts';
import { haveOf, inStore, itemsOf } from '../goods/index.ts';
import { die, wound } from '../health/index.ts';
import { diggable, layerOf, setTile } from '../map/index.ts';
import { reachFrom, walkAt, type Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { cheb, dugOf, fallsOf, held, propsOf } from './tables.ts';
import { stepClear } from './knock.ts';

/** The living people standing on level 1 or below. */
const below = (ctx: SystemContext): EntityRow[] =>
  people(ctx.world).filter((q) => q['status'] === 'alive' && (q['z'] as number) > 0);

/** Names in a list: "Ana", "Ana and Bran", "Ana, Bran and Col". */
const names = (rows: readonly EntityRow[]): string => {
  const n = rows.map((r) => r['name'] as string);
  return n.length < 2 ? (n[0] ?? '') : `${n.slice(0, -1).join(', ')} and ${n.at(-1)}`;
};

/** Those below who cannot reach the green. */
function cutOff(ctx: SystemContext): EntityRow[] {
  const { world, content } = ctx;
  const g = greenOf(world);
  return below(ctx).filter((q) => {
    const at = { x: q['x'] as number, y: q['y'] as number, z: q['z'] as number };
    return !reachFrom(content, world.map, at)({ x: g.x, y: g.y, z: 0 });
  });
}

/** Whether the weather makes a fall likelier today: a wet run or a thaw (snow melting). */
function badWeather(ctx: SystemContext): boolean {
  const w = ctx.world.systems['weather'] ?? {};
  const dial = ctx.content.seasons.under.fall;
  const thaw = ((w['meltDays'] as number) ?? 0) & ((1 << dial.thaw) - 1);
  return ((w['wetRun'] as number) ?? 0) >= dial.wet || thaw !== 0;
}

/** Whether the dug tile still stands open as it was dug (not cut into a stair or fallen). */
function standing(ctx: SystemContext, d: EntityRow): boolean {
  const { world, content } = ctx;
  const layer = layerOf(world.map, d['z'] as number);
  const i = (d['y'] as number) * world.map.width + (d['x'] as number);
  const kind = layer && content.terrain.kinds[layer.tiles[i]!];
  const u = content.terrain.generator.underground;
  if (!kind || diggable(kind) || [u.shaft, u.stairs, u.stairsUp, u.stairsDown].includes(kind.id))
    return false;
  return walkAt(content, world.map, d['z'] as number, i) > 0;
}

/** Daily: each unpropped dug tile may fall. */
export function caveIns(ctx: SystemContext): void {
  const { world, content } = ctx;
  const dial = content.seasons.under;
  const rng = ctx.rng();
  const per = badWeather(ctx) ? dial.fall.times : 1;
  for (const d of [...dugOf(world)]) {
    const [x, y, z] = [d['x'] as number, d['y'] as number, d['z'] as number];
    // A store dug below (a cellar) keeps its shape: its goods are not buried.
    if (held(world, dial.prop.hold, x, y, z) || inStore(world, x, y, z)) continue;
    if (rng.int(dial.fall.odds) >= per) continue;
    if (!standing(ctx, d)) {
      removeEntity(world, 'dug', d.id);
      continue;
    }
    fallIn(ctx, d, rng, per > 1);
  }
}

/** Why it fell, the props it lacked, and the lines behind that. */
function whyFell(
  ctx: SystemContext,
  d: EntityRow,
  wet: boolean,
): { why: string; causes: number[] } {
  const { world, content } = ctx;
  const hold = content.seasons.under.prop.hold;
  const rotted = propsOf(world).filter(
    (r) =>
      r['state'] === 'rotted' &&
      r['z'] === d['z'] &&
      cheb(
        { x: r['x'] as number, y: r['y'] as number },
        { x: d['x'] as number, y: d['y'] as number },
      ) <= hold,
  );
  const why = rotted.length
    ? 'its props had rotted and nobody renewed them'
    : (d['bare'] as number) > 0
      ? 'no prop held it: it was dug while no logs could be had'
      : 'no prop held it';
  const spell = (world.systems['weather']?.['spell'] as number | undefined) ?? 0;
  const causes = [
    d['line'] as number,
    d['bare'] as number,
    ...rotted.map((r) => r['line'] as number),
  ];
  return { why, causes: [...causes, ...(wet ? [spell] : [])].filter((c) => c > 0) };
}

/** The open tiles beside `at`, those that reach the green first (none off the map). */
function besideOpen(ctx: SystemContext, at: Spot): Spot[] {
  const { world, content } = ctx;
  const map = world.map;
  const g = greenOf(world);
  const out: Spot[] = [];
  for (const [dx, dy] of [
    [0, -1],
    [-1, 0],
    [1, 0],
    [0, 1],
  ] as const) {
    const [x, y] = [at.x + dx, at.y + dy];
    if (x < 0 || y < 0 || x >= map.width || y >= map.height) continue;
    if (walkAt(content, map, at.z, y * map.width + x) > 0) out.push({ x, y, z: at.z });
  }
  const home = (s: Spot) => (reachFrom(content, map, s)({ x: g.x, y: g.y, z: 0 }) ? 0 : 1);
  return out.sort((a, b) => home(a) - home(b));
}

/** Whoever and whatever lay on the fallen tile goes to open ground beside it (the green's side
 * first): nobody and nothing is left inside the rock. With nowhere open, they stay. */
function shift(ctx: SystemContext, at: Spot, under: readonly EntityRow[]): void {
  const to = besideOpen(ctx, at)[0];
  if (!to) return;
  for (const q of under) Object.assign(q, { x: to.x, y: to.y, path: [], stride: 0 });
  for (const i of itemsOf(ctx.world))
    if (!i['holder'] && i['x'] === at.x && i['y'] === at.y && i['z'] === at.z)
      Object.assign(i, { x: to.x, y: to.y });
}

/** The tile falls: rock again under the line, its people hurt, the cut-off named. */
function fallIn(ctx: SystemContext, d: EntityRow, rng: RngStream, wet: boolean): void {
  const { world, content } = ctx;
  const at: Spot = { x: d['x'] as number, y: d['y'] as number, z: d['z'] as number };
  const under = below(ctx).filter((q) => q['x'] === at.x && q['y'] === at.y && q['z'] === at.z);
  const before = new Set(cutOff(ctx).map((q) => q.id));
  const { why, causes } = whyFell(ctx, d, wet);
  const logs = haveOf(world, content, content.seasons.under.prop.item);
  // The rock goes back first, so who is cut off can be read for the line; the tile then cites it.
  setTile(ctx, at.x, at.y, d['rock'] as number, d['line'] as number, at.z);
  shift(ctx, at, under);
  const cut = cutOff(ctx).filter((q) => !before.has(q.id));
  const { hurt: struck, clear } = stepClear(ctx, under, rng);
  const line = ctx.emit('mine.fellIn', {
    causes,
    actors: [...under, ...cut].map((q) => q.id),
    data: {
      ...{ level: at.z, x: at.x, y: at.y, why },
      logs: logs ? `${logs} logs are held` : 'no logs are held',
      hurt: hurtWords(ctx, struck, clear),
      cut: cut.length ? ` ${names(cut)} ${cut.length > 1 ? 'are' : 'is'} cut off beyond it.` : '',
    },
  });
  layerOf(world.map, at.z)!.tileCauses[at.y * world.map.width + at.x] = line;
  removeEntity(world, 'dug', d.id);
  addEntity(world, 'fall', { ...at, line, state: 'open', cut: cut.map((q) => q.id) });
  for (const q of struck) hurt(ctx, q, at, line, rng);
}

/** Who was under it, and who heard the knockers and stepped clear (V-272 q8). */
function hurtWords(ctx: SystemContext, struck: readonly EntityRow[], clear: readonly EntityRow[]) {
  const under = struck.length
    ? ` ${names(struck)} ${struck.length > 1 ? 'were' : 'was'} under it.`
    : '';
  const heard = ctx.content.seasons.under.knock.heard.replace('{names}', names(clear));
  return under + (clear.length ? heard : '');
}

/** Someone under a fall is hurt, or killed one time in `killed`. */
function hurt(ctx: SystemContext, q: EntityRow, at: Spot, line: number, rng: RngStream): void {
  const { content } = ctx;
  const dial = content.seasons.under.fall;
  if (rng.int(dial.killed) === 0) {
    die(ctx, q, dial.hurt.died, [line], `on level ${at.z}`);
    return;
  }
  const acc = dial.hurt;
  const sevs = content.health.severities;
  const severity = rng.weighted(sevs.map((s) => [s.id, s.share] as const));
  wound(
    ctx,
    q,
    {
      ...{ part: rng.pick(acc.parts), kind: acc.wound, severity, what: acc.what },
      ...{ where: acc.where, place: acc.at },
    },
    [line],
    false,
  );
}

/** A fall at the tile `p` just dug is cleared: a line naming whoever it freed. */
export function cleared(ctx: SystemContext, p: EntityRow, at: Spot, line: number): void {
  const fall = fallsOf(ctx.world).find(
    (f) => f['x'] === at.x && f['y'] === at.y && f['z'] === at.z && f['state'] === 'open',
  );
  if (!fall) return;
  const ids = fall['cut'] as number[];
  const freed = people(ctx.world).filter((q) => ids.includes(q.id) && q['status'] === 'alive');
  ctx.emit('mine.dugThrough', {
    causes: [fall['line'] as number, line],
    actors: [p.id, ...freed.map((q) => q.id)],
    data: {
      name: p['name'] as string,
      level: at.z,
      freed: freed.length ? `: ${names(freed)} ${freed.length > 1 ? 'are' : 'is'} free` : '',
    },
  });
  removeEntity(ctx.world, 'fall', fall.id);
}
