// Strays (6D Slice 5 part B, V-255, mock-up q3): a flock nobody folded at dusk (its `outLine`,
// pack.ts) may break out by dawn, `town.strains.strays.chance` per cent: one beast walks to the
// sown field nearest the pasture gate and eats `eats` of its sown tiles, nearest the gate first
// (`penned` once that pasture has a pound, build pound.ts, where it is caught and shut till
// dawn). Eaten tiles yield nothing (build blight.ts `tileYield`). `flock.strayed` cites the night
// left out; each stray is a row of the strain `strays` (`of` the pasture), which brings the
// pound. The beast walks home by itself (move.ts). Herding higher folds more, so fewer get out.
import type { EntityRow } from '../core/index.ts';
import { cropOf, liveFields, noteStrain, pasturesOf, poundOf } from '../build/index.ts';
import { findPath } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { animalWord, keptOf } from './flock.ts';

/** The tiles of sown field `f` not yet eaten. */
const uneaten = (f: EntityRow): number[] => {
  const eaten = (f['eaten'] as number[] | undefined) ?? [];
  return (f['tiles'] as number[]).filter((i) => !eaten.includes(i));
};

/** At dawn, after a night left out: a beast may get into the nearest sown field. */
export function strayAtDawn(ctx: SystemContext, flock: EntityRow): void {
  const { world, content } = ctx;
  const animals = keptOf(world, flock);
  const pasture = pasturesOf(world).find((p) => p.id === flock['pasture']);
  if (!animals.length || !pasture) return;
  const dial = content.town.strains.strays;
  const w = world.map.width;
  const gate = pasture['gate'] as number;
  const far = (i: number) =>
    Math.max(Math.abs((i % w) - (gate % w)), Math.abs(Math.floor(i / w) - Math.floor(gate / w)));
  const fields = liveFields(world)
    .filter((f) => f['state'] === 'sown' && uneaten(f).length)
    .map((f) => ({ f, d: Math.min(...uneaten(f).map(far)) }))
    .sort((a, b) => a.d - b.d || a.f.id - b.f.id);
  if (!fields.length) return;
  const rng = ctx.rng();
  if (rng.between(1, 100) > dial.chance) return;
  const beast = rng.pick(animals);
  const { f } = fields[0]!;
  const pound = poundOf(world, pasture.id);
  const ate = uneaten(f)
    .sort((a, b) => far(a) - far(b) || a - b)
    .slice(0, pound ? dial.penned : dial.eats);
  f['eaten'] = [...((f['eaten'] as number[] | undefined) ?? []), ...ate];
  const line = ctx.emit('flock.strayed', {
    causes: [flock['outLine'] as number].filter((c) => c > 0),
    data: {
      what: animalWord(content, beast),
      crop: cropOf(content, f['crop'] as string)?.name ?? (f['crop'] as string),
      n: ate.length,
      tiles: ate.length === 1 ? '1 tile' : `${ate.length} tiles`,
      penned: pound ? ', before it was caught and shut in the pound' : '',
    },
  });
  noteStrain(world, 'strays', 1, {
    x: ate[0]! % w,
    y: Math.floor(ate[0]! / w),
    of: pasture.id,
    line,
  });
  const to = pound
    ? { x: pound['x'] as number, y: pound['y'] as number }
    : { x: ate[0]! % w, y: Math.floor(ate[0]! / w) };
  const way = findPath(
    content,
    world.map,
    { x: beast['x'] as number, y: beast['y'] as number, z: 0 },
    { ...to, z: 0 },
  );
  if (way) beast['path'] = way;
}
