// Digging and clearing ditches (6F Slice 4, V-291): farmers with no reaping, sowing or watering
// take up a wanted ditch or leat (land/farm.ts), digging it tile by tile from the water's side
// (`ditch.dig` minutes a tile, shorter with skill), or clearing a silted one (`ditch.clear`). A
// keeper of the land law digs what it allows; a refuser only what their own people's custom
// allows. The person's `task` is `ditch`, `plan` the ditch row, `target` the tile they work.
import { ofPerson } from '../entity/index.ts';
import type { EntityRow } from '../core/index.ts';
import { ditchesOf, landAllows, LAND } from '../build/index.ts';
import { creedOf } from '../faith/index.ts';
import { customFor, lawDef } from '../law/index.ts';
import { reachFrom } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { besideOnSurface, besideReachable, busy, goBeside, practise } from '../band/index.ts';
import { scaled, skillOf, spotOf, worked } from '../band/index.ts';

/** The tile a ditch's work is on next: the first undug, else the first silted; -1 for none. */
export function nextTile(d: EntityRow): number {
  const tiles = d['tiles'] as number[];
  if (d['state'] === 'plan') return tiles[d['dug'] as number] ?? -1;
  const silt = d['silt'] as number;
  return silt > 0 ? tiles[tiles.length - silt]! : -1;
}

/** Whether `p` would dig ditch `d`: the law allows its kind, and a refuser's people too.
 * Clearing a dug one is keeping it, whatever the law says now. */
function willDig(ctx: SystemContext, p: EntityRow, d: EntityRow): boolean {
  const { world, content } = ctx;
  const kind = d['kind'] as string;
  if (d['state'] !== 'plan') return true;
  if (!landAllows(world, content, kind)) return false;
  // The Wells and River Mothers faithful will not drain marsh (V-291 q3, 6F Slice 5).
  const faith = creedOf(world, p.id)?.['faith'] as string | undefined;
  if (kind === 'drain' && faith && content.seasons.shape.drain.refuse.includes(faith)) return false;
  const refuses = ofPerson(world, 'answer', p.id).some(
    (a) => a['law'] === LAND && a['answer'] === 'refuses',
  );
  const def = lawDef(content, LAND);
  if (!refuses || !def) return true;
  return customFor(def, p['culture'] as string).works?.includes(kind) ?? true;
}

/** The ditch `p` could work on now, if any: one nobody else is on, whose next tile they reach. */
export function ditchWork(ctx: SystemContext, p: EntityRow): EntityRow | undefined {
  const { world, content } = ctx;
  const taken = busy(world, p, 'farm');
  const reach = reachFrom(content, world.map, spotOf(p));
  return ditchesOf(world).find((d) => {
    const tile = nextTile(d);
    if (tile < 0 || taken.has(tile) || !willDig(ctx, p, d)) return false;
    return besideReachable(world, content, reach, tile);
  });
}

/** Takes up ditch `d`: one line a dig or a clearing (`said`), later turns cite it. */
export function takeUpDitch(ctx: SystemContext, p: EntityRow, d: EntityRow, cause: number): void {
  const doing = d['state'] === 'plan' ? 'digging' : 'clearing';
  if (!d['said'])
    d['said'] = ctx.emit('work.tookUpDitching', {
      causes: [d['line'] as number, cause].filter((l) => l > 0),
      actors: [p.id],
      data: { name: p['name'] as string, doing, what: d['what'] as string },
    });
  Object.assign(p, { took: d['said'], job: 'farm', task: 'ditch', plan: d.id, target: -1 });
}

const minutesFor = (ctx: SystemContext, p: EntityRow, minutes: number): number => {
  const { content } = ctx;
  const skill = content.jobs.find((j) => j.id === content.work.farm.job)?.skill ?? '';
  const { skilled } = content.work.farm;
  const level = skillOf(ctx.world, p, skill);
  return Math.max(1, Math.ceil((minutes * 2 * skilled) / (skilled + level)));
};

/** A tile of `d` done: dug (the last one opens it, `build.ditchDug`) or cleared (a choked one
 * runs again, `build.ditchCleared`). */
function finishTile(ctx: SystemContext, d: EntityRow): void {
  const tiles = d['tiles'] as number[];
  if (d['state'] === 'plan') {
    d['dug'] = (d['dug'] as number) + 1;
    if ((d['dug'] as number) < tiles.length) return;
    const more =
      d['kind'] === 'leat'
        ? ': its wheel will turn though the stream runs low'
        : ': the rows beside it will not dry';
    d['dugAt'] = ctx.emit('build.ditchDug', {
      causes: [d['line'] as number, d['said'] as number].filter((l) => l > 0),
      data: { water: d['water'] as string, what: d['what'] as string, tiles: tiles.length, more },
    });
    Object.assign(d, { state: 'dug', fed: 1, said: 0 });
    return;
  }
  d['silt'] = (d['silt'] as number) - 1;
  if ((d['silt'] as number) > 0) return;
  if (!d['fed'])
    ctx.emit('build.ditchCleared', {
      causes: [d['said'] as number].filter((l) => l > 0),
      data: { what: d['what'] as string },
    });
  Object.assign(d, { fed: 1, said: 0 });
}

/** One minute on the ditch `p` took up; false when there is nothing left they can do there. */
export function digging(ctx: SystemContext, p: EntityRow): boolean {
  const { content } = ctx;
  const d = ditchesOf(ctx.world).find((r) => r.id === p['plan']);
  const tile = d ? nextTile(d) : -1;
  if (!d || tile < 0) return false;
  const width = ctx.world.map.width;
  if (p['target'] !== tile) {
    const dial = content.seasons.ditch;
    const minutes = minutesFor(ctx, p, d['state'] === 'plan' ? dial.dig : dial.clear);
    Object.assign(p, { target: tile, work: scaled(ctx, p, 'farm', minutes) });
  }
  const [x, y] = [tile % width, Math.floor(tile / width)];
  if (!besideOnSurface(p, x, y)) return goBeside(ctx, p, x, y);
  p['work'] = (p['work'] as number) - 1;
  worked(ctx, p, 'farm');
  const skill = content.jobs.find((j) => j.id === content.work.farm.job)?.skill ?? '';
  practise(ctx, p, skill, p['took'] as number);
  if ((p['work'] as number) > 0) return true;
  finishTile(ctx, d);
  p['target'] = -1;
  return true;
}
