// Making a hearth (P3.6, V-041, V-049): the colony plans hearths (build/hearths.ts); builders make
// them, so a hearth is a row of the Work sheet's Building kind. A free person able to build takes
// up the nearest planned hearth they can fetch stone for and works it where it stands, through the
// same making flow as furniture (carpentry.ts `furnishing`), with the job word `hearth` on them.
import type { EngineContent, EntityRow, WorldState } from '../core/index.ts';
import {
  furnitureKind,
  furnitureLacks,
  furnitureOf,
  HEARTH,
  roomAt,
  strainWorks,
  WELL,
  wellsOf,
  buildWantOf,
  DEFENCE_KIND,
  openPlans,
} from '../build/index.ts';
import { firesOf, pieceOfFire, placeOf, reachOf } from '../fire/index.ts';
import { isShrine } from '../faith/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { stackOf } from './build.ts';
import { furnishing } from './carpentry.ts';
import { able, levelOf, outranked, priorityLine, people, spotOf } from '../band/index.ts';

/** Whether the Defences row's works wait (P8 Slice 3 part 2): the row stands after the Houses row
 * and a house's plans are open. */
function defenceWaits(world: WorldState, content: EngineContent): boolean {
  const row = buildWantOf(world, content, DEFENCE_KIND).level;
  if (row <= buildWantOf(world, content).level) return false;
  return openPlans(world).some((r) => r['state'] === 'plan' && r['house']);
}

/** The planned hearths nobody is making, nearest `p` first, that have their stone or can get it. */
function openHearths(ctx: SystemContext, p: EntityRow): EntityRow[] {
  const { world, content } = ctx;
  const on = new Set(
    people(world)
      .filter((q) => q.id !== p.id && q['job'] === 'hearth')
      .map((q) => q['plan']),
  );
  const from = spotOf(p);
  const far = (f: EntityRow) =>
    Math.max(Math.abs((f['x'] as number) - from.x), Math.abs((f['y'] as number) - from.y));
  const waits = defenceWaits(world, content);
  return furnitureOf(world)
    .filter((f) => {
      if (f['state'] !== 'plan' || on.has(f.id)) return false;
      if (waits && content.fight.defence.works.includes(f['kind'] as string)) return false;
      const kind = furnitureKind(content, f);
      return kind.job === content.buildings.job;
    })
    .sort((a, b) => far(a) - far(b) || a.id - b.id);
}

/** The hearth `p` would make: the nearest whose stone is in hand or can be reached. */
function choose(ctx: SystemContext, p: EntityRow): EntityRow | undefined {
  return openHearths(ctx, p).find((f) => {
    const lack = furnitureLacks(ctx.content, furnitureKind(ctx.content, f), f['have'] as number);
    return lack.need === 0 || !!stackOf(ctx, p, lack.material);
  });
}

/** What a builder takes up and why, in words: a smithy's forge, anvil block or tub is made for the
 * smithy, a well (and a shrine, 6B) on the green, a hearth in its room, else a campfire. */
function takeUpWords(
  ctx: SystemContext,
  piece: EntityRow,
): { kind: string; room: string; why: string } {
  const { world, content } = ctx;
  const kind = furnitureKind(content, piece);
  const here = placeOf(world, content, piece);
  const smithy = content.buildings.smithy.name.toLowerCase();
  if (content.buildings.smithy.pieces.includes(kind.id))
    return { kind: kind.name, room: smithy, why: `the ${smithy} has none` };
  if (kind.id === WELL && !wellsOf(world).length)
    return { kind: kind.name, room: 'green', why: 'the water is far' };
  if (strainWorks(content).has(kind.id))
    return { kind: kind.name, room: 'town', why: 'the colony wants it' };
  if (isShrine(content, kind.id))
    return { kind: kind.name, room: 'green', why: 'the faithful want it' };
  if (here.indoors) return { kind: kind.name, room: here.room, why: 'it has no hearth' };
  return { kind: 'campfire', room: here.room, why: 'the band has no fire' };
}

