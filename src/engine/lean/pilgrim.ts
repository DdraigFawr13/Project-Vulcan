// Pilgrims to the holy spring (6U Slice 4, V-279 q6): while the valley is known for its spring,
// one comes each season (on the buyers' days, `leans.buyer.come`), from each neighbour in turn,
// nearest first. They sleep a night in the tavern, the hall or by a fire on the green, leave an
// offering on the ring of stones' ledge (else beside the spring) and carry the tale home; their
// coming is a visit to the spring. A Strangers law that lets nobody in keeps them on the road.
import { clockAt, type EntityRow } from '../core/index.ts';
import { furnitureOf } from '../build/index.ts';
import { layItem } from '../goods/index.ts';
import { tavernOf } from '../inn/index.ts';
import { settingOf } from '../law/index.ts';
import { neighboursOf } from '../region/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { holySpring } from './finds.ts';
import { fill, knownLeans, leanDef } from './tables.ts';

/** Whether today is one of the buyers' days, the season's pilgrim day. */
function pilgrimDay(ctx: SystemContext): boolean {
  const { world, content } = ctx;
  const c = clockAt(world.tick, content.calendar);
  const month = content.calendar.monthNames[c.month];
  return content.leans.buyer.come.some((d) => d.month === month && d.day === c.day);
}

/** Where a pilgrim sleeps: the tavern, the hall, else a fire on the green. */
function sleepOf(ctx: SystemContext): string {
  const s = ctx.content.leans.pilgrim.sleep;
  if (tavernOf(ctx.world)) return s.tavern;
  const hall = (ctx.world.entities['house'] ?? []).some((h) => h['hall'] && h['state'] === 'built');
  return hall ? s.hall : s.none;
}

/** Daily: a pilgrim's coming on the season's day, for a valley known for its holy spring. */
export function pilgrims(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const r = knownLeans(world).find(
    (l) => leanDef(content, l['kind'] as string)?.fails === 'unvisited' && l['state'] === 'known',
  );
  const spring = r && holySpring(world, content);
  if (!r || !spring || !pilgrimDay(ctx)) return;
  // A finished well-house (6U Slice 7, V-288 q5; bigwork state read as data) brings pilgrims more
  // often: its share of a pilgrim each season, a second one coming when it adds up to one.
  const more = world.systems['bigwork']?.['more:pilgrim'] ?? 0;
  state['more'] = (state['more'] ?? 0) + more;
  const extra = Math.floor(state['more'] / 100);
  state['more'] -= extra * 100;
  for (let k = 0; k <= extra; k += 1) onePilgrim(ctx, r, spring);
}

/** One pilgrim's coming to the holy spring of known lean `r`. */
function onePilgrim(ctx: SystemContext, r: EntityRow, spring: { x: number; y: number }): void {
  const { world, content, state } = ctx;
  const def = content.leans.pilgrim;
  const near = [...neighboursOf(world.seed, content)].sort((a, b) => a.days - b.days);
  const n = near.length ? near[(state['pilgrims'] ?? 0) % near.length] : undefined;
  state['pilgrims'] = (state['pilgrims'] ?? 0) + 1;
  const who = n ? fill(def.from, { place: n.name, days: n.days, dir: n.dir }) : def.road;
  if (!settingOf(world, content, 'strangers').lets?.length) {
    ctx.emit('lean.pilgrimTurned', { causes: [r['known'] as number], data: { who } });
    return;
  }
  const ring = furnitureOf(world).find((f) => f.id === r['piece'] && f['state'] === 'built');
  const { item, count, words } = def.offering;
  const line = ctx.emit('lean.pilgrim', {
    causes: [r['known'] as number],
    data: { who, sleep: sleepOf(ctx), offering: words, at: ring ? def.at.ring : def.at.none },
  });
  const [x, y] = ring ? [ring['x'] as number, ring['y'] as number] : [spring.x, spring.y];
  layItem(world, { kind: item, count, x, y, z: 0, made: line });
  r['seen'] = world.tick;
}
