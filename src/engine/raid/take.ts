// A raid begins (P8 Slice 5, V-381 q1, q3): each hour the raid system takes the storyteller's
// due raid threats. A neighbour with a war or feud on its record comes warlike (camps in sight on
// the road home and asks tribute); one with only hunger comes by night. About two raiders for
// every three grown-ups, at least 3, at most 12, never more than a fifth of their own place's
// people. Folk of the valley who came from that place are named on the first line.
import {
  list,
  TICKS_PER_DAY,
  type EngineContent,
  type EntityRow,
  type WorldState,
} from '../core/index.ts';
import { addEntity, people } from '../entity/index.ts';
import { greenOf, openNear } from '../build/index.ts';
import { nameFrom, WAYS } from '../band/index.ts';
import { grown } from '../family/index.ts';
import { flocksOf, keptOf } from '../flock/index.ts';
import { storeCounts } from '../goods/index.ts';
import { lordRow } from '../lord/index.ts';
import { hostileOf, lordOf, namesOf, neighboursOf, placeOf } from '../region/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { threatsDue } from '../story/index.ts';
import { passShut } from '../weather/index.ts';
import { fill } from './tables.ts';
import { placeNear } from './walk.ts';

/** The valley's grown-ups living now. */
export const grownNow = (ctx: SystemContext): EntityRow[] =>
  people(ctx.world).filter((p) => p['status'] === 'alive' && grown(ctx.world, ctx.content, p));

/** How many come (q3): two for three grown-ups, 3 to 12, at most a fifth of their people. */
export function partyOf(ctx: SystemContext, neighbour: string): number {
  const p = ctx.content.raids.party;
  const n = Math.min(p.most, Math.max(p.least, Math.round(grownNow(ctx).length * p.per)));
  const theirs = placeOf(ctx.world.seed, ctx.content, neighbour).people;
  return theirs ? Math.min(n, Math.floor(theirs / p.fifth)) : n;
}

/** A `share`th part of the wanted goods in store taken together (one at least, where there is any),
 * from the most plentiful kinds, `most` at the most. */
function partOf(
  world: WorldState,
  content: EngineContent,
  goods: readonly string[],
  most: number,
): [string, number][] {
  const share = content.raids.ask.share;
  const kinds = content.items
    .filter((i) => goods.includes(i.good) || goods.includes(i.id))
    .map((i) => i.id);
  const held = [...storeCounts(world, kinds)]
    .filter(([, n]) => n > 0)
    .sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1));
  let left = Math.max(1, Math.floor(held.reduce((n, [, m]) => n + m, 0) / share));
  const part: [string, number][] = [];
  for (const [k, n] of held.slice(0, most)) {
    const take = Math.min(left, Math.ceil(n / share));
    if (take > 0) part.push([k, take]);
    left -= take;
  }
  return part;
}

/** What a camp of `count` asks (defaults): a part of the metal, tools, cloth and leather; of the
 * food too where that is less than one thing each; and a `beasts`th of the kept beasts. */
export function askFor(world: WorldState, content: EngineContent, count: number) {
  const a = content.raids.ask;
  const wanted = partOf(world, content, a.warlike, a.most);
  const kept = flocksOf(world).reduce((n, f) => n + keptOf(world, f).length, 0);
  const enough = wanted.reduce((n, [, m]) => n + m, 0) >= count;
  const food = enough ? [] : partOf(world, content, a.hungry, Math.max(1, a.most - wanted.length));
  return { ask: [...wanted, ...food], beasts: Math.floor(kept / a.beasts) };
}

/** The camp's tile: `siege.reach` tiles from the green on the road to their home, open ground. */
function campSpot(ctx: SystemContext, dir: string) {
  const g = greenOf(ctx.world);
  const [dx, dy] = WAYS[dir] ?? [0, 1];
  const map = ctx.world.map;
  const reach = ctx.content.raids.siege.reach;
  const x = Math.max(1, Math.min(map.width - 2, g.x + dx * reach));
  const y = Math.max(1, Math.min(map.height - 2, g.y + dy * reach));
  return openNear(ctx, { x, y }, 6, g) ?? { x, y, z: 0 };
}

/** " Brokin and Skafar came from Azgahold." for kin of the raiders here, else ''. */
export function kinWords(ctx: SystemContext, neighbour: string): string {
  const kin = people(ctx.world).filter((p) => p['status'] === 'alive' && p['home'] === neighbour);
  if (!kin.length) return '';
  const names = list(kin.map((p) => p['name'] as string));
  return fill(ctx.content.raids.words['kin']!, { names, neighbour });
}

