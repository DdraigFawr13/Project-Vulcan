// Washed fields and terraces (6F Slice 5, V-292 q4): on the day a wet run reaches
// `shape.wash.days`, each field on sloping ground (`shape.wash.rise` m a step or more, measured
// as map green.ts does: the mean rise between neighbouring tiles) that is not terraced loses
// `shape.wash.soil` fertility on every tile (`field.washed`, citing the spell). A field that
// washed wants drystone terraces, one at a time, under a land law that allows `terrace`: one
// `shape.terrace.part` a field tile (a stone each) under the Building row; with no stone held it
// says so once. When all stand the field is terraced (`build.terraced`) and never washes again.
import { type EntityRow, type WorldState } from '../core/index.ts';
import { addEntity, removeEntity } from '../entity/index.ts';
import { haveOf } from '../goods/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { liveFields, placeOf, tilesOf } from './fields.ts';
import { meanSoil } from './fieldsoil.ts';
import { layParts } from './fords.ts';
import { landAllows, landSetting } from './landlaw.ts';
import { planAt, plansOf } from './plans.ts';

export const terracesOf = (world: WorldState): EntityRow[] => world.entities['terrace'] ?? [];

/** Metres of rise a step across field `f`, on average between its neighbouring tiles. */
export function riseOf(world: WorldState, f: EntityRow): number {
  const map = world.map;
  const w = map.width;
  const at = new Set(tilesOf(f));
  let sum = 0;
  let n = 0;
  for (const i of at)
    for (const j of [i + 1, i + w])
      if (at.has(j) && (j !== i + 1 || j % w !== 0)) {
        sum += Math.abs(map.elevation[i]! - map.elevation[j]!);
        n += 1;
      }
  return n ? sum / n : 0;
}

/** On the day the wet run reaches `wash.days`: sloping fields not terraced lose soil. */
function washFields(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const w = world.systems['weather'];
  const dial = content.seasons.shape.wash;
  if (!w || w['wetRun'] !== dial.days || state['washDay'] === world.tick) return;
  state['washDay'] = world.tick;
  for (const f of liveFields(world)) {
    if (f['terraced']) continue;
    const rise = riseOf(world, f);
    if (rise < dial.rise) continue;
    const from = meanSoil(world, f);
    for (const i of tilesOf(f))
      world.map.fertility[i] = Math.max(0, world.map.fertility[i]! - dial.soil);
    f['washed'] = ctx.emit('field.washed', {
      causes: [w['spell'] ?? 0].filter((l) => l > 0),
      data: {
        days: dial.days,
        rise: Math.round(rise),
        from,
        to: meanSoil(world, f),
        ...placeOf(world, f),
      },
    });
  }
}

/** One washed field without terraces wants them, while no other terraces wait; or a line once a
 * setting of the law naming it. */
function wantTerraces(ctx: SystemContext): void {
  const { world, content } = ctx;
  const rows = terracesOf(world);
  if (rows.some((t) => t['state'] === 'plan')) return;
  const asked = new Set(rows.map((t) => t['field'] as number));
  const f = liveFields(world).find((x) => x['washed'] && !x['terraced'] && !asked.has(x.id));
  if (!f) return;
  const law = landSetting(world, content);
  const causes = [f['washed'] as number, law?.line ?? 0].filter((l) => l > 0);
  if (!landAllows(world, content, 'terrace')) {
    if (ctx.state['terraceLeft'] === (law?.line ?? 0)) return;
    ctx.state['terraceLeft'] = law?.line ?? 0;
    ctx.emit('build.terraceLeft', {
      causes,
      data: { ...placeOf(world, f), days: law?.s.days ?? '' },
    });
    return;
  }
  const map = world.map;
  const free = tilesOf(f).filter(
    (i) => !map.built[i] && !planAt(world, i % map.width, Math.floor(i / map.width)),
  );
  if (!free.length) return;
  const line = ctx.emit('build.terraceWanted', {
    causes,
    data: { ...placeOf(world, f), stone: free.length },
  });
  addEntity(world, 'terrace', { field: f.id, state: 'plan', line, waits: 0, done: 0 });
  layParts(ctx, content.seasons.shape.terrace.part, free, line);
}

/** Terraces waiting: none of their stone held says so once; all parts standing, terraced. */
function tendTerraces(ctx: SystemContext): void {
  const { world, content } = ctx;
  const part = content.seasons.shape.terrace.part;
  for (const t of terracesOf(world).filter((r) => r['state'] === 'plan')) {
    const f = liveFields(world).find((x) => x.id === t['field']);
    const parts = plansOf(world).filter((p) => p['part'] === part && p['line'] === t['line']);
    if (!f) {
      // The field went (sent back, left to grass): its terraces not yet standing go with it.
      for (const p of parts.filter((x) => x['state'] !== 'built'))
        removeEntity(world, 'plan', p.id);
      t['state'] = 'gone';
      continue;
    }
    const left = parts.filter((p) => p['state'] !== 'built');
    if (left.length) {
      const wanted = left.filter((p) => !p['have']).length;
      const held = haveOf(world, content, 'stone');
      if (!t['waits'] && held < wanted)
        t['waits'] = ctx.emit('build.terraceWaits', {
          causes: [t['line'] as number],
          data: { ...placeOf(world, f), wanted, held },
        });
      continue;
    }
    const done = ctx.emit('build.terraced', {
      causes: [t['line'] as number, ...parts.map((p) => p['done'] as number)]
        .filter((c, k, a) => c > 0 && a.indexOf(c) === k)
        .slice(0, 4),
      data: placeOf(world, f),
    });
    Object.assign(t, { state: 'built', done });
    f['terraced'] = done;
  }
}

/** Daily: rain washes sloping fields, a washed field wants terraces, finished ones are said. */
export function shapeFields(ctx: SystemContext): void {
  washFields(ctx);
  wantTerraces(ctx);
  tendTerraces(ctx);
}
