// Where fires come from (V-383 q1): the storyteller's fire day needs a real spark in a dry spell: a lit
// hearth in a thatched house nobody is in, or a forge or oven worked beside thatch; lightning after
// the quiet first year; and raiders refused, who may fire an empty roof, never one with someone in.
import { streamFor, TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { alive } from '../entity/index.ts';
import { cheb } from '../core/index.ts';
import { gapOf, housesOf, inRect, mainOf, piecesOf, rectOf, type Rect } from '../build/index.ts';
import { firesOf, pieceOfFire } from '../fire/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { threatsDue } from '../story/index.ts';
import { begin, thatchNow, type Spark } from './begin.ts';
import { skyNow, thingsNow, type Thing } from './things.ts';

/** Whether anyone stands in the house `ref` is a row of. */
function manned(ctx: SystemContext, ref: number): boolean {
  const { world } = ctx;
  const h = housesOf(world).find((r) => r.id === ref)!;
  const main = mainOf(world, h).id;
  const rects = housesOf(world)
    .filter((r) => mainOf(world, r).id === main)
    .map(rectOf);
  return alive(world).some(
    (p) => p['z'] === 0 && rects.some((r) => inRect(r, p['x'] as number, p['y'] as number)),
  );
}

const tileOf = (r: EntityRow): Rect => ({ x: r['x'] as number, y: r['y'] as number, w: 1, h: 1 });

/** Every spark that could set thatch alight this hour. */
export function sparksNow(ctx: SystemContext, causes: readonly number[]): Spark[] {
  const { world, content } = ctx;
  const out: Spark[] = [];
  const roofs = thatchNow(ctx).filter((t) => skyNow(world, t) === 'dry');
  for (const f of firesOf(world)) {
    if (!f['lit']) continue;
    const piece = pieceOfFire(world, f);
    if (!piece || piece['z'] !== 0) continue;
    const thing = roofs.find((t) => inRect(t, piece['x'] as number, piece['y'] as number));
    if (!thing || manned(ctx, thing.ref)) continue;
    const h = housesOf(world).find((r) => r.id === thing.ref)!;
    const by = mainOf(world, h)['owner'] as number;
    out.push({ kind: 'hearth', thing, by, causes: [...causes, f['line'] as number] });
  }
  for (const kind of content.blaze.sparks.pieces)
    for (const piece of piecesOf(world, kind)) {
      const by = worker(ctx, piece);
      const near = roofs.find((t) => gapOf(t, tileOf(piece)) <= content.blaze.sparks.beside);
      if (by && near && piece['z'] === 0)
        out.push({ kind: kind as Spark['kind'], thing: near, by: by.id, causes });
    }
  return out;
}

/** Who works at `piece` now: at work and beside it. */
const worker = (ctx: SystemContext, piece: EntityRow): EntityRow | undefined =>
  alive(ctx.world).find(
    (p) =>
      p['doing'] === 'work' &&
      p['z'] === piece['z'] &&
      !(p['path'] as number[]).length &&
      cheb(
        { x: p['x'] as number, y: p['y'] as number, z: 0 },
        { x: piece['x'] as number, y: piece['y'] as number, z: 0 },
      ) <= 1,
  );

/** Hourly: a due fire is taken at the first real spark, while the spell stays dry. */
export function takeFireDay(ctx: SystemContext): void {
  const { world, content } = ctx;
  const due = threatsDue(world, 'fire')[0];
  if (!due || (world.systems['weather']?.['dryRun'] ?? 0) < content.blaze.dry) return;
  const sparks = sparksNow(ctx, [due['line'] as number]);
  if (!sparks.length) return;
  begin(ctx, ctx.rng().pick(sparks));
  due['state'] = 'taken';
}

/** Lightning on a roof after the quiet first year (before it, build `storms.ts` burns that one). */
export function lightning(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const w = world.systems['weather'];
  const bolt = w?.['bolt'] ?? 0;
  if (!bolt || bolt === state['boltSeen']) return;
  state['boltSeen'] = bolt;
  if (!w?.['roof'] || Math.floor(world.tick / TICKS_PER_DAY) < content.storyteller.quietYear)
    return;
  const roofs = thatchNow(ctx);
  if (roofs.length)
    begin(ctx, { kind: 'lightning', thing: ctx.rng().pick(roofs), by: 0, causes: [bolt] });
}

/** The nearest thatch to (x, y) with nobody inside, of those `ok`. */
function thatchBy(
  ctx: SystemContext,
  at: { x: number; y: number },
  ok: (t: Thing) => boolean,
): Thing | undefined {
  const spot = { ...at, w: 1, h: 1 };
  return thatchNow(ctx, (t) => ok(t) && !manned(ctx, t.ref)).sort(
    (a, b) => gapOf(a, spot) - gapOf(b, spot) || a.ref - b.ref,
  )[0];
}

/** Raiders refused may fire the nearest thatch to (x, y) with nobody inside (raid `come.ts`). */
export function throwTorch(
  ctx: SystemContext,
  at: { x: number; y: number },
  neighbour: string,
  cause: number,
): void {
  if (!streamFor(ctx.world, 'blaze').chance(ctx.content.blaze.torch)) return;
  const thing = thatchBy(ctx, at, (t) => skyNow(ctx.world, t) !== 'snow');
  if (thing) begin(ctx, { kind: 'torch', thing, by: 0, causes: [cause], neighbour });
}

/** A dragon (P8 Slice 9) burns the nearest thatch to (x, y) with nobody inside, else a hay rick;
 * nothing under snow. */
export function dragonFire(
  ctx: SystemContext,
  at: { x: number; y: number },
  name: string,
  cause: number,
): void {
  const { world, content } = ctx;
  const bare = (t: Thing) => skyNow(world, t) !== 'snow';
  const thing =
    thatchBy(ctx, at, bare) ?? thingsNow(world, content).find((t) => t.what === 'rick' && bare(t));
  if (thing) begin(ctx, { kind: 'dragon', thing, by: 0, causes: [cause], neighbour: name });
}

/** A flame lash cast in the fight at (x, y) by `by` may light dry thatch within `near` tiles, as
 * likely as a burning thing beside it would in a minute; never a house with someone in it. */
export function strayFlame(
  ctx: SystemContext,
  at: { x: number; y: number },
  near: number,
  by: number,
  cause: number,
): void {
  const spot = { ...at, w: 1, h: 1 };
  const dry = (t: Thing) => skyNow(ctx.world, t) === 'dry' && gapOf(t, spot) <= near;
  const thing = thatchBy(ctx, at, dry);
  if (!thing || streamFor(ctx.world, 'blaze').int(ctx.content.blaze.things['thatch']!.dry)) return;
  begin(ctx, { kind: 'spell', thing, by, causes: [cause] });
}
