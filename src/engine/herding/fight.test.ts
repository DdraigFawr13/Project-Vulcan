// The fight (P8 Slice 2, V-376): no child is fallen on or stands, a grown-up near a child in
// danger chooses to take them in (q5), and a blow's wound goes by weapon and armour (q4).
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import {
  cheb,
  clockAt,
  deriveStreamState,
  RngStream,
  TICKS_PER_DAY,
  yearNow,
} from '../core/index.ts';
import type { EntityRow } from '../core/index.ts';
import { greenOf } from '../build/index.ts';
import { addEntity, removeEntity, moveItem } from '../entity/index.ts';
import { HELD, layItem } from '../goods/index.ts';
import { reachFrom, walkAt, type Spot } from '../paths/index.ts';
import { createSim, createWorld, step, withoutAccidents, type WorldState } from '../index.ts';
import { animalsOf, packOf } from '../wild/index.ts';
import { armourOf, blowOn, bloodOf, fightScene, fightsOf } from './index.ts';
import type { SystemContext } from '../sim/index.ts';

const content = withoutAccidents(game);
const sim = createSim(content);
const lines = (w: WorldState, type: string) => w.log.filter((e) => e.type === type);

/** Open ground the green reaches, on the ring `d` tiles out from `from`: the first by scan. */
function openRing(w: WorldState, from: Spot, d: number): Spot {
  const reach = reachFrom(content, w.map, greenOf(w));
  const { width, height } = w.map;
  for (let y = Math.max(0, from.y - d); y <= Math.min(height - 1, from.y + d); y += 1)
    for (let x = Math.max(0, from.x - d); x <= Math.min(width - 1, from.x + d); x += 1) {
      const at = { x, y, z: 0 };
      if (cheb(at, from) !== d || w.map.features[y * width + x]) continue;
      if (walkAt(content, w.map, 0, y * width + x) === 1 && reach(at)) return at;
    }
  throw new Error('no open ground');
}

const put = (p: EntityRow, at: Spot, doing: string): void => {
  Object.assign(p, { ...at, path: [], job: '', target: -1, doing, stride: 0 });
};

/** `p` bold (steady) with an axe in hand. */
function boldArmed(w: WorldState, p: EntityRow): void {
  for (const t of (w.entities['trait'] ?? []).filter((r) => r['person'] === p.id))
    removeEntity(w, 'trait', t.id);
  addEntity(w, 'trait', { person: p.id, trait: 'steady' });
  const axe = content.items.find((i) => i.tool?.kind === 'axe')!.id;
  layItem(w, { kind: axe, count: 1, ...HELD, made: 0 }, { owner: p.id, state: 'held' });
}

/** A world at `hour` with the pack starving; `child` made a two-year-old of `parent`, both bold
 * with an axe in hand; everyone else asleep on the green. */
function setUp(hour: number) {
  const w = createWorld(sim, 'anvil/1');
  while (clockAt(w.tick, content.calendar).hour !== hour) step(w, sim, 60);
  const [parent, child, ...rest] = w.entities['person'] as [EntityRow, EntityRow, ...EntityRow[]];
  for (const q of rest) put(q, { ...greenOf(w), z: 0 }, 'sleep');
  Object.assign(child, { born: yearNow(w, content) - 2, mother: parent.id, father: 0 });
  boldArmed(w, parent);
  boldArmed(w, child);
  packOf(w)!['hunger'] = 16;
  const wolf = animalsOf(w).find((a) => a['pack'])!;
  return { w, parent, child, wolf, spot: openRing(w, greenOf(w), 22) };
}

describe('no child in a fight (V-250 q6, V-376 q5)', () => {
  it('a hungry wolf at night never goes for a child alone in the open', () => {
    const { w, parent, child, wolf, spot } = setUp(22);
    put(parent, { ...greenOf(w), z: 0 }, 'sleep');
    put(child, spot, 'sleep');
    Object.assign(wolf, { ...openRing(w, spot, 1), path: [], state: '' });
    step(w, sim, 30);
    expect(lines(w, 'wild.attacked')).toHaveLength(0);
    expect(lines(w, 'wild.cry')).toHaveLength(0);
  });

  it('a child in sight never stands; their parent chooses to take them in', () => {
    const { w, parent, child, wolf, spot } = setUp(12);
    put(child, spot, '');
    put(parent, openRing(w, spot, 2), '');
    Object.assign(wolf, { ...openRing(w, spot, 4), path: [], state: '' });
    step(w, sim, 1);
    const told = lines(w, 'wild.sighted')[0]!.data['told'] as string;
    expect(told).toContain(`${parent['name']} chose to take ${child['name']} in`);
    expect(told).not.toContain(`${child['name']} stood`);
    expect(child['doing']).toBe('flee');
    expect(parent['doing']).toBe('flee');
  });
});

