// Fields under flood water (6F Slice 1, V-275, mock-up q4): only the rows the river is over lose
// their crop (`drowned`, yielding nothing at the reaping, blight.ts `tileYield`); a field whose
// every growing row drowned goes fallow. Each field gets one line a day the water takes rows,
// citing the flood. The water itself is the weather's (`map.wet`).
import type { EntityRow } from '../core/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { clearBlight } from './blight.ts';
import { leaveField } from './fieldlife.ts';
import { cropOf, doneOf, fieldsOf, placeOf, tilesOf } from './fields.ts';

/** The tiles of `f` with a crop in the ground: all while it grows, the unreaped while ripe, the
 * sown while it is still being sown. */
function growing(f: EntityRow): number[] {
  const state = f['state'];
  if (state === 'sown') return tilesOf(f);
  if (state === 'ripe') return tilesOf(f).filter((i) => !doneOf(f).includes(i));
  if (state === 'plan' && f['crop']) return doneOf(f);
  return [];
}

/** Once a day while any ground is under water: rows under it lose their crop, with a line. */
export function drownFields(ctx: SystemContext): void {
  const { world, content } = ctx;
  const weather = world.systems['weather'];
  if (!weather?.['wetTiles']) return;
  const wet = world.map.wet;
  for (const f of [...fieldsOf(world)]) {
    const crop = f['crop'] ? cropOf(content, f['crop'] as string) : undefined;
    const rows = growing(f);
    const drowned = (f['drowned'] as number[] | undefined) ?? [];
    const fresh = rows.filter((i) => wet[i] && !drowned.includes(i));
    if (!crop || !fresh.length) continue;
    f['drowned'] = [...drowned, ...fresh];
    const left = rows.filter((i) => !(f['drowned'] as number[]).includes(i)).length;
    f['last'] = ctx.emit('field.drowned', {
      causes: [weather['floodLine'] ?? 0, f['last'] as number].filter((l) => l > 0),
      data: { crop: crop.name, tiles: fresh.length, left, ...placeOf(world, f) },
    });
    if (left || f['state'] === 'plan') continue;
    Object.assign(f, { state: 'fallow', crop: '', done: [], reapers: [], got: 0, kept: 0 });
    Object.assign(f, clearBlight());
    if (f['leave']) leaveField(ctx, f, f['last'] as number);
  }
}
