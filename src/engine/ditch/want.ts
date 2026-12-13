// Ditches and the leat wanted (6F Slice 4, V-291): once a year's carrying passes `ditch.carry`
// hours, a ditch to the field that took most, at most one a year (q2), unless the land law
// forbids it, with a line naming the law. A stream mill standing for low water wants a pond and
// leat from higher water (q4).
import { yearNow, type EntityRow } from '../core/index.ts';
import {
  cropOf,
  farFromWater,
  fieldPlace,
  fieldsOf,
  fieldTiles,
  landAllows,
  landSetting,
  millsOf,
} from '../build/index.ts';
import { addEntity } from '../entity/index.ts';
import { recordOf } from '../log/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { routeTo, type Route } from './route.ts';
import { carriesOf, waterName } from './tables.ts';

/** A field in words: "the barley at 40, 12". */
export function fieldWords(ctx: SystemContext, f: EntityRow): string {
  const { x, y } = fieldPlace(ctx.world, f);
  const crop = cropOf(ctx.content, f['crop'] as string)?.name;
  return `the ${crop ?? 'field'} at ${x}, ${y}`;
}

/** Adds a ditch, drain or leat row for `route`, with its wanted line; returns the line. */
export function addDitch(
  ctx: SystemContext,
  fields: { kind: string; field: number; mill: number; what: string; land?: readonly number[] },
  route: Route,
  type: string,
  data: Record<string, string | number>,
  causes: number[],
): number {
  const water = waterName(ctx.world, route.from);
  const line = ctx.emit(type, {
    causes: causes.filter((l) => l > 0),
    data: { ...data, water, what: fields.what, tiles: route.tiles.length },
  });
  addEntity(ctx.world, 'ditch', {
    ...fields,
    ...{ from: route.from, tiles: route.tiles, dug: 0, silt: 0, state: 'plan', fed: 0 },
    ...{ line, dugAt: 0, said: 0, water, land: fields.land ?? [], drained: 0, back: 0 },
  });
  return line;
}

/** Once a year, when this year's carrying passes `carry` hours: a ditch to the field that took
 * most, or a line saying why none is dug. */
export function wantDitch(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const dial = content.seasons.ditch;
  const year = yearNow(world, content);
  if (state['want'] === year) return;
  const rows = carriesOf(world).filter((r) => r['year'] === year);
  const total = rows.reduce((n, r) => n + (r['minutes'] as number), 0);
  if (total < dial.carry * 60) return;
  state['want'] = year;
  const byField = new Map<number, number>();
  for (const r of rows)
    byField.set(
      r['field'] as number,
      (byField.get(r['field'] as number) ?? 0) + (r['minutes'] as number),
    );
  // A field whose ditch is still to dig, or choked, waits on that one (at most one a year).
  const waiting = new Set(
    (world.entities['ditch'] ?? [])
      .filter((d) => d['kind'] === 'ditch' && (d['state'] === 'plan' || !d['fed']))
      .map((d) => d['field'] as number),
  );
  const f = fieldsOf(world)
    .filter((x) => x['state'] !== 'sent' && byField.has(x.id) && !waiting.has(x.id))
    .sort((a, b) => byField.get(b.id)! - byField.get(a.id)! || a.id - b.id)[0];
  if (!f) return;
  const what = fieldWords(ctx, f);
  const hours = Math.floor(byField.get(f.id)! / 60);
  const most = rows
    .filter((r) => r['field'] === f.id)
    .sort((a, b) => (b['minutes'] as number) - (a['minutes'] as number))[0];
  const carried = (most?.['line'] as number | undefined) ?? 0;
  const law = landSetting(world, content);
  if (!landAllows(world, content, 'ditch')) {
    ctx.emit('build.ditchLeft', {
      causes: [law?.line ?? 0, carried].filter((l) => l > 0),
      data: { hours, what, days: law?.s.days ?? '' },
    });
    return;
  }
  const tiles = fieldTiles(f);
  const route = routeTo(
    world,
    content,
    tiles.filter((i) => farFromWater(world, content, i)),
    {
      most: dial.most,
      through: new Set(tiles),
      source: () => true,
    },
  );
  if (!route) {
    const causes = [carried].filter((l) => l > 0);
    ctx.emit('build.ditchNoWay', { causes, data: { what, most: dial.most } });
    return;
  }
  const kind = { kind: 'ditch', field: f.id, mill: 0, what };
  addDitch(ctx, kind, route, 'build.ditchWanted', { hours }, [carried, law?.line ?? 0]);
}

/** A built stream mill standing for low water with no pond or leat wants one, once, from water
 * higher than its wheel `pond` tiles or more off; under a law that forbids it, a line once a
 * setting. */
export function wantLeat(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const m = millsOf(world).find((x) => x['state'] === 'built');
  const low = m && recordOf(world, m['stood'] as number)?.type === 'mill.stoodLow';
  if (!m || !low || state['leat'] === m.id) return;
  if ((world.entities['ditch'] ?? []).some((d) => d['kind'] === 'leat' && d['mill'] === m.id))
    return;
  const law = landSetting(world, content);
  if (!landAllows(world, content, 'leat')) {
    // Said once a setting of the law; a later setting that allows it weighs it again.
    if (state['leatLeft'] === (law?.line ?? 0)) return;
    state['leatLeft'] = law?.line ?? 0;
    ctx.emit('build.leatLeft', {
      causes: [m['stood'] as number, law?.line ?? 0].filter((l) => l > 0),
      data: { days: law?.s.days ?? '' },
    });
    return;
  }
  state['leat'] = m.id;
  const map = world.map;
  const w = map.width;
  const wheel = m['wheel'] as number;
  const far = (i: number) =>
    Math.max(Math.abs((i % w) - (wheel % w)), Math.abs(Math.floor(i / w) - Math.floor(wheel / w)));
  const pond = content.seasons.ditch.pond;
  const starts = [wheel - 1, wheel + 1, wheel - w, wheel + w].filter(
    (i) => i >= 0 && !map.water[i],
  );
  const route = routeTo(world, content, starts, {
    most: content.seasons.ditch.most,
    through: new Set(),
    source: (j) => far(j) >= pond && map.elevation[j]! > map.elevation[wheel]!,
  });
  if (!route) {
    ctx.emit('build.ditchNoWay', {
      causes: [m['stood'] as number].filter((l) => l > 0),
      data: { what: 'the mill', most: content.seasons.ditch.most },
    });
    return;
  }
  const kind = { kind: 'leat', field: 0, mill: m.id, what: 'the mill' };
  addDitch(ctx, kind, route, 'build.leatWanted', {}, [m['stood'] as number, law?.line ?? 0]);
}