/** Whether `neighbour` is the lord's own people (q4): its realm is the lord's. */
function lordsOwn(ctx: SystemContext, neighbour: string): boolean {
  const realmOf = lordRow(ctx.world)?.['realm'] ?? lordOf(ctx.world.seed, ctx.content)?.realm;
  const realm = placeOf(ctx.world.seed, ctx.content, neighbour).realm;
  return !!realm && realm === realmOf;
}

/** Takes each due raid threat (sets it `taken`): a raid row and its raiders. */
export function takeThreats(ctx: SystemContext): void {
  // The pass snowed shut keeps raiders out too; with nobody grown left there is nobody to raid.
  if (passShut(ctx.world) || !grownNow(ctx).length) return;
  for (const t of threatsDue(ctx.world, 'raid')) {
    t['state'] = 'taken';
    begin(ctx, t);
  }
}

/** A raider's name none of `known` bears, so the fight's line never reads as two of one name. */
function nameApart(
  ctx: SystemContext,
  names: Parameters<typeof nameFrom>[1],
  known: ReadonlySet<string>,
): string {
  let name = '';
  for (let k = 0; k < 12; k += 1) {
    name = nameFrom(ctx.rng(), names, ctx.rng().chance(0.5) ? 'm' : 'f');
    if (!known.has(name)) break;
  }
  return name;
}

/** Begins the raid of threat row `t`. */
export function begin(ctx: SystemContext, t: EntityRow): void {
  const { world, content } = ctx;
  const neighbour = t['neighbour'] as string;
  const n = neighboursOf(world.seed, content).find((x) => x.name === neighbour);
  const count = partyOf(ctx, neighbour);
  if (!n || count < 1) return;
  const kinds = hostileOf(world.seed, content)
    .filter((h) => h.neighbour === neighbour)
    .map((h) => h.kind);
  const temper = kinds.some((k) => content.raids.warlike.includes(k)) ? 'warlike' : 'hungry';
  const camp = campSpot(ctx, n.dir);
  const words = fill(content.raids.words['camp']!, { dir: n.dir, neighbour });
  const raid = addEntity(world, 'raid', {
    ...{ neighbour, temper, reason: t['reason'] as string, record: t['record'] as string },
    ...{ threat: t.id, cause: t['line'] as number, line: 0, count, x: camp.x, y: camp.y },
    ...{ where: words, state: temper === 'warlike' ? 'camp' : 'coming', ask: '', beasts: 0 },
    ...{ due: 0, at: world.tick, answer: '', asked: 0, answered: 0, paid: 0, fought: 0 },
    ...{ own: lordsOwn(ctx, neighbour) ? 1 : 0, plea: 0, ended: '', came: 0 },
    ...{ there: 0, dir: n.dir, cx: camp.x, cy: camp.y, setting: '' },
  });
  const names = namesOf(content, n.culture) ?? content.cultures[0]!.names;
  const known = new Set(people(world).map((p) => p['name'] as string));
  for (let i = 0; i < count; i += 1) {
    const name = nameApart(ctx, names, known);
    known.add(name);
    const at = placeNear(ctx, i, camp.x, camp.y);
    addEntity(world, 'raider', {
      ...{ raid, name, home: neighbour, x: at.x, y: at.y, z: at.z },
      ...{ state: temper === 'warlike' ? 'camp' : 'coming', hurt: '', until: 0 },
      ...{ path: [], stride: 0 },
    });
  }
  if (temper === 'warlike') camped(ctx, raid, t);
}

/** The siege's first line (q1, q5): who, how many, where, why from the record, kin here. */
function camped(ctx: SystemContext, id: number, t: EntityRow): void {
  const { world } = ctx;
  const raid = world.entities['raid']!.find((r) => r.id === id)!;
  raid['line'] = ctx.emit('raid.camped', {
    causes: [t['line'] as number].filter((c) => c > 0),
    data: {
      ...{ count: raid['count'] as number, neighbour: raid['neighbour'] as string },
      ...{ where: raid['where'] as string, record: (t['record'] as string).replace(/\.$/, '') },
      kin: kinWords(ctx, raid['neighbour'] as string),
    },
  });
  raid['due'] = world.tick + ctx.content.raids.siege.days * TICKS_PER_DAY;
}
