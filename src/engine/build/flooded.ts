// Fields under flood water (6F Slice 1, V-275, mock-up q4): only the rows the river is over lose
// their crop (`drowned`, yielding nothing at the reaping, blight.ts `tileYield`; hail and drought
// put their lost rows there too, 6F Slice 2); a field whose every growing row is lost goes
// fallow. Each field gets one line a day the water takes rows, citing the flood, and the farmers
// remember it for a season (rivertook.ts, 6F Slice 7). The water itself is the weather's (`map.wet`).
import type { EntityRow } from '../core/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { clearBlight } from './blight.ts';
import { leaveField } from './fieldlife.ts';
import { cropOf, doneOf, fieldsOf, placeOf, tilesOf } from './fields.ts';
import { farmers, feelRiver } from './rivertook.ts';

/** The tiles of `f` with a crop in the ground: all while it grows, the unreaped while ripe, the
 * sown while it is still being sown. */
export function growing(f: EntityRow): number[] {
  const state = f['state'];
  if (state === 'sown') return tilesOf(f);
  if (state === 'ripe') return tilesOf(f).filter((i) => !doneOf(f).includes(i));
  if (state === 'plan' && f['crop']) return doneOf(f);
  return [];
}

/** Rows `tiles` of field `f` lose their crop (flood, hail or drought, 6F), with line `type`
 * citing `cause`; a field with every growing row lost goes fallow. */
export function loseRows(
  ctx: SystemContext,
  f: EntityRow,
  tiles: readonly number[],
  type: string,
  cause: number,
): void {
  const { world, content } = ctx;
  const crop = cropOf(content, f['crop'] as string)!;
  const rows = growing(f);
  f['drowned'] = [...((f['drowned'] as number[] | undefined) ?? []), ...tiles];
  const left = rows.filter((i) => !(f['drowned'] as number[]).includes(i)).length;
  f['last'] = ctx.emit(type, {
    causes: [cause, f['last'] as number].filter((l) => l > 0),
    data: { crop: crop.name, tiles: tiles.length, left, ...placeOf(world, f) },
  });
  if (left || f['state'] === 'plan') return;
  Object.assign(f, { state: 'fallow', crop: '', done: [], reapers: [], got: 0, kept: 0 });
  Object.assign(f, clearBlight());
  if (f['leave']) leaveField(ctx, f, f['last'] as number);
}

/** The growing rows of `f` not yet lost. */
export const standing = (f: EntityRow): number[] => {
  const lost = (f['drowned'] as number[] | undefined) ?? [];
  return growing(f).filter((i) => !lost.includes(i));
};

/** Once a day while any ground is under water: rows under it lose their crop, with a line. */
export function drownFields(ctx: SystemContext): void {
  const { world } = ctx;
  const weather = world.systems['weather'];
  if (!weather?.['wetTiles']) return;
  const wet = world.map.wet;
  for (const f of [...fieldsOf(world)]) {
    const fresh = f['crop'] ? standing(f).filter((i) => wet[i]) : [];
    if (!fresh.length) continue;
    loseRows(ctx, f, fresh, 'field.drowned', weather['floodLine'] ?? 0);
    feelRiver(ctx, farmers(ctx), f['last'] as number);
  }
}