describe('the sighting line', () => {
  it('does not tell the same choices again within the day', () => {
    const { w, parent, child, wolf, spot } = setUp(12);
    put(child, { ...greenOf(w), z: 0 }, 'sleep');
    for (let k = 0; k < 4; k += 1) {
      put(parent, spot, '');
      Object.assign(wolf, { ...openRing(w, spot, 4), path: [], state: '' });
      step(w, sim, 61);
    }
    const told = lines(w, 'wild.sighted').map((e) => e.data['told'] as string);
    expect(told.filter((t) => t.includes(parent['name'] as string))).toHaveLength(1);
  });
});

describe('a blow by weapon and armour (V-376 q4)', () => {
  /** Deep or grave wounds in 1,000 blows of `weapon` on one wearing `armour`. */
  const deepOf = (weapon: string, armour: string[]): number => {
    const rng = new RngStream({ t: deriveStreamState('fight', 't') }, 't');
    let deep = 0;
    for (let i = 0; i < 1000; i += 1) {
      const b = blowOn({ content }, rng, weapon, armour);
      if (b && b.severity !== 'light') deep += 1;
    }
    return deep;
  };

  it('cuts deeper with a blade than a tool, and deeper with a tool than fists', () => {
    expect(deepOf('blade', [])).toBeGreaterThan(deepOf('axe', []));
    expect(deepOf('axe', [])).toBeGreaterThan(deepOf('fists', []));
  });

  it('a leather coat makes a cut to what it covers lighter', () => {
    expect(deepOf('blade', ['leather-coat'])).toBeLessThan(deepOf('blade', []));
    expect(deepOf('bite', ['leather-coat'])).toBeLessThan(deepOf('bite', []));
  });

  it('reads a leather coat worn as armour', () => {
    const { w, parent } = setUp(12);
    const ctx = { world: w, content } as unknown as SystemContext;
    expect(armourOf(ctx, parent.id)).toEqual([]);
    const id = layItem(
      w,
      { kind: 'leather-coat', count: 1, ...HELD, made: 0 },
      { owner: parent.id, state: 'worn' },
    );
    moveItem(
      (w.entities['item'] ?? []).find((i) => i.id === id)!,
      { holder: parent.id },
    );
    expect(armourOf(ctx, parent.id)).toEqual(['leather-coat']);
  });

  it('keeps a row for a wolf fight with its sides and how it ended', () => {
    const { w, parent, child, wolf, spot } = setUp(22);
    put(child, { ...greenOf(w), z: 0 }, 'sleep');
    put(parent, spot, 'sleep');
    Object.assign(wolf, { ...openRing(w, spot, 1), path: [], state: '' });
    step(w, sim, 1);
    const row = fightsOf(w)[0]!;
    expect(row['kind']).toBe('wolf');
    expect(row['target']).toBe(parent.id);
    expect(['fled', 'killed', 'bitten', 'unhurt']).toContain(row['ended']);
    // The blood it drew lies on the map for the look's days (P8 Slice 3 part 4).
    const drew = row['ended'] === 'unhurt' ? 0 : 1;
    expect(Math.min(1, row['blood'] as number)).toBe(drew);
    expect(bloodOf(w, content)).toHaveLength(drew);
    w.tick += content.fight.defence.look.blood * TICKS_PER_DAY;
    expect(bloodOf(w, content)).toHaveLength(0);
  });
});

describe('the fight on the map (P8 Slice 3 part 4, V-378 q1)', () => {
  it('takes in the foe near those who stand, and those who run with a way ahead', () => {
    const { w, parent, child, wolf, spot } = setUp(12);
    const runner = (w.entities['person'] as EntityRow[])[2]!;
    put(parent, spot, 'stand');
    put(child, { ...greenOf(w), z: 0 }, 'sleep');
    put(runner, openRing(w, spot, 3), 'flee');
    runner['path'] = [spot.y * w.map.width + spot.x];
    Object.assign(wolf, { ...openRing(w, spot, 4), path: [], state: '' });
    const scene = fightScene(w, content)!;
    expect(scene.foes.map((a) => a.id)).toEqual([wolf.id]);
    expect(scene.stand.map((p) => p.id)).toEqual([parent.id]);
    expect(scene.run.map((p) => p.id)).toEqual([runner.id]);
    // Out of the look's reach of anyone who stands, the wolf is no foe on the map.
    const near = content.fight.defence.look.near;
    Object.assign(wolf, openRing(w, spot, near + 1));
    expect(fightScene(w, content)!.foes).toHaveLength(0);
    put(runner, spot, '');
    expect(fightScene(w, content)).toBeUndefined();
  });
});
