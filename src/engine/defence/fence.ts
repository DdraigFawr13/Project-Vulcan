// The stake fence, its gate and the pit traps (P8 Slice 5, V-378, V-381): works of the Defences
// row, asked by the colony, never placed by the player (V-049). The fence is asked only after a
// raid or an outlaw's theft (`RAIDS`, noted hourly): a straight run on the town ring's edge on the
// side the trouble came from, its middle piece a gate. No piece blocks a way, so nobody is ever
// shut in or out; the gate's shut or open is state and ledger lines only: shut with a foe in sight
// and nobody of the valley outside. Traps (a proposal the tests must hold) go outside the ring,
// off fields, pastures and roads, on the ways the pack and the raiders came; only a pack animal
// springs one, so no person and no kept beast can fall in.
import { cheb, type EngineContent, type EntityRow, type WorldState } from '../core/index.ts';
import { fieldsOf, fieldTiles, furnitureOf, greenOf, onPastureGround } from '../build/index.ts';
import { openGround, openNear, pasturesOf, planWork, ringOf, roadAt } from '../build/index.ts';
import { people, spotOf } from '../band/index.ts';
import { addEntity, removeEntity, tableOf, ofKind } from '../entity/index.ts';
import { isNight, predatorsOf, upAndAbout } from '../herding/index.ts';
import type { Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { woundPredator } from '../wild/index.ts';

export const FENCE = 'stake-fence';
export const GATE = 'fence-gate';
export const TRAP = 'pit-trap';

/** The ledger lines that are trouble from outside (`raid.*`: the raids module's). */
const RAIDS = new Set(['outlaw.raided', 'raid.came', 'raid.fought', 'raid.took']);

type Point = { x: number; y: number };

const at = (r: EntityRow): Point => ({ x: r['x'] as number, y: r['y'] as number });

const pieces = (world: WorldState, kind: string): readonly EntityRow[] =>
  ofKind(world, 'furniture', kind);

/** The tile on the town ring's edge on the line from the green towards (x, y). */
export function edgeTowards(
  world: WorldState,
  content: EngineContent,
  x: number,
  y: number,
  past = 0,
): Spot {
  const g = greenOf(world);
  const ring = ringOf(world, content) + past;
  const far = Math.max(1, cheb(g, { x, y, z: 0 }));
  const k = past ? ring : Math.min(ring, far);
  return {
    x: g.x + Math.round(((x - g.x) * k) / far),
    y: g.y + Math.round(((y - g.y) * k) / far),
    z: 0,
  };
}

/** Where a raid's trouble came from: the raiders' road, else the outlaw camp it cites, else the
 * pack's last sign, else east of the green. */
function originOf(ctx: SystemContext, causes: readonly number[], type: string): Point {
  const { world, state } = ctx;
  const camps = tableOf(world, 'camp');
  const camp = camps.find((c) => causes.includes(c['line'] as number)) ?? camps[0];
  // A neighbour's raiders came by their own road: the newest raid's.
  const raid = type === 'outlaw.raided' ? undefined : tableOf(world, 'raid').at(-1);
  if (raid) return { x: raid['cx'] as number, y: raid['cy'] as number };
  if (camp) return at(camp);
  const g = greenOf(world);
  return { x: state['signX'] ?? g.x + 1, y: state['signY'] ?? g.y };
}

/** Hourly: notes the latest raid or theft of the hour gone, and where it came from. */
export function noteRaid(ctx: SystemContext): void {
  const { world, state } = ctx;
  for (let i = world.log.length - 1; i >= 0; i -= 1) {
    const e = world.log[i]!;
    if (e.tick < world.tick - 60) return;
    if (!RAIDS.has(e.type)) continue;
    const from = originOf(ctx, e.causes, e.type);
    Object.assign(state, { raidLine: e.id, raidX: from.x, raidY: from.y });
    return;
  }
}

/** The ways trouble came, beasts' first, each with the line that shows it. */
function waysCame(world: WorldState): (Point & { line: number })[] {
  const s = world.systems['defence'] ?? {};
  const ways: (Point & { line: number })[] = [];
  if (s['sign']) ways.push({ x: s['signX']!, y: s['signY']!, line: s['sign'] });
  if (s['raidLine']) ways.push({ x: s['raidX']!, y: s['raidY']!, line: s['raidLine'] });
  return ways;
}

/** Which of the fence or a trap comes next, if either. */
export function wallWanted(world: WorldState): 'fence' | 'trap' | undefined {
  const raid = world.systems['defence']?.['raidLine'];
  if (raid && !pieces(world, FENCE).length && !pieces(world, GATE).length) return 'fence';
  return pieces(world, TRAP).length < waysCame(world).length ? 'trap' : undefined;
}

/** The fence's open tiles, the middle first: a run of `fence.half` each side along the ring's
 * edge, across the way the trouble came. */
function fenceRun(ctx: SystemContext, from: Point): Spot[] {
  const { world, content } = ctx;
  const g = greenOf(world);
  const mid = edgeTowards(world, content, from.x, from.y);
  const upright = Math.abs(from.x - g.x) >= Math.abs(from.y - g.y);
  const run: Spot[] = [];
  for (let n = 0; n <= content.fight.defence.fence.half * 2; n += 1) {
    const k = n % 2 ? (n + 1) / 2 : -n / 2;
    const [x, y] = upright ? [mid.x, mid.y + k] : [mid.x + k, mid.y];
    const s = openNear(ctx, { x, y }, 0, g);
    if (s) run.push(s);
  }
  return run;
}

/** Plans the fence whole: one `build.workWanted` line citing the raid, a gate in its middle. */
function planFence(ctx: SystemContext, words: Words): void {
  const { world, state } = ctx;
  const [gate, ...rest] = fenceRun(ctx, { x: state['raidX']!, y: state['raidY']! });
  if (!gate || !rest.length) return;
  const line = planWork(ctx, FENCE, rest[0]!, words, [state['raidLine']!]);
  const plan = { z: 0, facing: 's', quality: 0, maker: 0, owner: 0, made: 0, line };
  const todo = { state: 'plan', have: 0, work: -1, waited: 0 };
  for (const s of rest.slice(1))
    addEntity(world, 'furniture', { kind: FENCE, x: s.x, y: s.y, ...plan, ...todo });
  addEntity(world, 'furniture', { kind: GATE, x: gate.x, y: gate.y, ...plan, ...todo });
}

/** Whether a trap may go at (x, y): outside the ring, off fields, pastures and roads, no piece. */
function trapGround(ctx: SystemContext, x: number, y: number): boolean {
  const { world, content } = ctx;
  const i = y * world.map.width + x;
  return (
    cheb(greenOf(world), { x, y, z: 0 }) > ringOf(world, content) &&
    openGround(world, content, x, y) &&
    !roadAt(world, i) &&
    !fieldsOf(world).some((f) => fieldTiles(f).includes(i)) &&
    !pasturesOf(world).some((p) => onPastureGround(p, world.map.width, x, y)) &&
    !furnitureOf(world).some((f) => f['x'] === x && f['y'] === y)
  );
}

/** Plans the next trap on its way, `trap.past` tiles or more past the ring. */
function planTrap(ctx: SystemContext, words: Words): void {
  const { world, content } = ctx;
  const t = content.fight.defence.trap;
  const way = waysCame(world)[pieces(world, TRAP).length]!;
  for (let past = t.past; past <= t.past + t.reach; past += 1) {
    const c = edgeTowards(world, content, way.x, way.y, past);
    const s = openNear(ctx, c, 1, greenOf(world), (x, y) => trapGround(ctx, x, y));
    if (!s) continue;
    planWork(ctx, TRAP, s, words, [way.line]);
    return;
  }
}

type Words = { where: string; why: string; strain: string };

export function planWall(ctx: SystemContext, kind: 'fence' | 'trap', words: Words): void {
  if (kind === 'fence') planFence(ctx, words);
  else planTrap(ctx, words);
}

/** Every minute: a pack animal on a built trap is hurt or killed by it, and the trap is spent. */
export function springTraps(ctx: SystemContext): void {
  const { world } = ctx;
  for (const trap of pieces(world, TRAP)) {
    if (trap['state'] !== 'built') continue;
    const beast = predatorsOf(ctx).find(
      (a) => a['x'] === trap['x'] && a['y'] === trap['y'] && a['z'] === 0 && a['state'] !== 'flee',
    );
    if (!beast || !tableOf(world, 'animal').includes(beast)) continue;
    const words = { wounded: 'defence.trapWounded', killed: 'defence.trapKilled' };
    woundPredator(ctx, beast, 0, trap['made'] as number, words);
    removeEntity(world, 'furniture', trap.id);
  }
}

/** Whether a predator or a raider in the valley is in sight of anyone up and about. */
function foeSeen(ctx: SystemContext): boolean {
  const folk = ctx.content.wild.folk;
  const sight = isNight(ctx) ? folk.sight.night : folk.sight.day;
  const up = people(ctx.world).filter((p) => upAndAbout(ctx, p));
  const raiders = tableOf(ctx.world, 'raider').filter((r) => r['state'] === 'in');
  return [...predatorsOf(ctx), ...raiders].some((f) =>
    up.some((p) => cheb(spotOf(p), { ...at(f), z: 0 }) <= sight),
  );
}

/** Every minute once a gate stands: shut with a foe in sight and nobody of the valley farther from
 * the green than the gate, else open; each turn a line. */
export function tendGate(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const gate = pieces(world, GATE).find((f) => f['state'] === 'built');
  if (!gate) return;
  const g = greenOf(world);
  const edge = cheb(g, { ...at(gate), z: 0 });
  const out = people(world).some(
    (p) => p['status'] === 'alive' && cheb(g, { ...at(p), z: 0 }) > edge,
  );
  const foe = !out && foeSeen(ctx);
  const shut = state['gateShut'] ?? 0;
  if (foe && !shut)
    state['gateShut'] = ctx.emit('defence.gateShut', { causes: [gate['made'] as number] });
  else if (!foe && shut) {
    const why = content.fight.defence.fence.open[out ? 'outside' : 'clear'];
    ctx.emit('defence.gateOpen', { causes: [shut], data: { why } });
    state['gateShut'] = 0;
  }
}
