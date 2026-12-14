// What the river takes (6F Slice 7, V-304 q1, q3): when the river moves (the weather's `moved`
// line: a great flood's bank or cut, creep.ts; bigwork's `turned`: a turned river), field rows now under water are the river's, with
// a line naming the move, and a field left with none is dropped. Those whose home, field or mill
// the river reached remember it for a season (`river-took`, the trouble `river`): the household of
// a flooded home; the valley's farmers for a field's rows drowned or taken, or a mill stranded.
import { TICKS_PER_HOUR, type EntityRow } from '../core/index.ts';
import { alive } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { householdOf } from './beds.ts';
import { dropField, fieldsOf, placeOf, tilesOf } from './fields.ts';

const MEMORY = 'river-took';
const FARMER = 'farming';

/** Grown-ups `ids` (the living) remember what the river took, citing `line`. */
export function feelRiver(ctx: SystemContext, ids: readonly number[], line: number): void {
  const { world, content } = ctx;
  const want = new Set(ids);
  for (const p of alive(world))
    if (want.has(p.id) && grown(world, content, p)) addMemory(ctx, p.id, MEMORY, line);
}

/** The valley's farmers (by trade). */
export const farmers = (ctx: SystemContext): number[] =>
  alive(ctx.world)
    .filter((p) => p['trade'] === FARMER)
    .map((p) => p.id);

/** The household of house `h`'s owner, or nobody for a house nobody owns. */
export const householdIn = (ctx: SystemContext, h: EntityRow): number[] =>
  h['owner'] ? householdOf(ctx.world, h['owner'] as number) : [];

/** Each hour: once the river has moved since the last look, field rows now under water are lost. */
export function riverTook(ctx: SystemContext): void {
  const { world, state } = ctx;
  if (world.tick % TICKS_PER_HOUR) return;
  const flood = world.systems['weather']?.['moved'] ?? 0;
  const turned = world.systems['bigwork']?.['turned'] ?? 0;
  if (flood && flood !== state['movedSeen']) takeFields(ctx, (state['movedSeen'] = flood));
  if (turned && turned !== state['turnedSeen']) takeFields(ctx, (state['turnedSeen'] = turned));
}

/** Field rows under water now are the river's, with a line citing `moved`. */
function takeFields(ctx: SystemContext, moved: number): void {
  const { world } = ctx;
  const water = world.map.water;
  for (const f of [...fieldsOf(world)]) {
    const gone = tilesOf(f).filter((i) => water[i]);
    if (!gone.length) continue;
    const keep = (list: unknown) => ((list as number[] | undefined) ?? []).filter((i) => !water[i]);
    const left = keep(f['tiles']);
    f['last'] = ctx.emit('field.riverTook', {
      causes: [moved, f['last'] as number].filter((l) => l > 0),
      data: { tiles: gone.length, left: left.length, ...placeOf(world, f) },
    });
    feelRiver(ctx, farmers(ctx), f['last'] as number);
    if (!left.length) {
      dropField(world, f);
      continue;
    }
    Object.assign(f, { tiles: left, done: keep(f['done']), drowned: keep(f['drowned']) });
  }
}
