// A fire begins (V-383 q1): its first line names the spark, whose fire it was and the weather.
import type { EntityRow } from '../core/index.ts';
import { addEntity, entityOf } from '../entity/index.ts';
import { waterSpots } from '../build/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { blazeNow, burningNow } from './tables.ts';
import { called, skyNow, thingsNow, type Thing } from './things.ts';

export interface Spark {
  kind: 'hearth' | 'forge' | 'oven' | 'lightning' | 'torch' | 'spell' | 'dragon';
  thing: Thing;
  /** Whose fire it was (0: nobody's). */
  by: number;
  causes: readonly number[];
  /** The neighbour who threw a torch, or the dragon. */
  neighbour?: string;
}

/** Sets thing `t` burning in fire `blaze`, by `line`. */
export function catchFire(ctx: SystemContext, blaze: number, t: Thing, line: number): number {
  return addEntity(ctx.world, 'burning', {
    ...{ blaze, what: t.what, ref: t.ref, x: t.x, y: t.y, w: t.w, h: t.h, burn: t.burn },
    ...{ at: ctx.world.tick, wet: 0, ended: '', goods: 0, line },
  });
}

/** The words for the weather a fire starts in. */
function weatherWords(ctx: SystemContext, t: Thing): string {
  const w = ctx.content.blaze.words;
  if (skyNow(ctx.world, t) === 'rain') return w['rain']!;
  const days = ctx.world.systems['weather']?.['dryRun'] ?? 0;
  return days >= ctx.content.blaze.dry ? w['dry']!.replace('{days}', String(days)) : '';
}

/** The water nearest `t` that can be drawn now, if any. */
function waterFor(ctx: SystemContext, t: Thing): { wx: number; wy: number } {
  const [cx, cy] = [t.x + Math.floor(t.w / 2), t.y + Math.floor(t.h / 2)];
  let best = { wx: -1, wy: -1 };
  let far = Infinity;
  for (const s of waterSpots(ctx.world, ctx.content)) {
    const d = Math.max(Math.abs(s.x - cx), Math.abs(s.y - cy));
    if (d < far) [far, best] = [d, { wx: s.x, wy: s.y }];
  }
  return best;
}

/** Begins a fire with its `blaze.began` line; one already burning takes the new spark in. */
export function begin(ctx: SystemContext, s: Spark): EntityRow {
  const { world, content } = ctx;
  const words = content.blaze.words;
  const by = s.by ? (entityOf(world, 'person', s.by)?.['name'] as string | undefined) : undefined;
  const line = ctx.emit('blaze.began', {
    causes: s.causes.filter((c) => c > 0),
    actors: by ? [s.by] : [],
    data: {
      spark: words[s.kind]!.replace('{neighbour}', s.neighbour ?? '').replace('{name}', by ?? ''),
      // A spell's spark names its caster already.
      whose: by && s.kind !== 'spell' ? words['whose']!.replace('{name}', by) : '',
      what: called(world, content, s.thing),
      weather: weatherWords(ctx, s.thing),
    },
  });
  const now = blazeNow(world);
  if (now) {
    catchFire(ctx, now.id, s.thing, line);
    return now;
  }
  const { wx, wy } = waterFor(ctx, s.thing);
  const id = addEntity(world, 'blaze', {
    ...{ kind: s.kind, line, at: world.tick, house: s.thing.ref, by: s.by, state: 'burning' },
    ...{ cry: 0, bell: 0, ring: 0, wx, wy, buckets: 0, fought: [], out: 0 },
  });
  catchFire(ctx, id, s.thing, line);
  return entityOf(world, 'blaze', id)!;
}

/** The thatched roofs standing now and not on fire, those with nobody inside if `empty`. */
export function thatchNow(ctx: SystemContext, empty?: (t: Thing) => boolean): Thing[] {
  const lit = new Set(
    burningNow(ctx.world).map((t) => `${t['what'] as string}${t['ref'] as number}`),
  );
  return thingsNow(ctx.world, ctx.content).filter(
    (t) => t.what === 'roof' && !lit.has(t.what + t.ref) && (!empty || empty(t)),
  );
}