/** Takes up making a hearth if one is planned and nobody free who puts Building higher could. */
export function takeUpHearth(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  const job = content.buildings.job;
  if (!able(content, p, job) || outranked(ctx, p, job, (q) => choose(ctx, q) !== undefined))
    return false;
  const piece = choose(ctx, p);
  if (!piece) {
    // A planned hearth whose stone cannot be reached is said once, until some is brought.
    const stuck = openHearths(ctx, p)[0];
    if (stuck && !stuck['waited'])
      stuck['waited'] = ctx.emit('build.waiting', {
        causes: [stuck['line'] as number],
        data: {
          part:
            furnitureKind(ctx.content, stuck).id === HEARTH
              ? `hearth ${placeOf(ctx.world, ctx.content, stuck).where}`
              : furnitureKind(ctx.content, stuck).name,
          x: stuck['x'] as number,
          y: stuck['y'] as number,
          good: furnitureLacks(
            ctx.content,
            furnitureKind(ctx.content, stuck),
            stuck['have'] as number,
          ).material,
        },
      });
    return false;
  }
  p['took'] = ctx.emit('work.tookUpHearth', {
    causes: [piece['line'] as number, priorityLine(world, p.id, job)].filter(
      (l): l is number => !!l,
    ),
    actors: [p.id],
    data: { name: p['name'] as string, ...takeUpWords(ctx, piece) },
  });
  p['job'] = 'hearth';
  p['plan'] = piece.id;
  p['target'] = -1;
  return furnishing(ctx, p);
}

/** Whether someone alive, awake or asleep, is in a fire's reach now (`reach` if already worked
 * out). */
export function occupied(
  world: WorldState,
  content: EngineContent,
  piece: EntityRow,
  reach: readonly number[] = reachOf(world, content, piece),
): boolean {
  const tiles = new Set(reach);
  return (world.entities['person'] ?? []).some(
    (p) =>
      p['status'] === 'alive' &&
      p['z'] === 0 &&
      tiles.has((p['y'] as number) * world.map.width + (p['x'] as number)),
  );
}

/** Each hour, every lit fire someone is in the reach of is marked used now: the tenders' idle
 * rule reads it (V-048), and the fire itself knows no people (V-042). */
export function markUsed(ctx: SystemContext): void {
  const { world, content } = ctx;
  if (world.tick % 60 !== 0) return;
  for (const f of firesOf(world))
    if (f['lit'] && occupied(world, content, pieceOfFire(world, f))) f['used'] = world.tick;
}

/** Whether it is cold and a room someone sleeps in has its hearth still to make. */
export function coldHearth(ctx: SystemContext): boolean {
  const { world, content } = ctx;
  const temp = (world.systems['weather']?.['temp'] as number | undefined) ?? 10;
  if (temp >= content.life.warmth.below) return false;
  return furnitureOf(world).some((f) => {
    if (f['state'] !== 'plan' || furnitureKind(content, f).id !== HEARTH) return false;
    const room = roomAt(world, content, f['x'] as number, f['y'] as number);
    return !!room && room.sleepers > 0;
  });
}

/** Warmth wins a tie (5B Bundle 3): while `coldHearth`, Building goes first among the kinds of
 * work at its priority, and the hearth before clearing a site (jobs.ts), ahead of felling or
 * cooking at the same level (a house on tallow waited a week for its fire while all who could
 * build cleared the pasture). */
export function hearthFirst(ctx: SystemContext, p: EntityRow, jobs: string[]): string[] {
  const { world, content } = ctx;
  const job = content.buildings.job;
  if (!jobs.includes(job) || !coldHearth(ctx)) return jobs;
  const level = levelOf(world, content, p.id, job);
  const at = jobs.findIndex((j) => levelOf(world, content, p.id, j) === level);
  const rest = jobs.filter((j) => j !== job);
  return [...rest.slice(0, at), job, ...rest.slice(at)];
}
