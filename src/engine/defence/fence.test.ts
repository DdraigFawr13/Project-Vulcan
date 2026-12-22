// P8 Slice 5 (V-378): the stake fence is asked only after a raid or an outlaw's theft under a
// Militia law; its gate is shut only with a foe in sight and nobody of the valley outside; a pit
// trap catches a wolf and no person or kept beast of the valley.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { fieldsOf, fieldTiles, furnitureOf, greenOf, ringOf } from '../build/index.ts';
import { cheb, TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { addEntity, removeEntity } from '../entity/index.ts';
import { createSim, createWorld, step, submitCommand, withoutAccidents } from '../index.ts';
import { emit, templatesOf } from '../log/index.ts';
import { animalsOf } from '../wild/index.ts';
import { FENCE, GATE, nextDefence, TRAP } from './index.ts';

const content = withoutAccidents(game);
const sim = createSim(content);
type World = ReturnType<typeof createWorld>;
const lines = (w: World, type: string) => w.log.filter((e) => e.type === type);
const people = (w: World) => (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive');

/** Gwerin's third day, run once; each test takes a copy with no beast near. */
let base: World | undefined;
function valley(militia = 'able'): World {
  if (!base) {
    base = createWorld(sim, 'gwerin');
    step(base, sim, 2 * TICKS_PER_DAY + 600);
  }
  const w = structuredClone(base);
  for (const a of animalsOf(w)) if (a['pack']) removeEntity(w, 'animal', a.id);
  submitCommand(w, {
    tick: w.tick + 1,
    kind: 'setLaw',
    data: { law: 'militia', setting: militia },
  });
  step(w, sim, 2);
  return w;
}

/** An outlaw's theft written now, then the next hour's look. */
function theft(w: World): number {
  const data = { name: 'Rurik', goods: '2 bread', from: 'the store', where: 'wood', food: '0' };
  const line = emit(w, templatesOf(content.events), 'outlaw.raided', {
    causes: [w.begunEvent],
    data: { ...data, secret: '', seen: '' },
  });
  step(w, sim, 60);
  return line;
}

function piece(w: World, kind: string, x: number, y: number): EntityRow {
  const id = addEntity(w, 'furniture', {
    ...{ kind, x, y, z: 0, facing: 's', quality: 0, maker: 0, owner: 0 },
    ...{ made: w.begunEvent, line: w.begunEvent, state: 'built', have: 2, work: 0, waited: 0 },
  });
  return furnitureOf(w).find((f) => f.id === id)!;
}

/** A wolf at (x, y), from the valley as it began. */
function wolf(w: World, x: number, y: number): EntityRow {
  const { id: _, ...row } = animalsOf(base!).find((a) => a['pack'])!;
  const id = addEntity(w, 'animal', { ...row, x, y, z: 0, path: [], state: '', hurt: 0 });
  return animalsOf(w).find((a) => a.id === id)!;
}

describe('the stake fence', () => {
  it('is asked only after a raid or theft, under a militia law, with a gate', () => {
    const calm = valley();
    step(calm, sim, 120);
    expect(furnitureOf(calm).some((f) => f['kind'] === FENCE)).toBe(false);
    const none = valley('none');
    theft(none);
    expect(furnitureOf(none).some((f) => f['kind'] === FENCE)).toBe(false);
    const w = valley();
    const raid = theft(w);
    const fence = furnitureOf(w).filter((f) => f['kind'] === FENCE || f['kind'] === GATE);
    expect(fence.filter((f) => f['kind'] === GATE)).toHaveLength(1);
    expect(fence.length).toBeGreaterThan(2);
    const asked = lines(w, 'build.workWanted').filter((e) => e.causes.includes(raid));
    expect(asked).toHaveLength(1);
    for (const f of fence) expect(f['line']).toBe(asked[0]!.id);
    // At the ring's edge, never where the player put it.
    const g = greenOf(w);
    for (const f of fence)
      expect(cheb(g, { x: f['x'] as number, y: f['y'] as number, z: 0 })).toBeLessThanOrEqual(
        ringOf(w, content),
      );
    expect(w.commandLog.map((c) => c.kind)).toEqual(['setLaw']);
    expect(nextDefence(w, content).kind).not.toBe('fence');
  });
});

describe('the gate', () => {
  it('shuts only with a foe in sight and nobody of the valley outside', () => {
    const w = valley();
    const g = greenOf(w);
    const ring = ringOf(w, content);
    piece(w, GATE, g.x + ring, g.y);
    const folk = people(w);
    for (const p of folk) Object.assign(p, { x: g.x, y: g.y, z: 0, path: [], doing: '' });
    step(w, sim, 1);
    expect(lines(w, 'defence.gateShut')).toHaveLength(0);
    const beast = wolf(w, g.x + 2, g.y);
    step(w, sim, 1);
    expect(lines(w, 'defence.gateShut')).toHaveLength(1);
    // Someone beyond the fence: it opens, and says why.
    Object.assign(folk[0]!, { x: g.x + ring + 3, y: g.y, path: [] });
    step(w, sim, 1);
    expect(lines(w, 'defence.gateOpen').at(-1)!.data['why']).toBe(
      content.fight.defence.fence.open.outside,
    );
    Object.assign(folk[0]!, { x: g.x, y: g.y, path: [] });
    removeEntity(w, 'animal', beast.id);
    step(w, sim, 1);
    expect(lines(w, 'defence.gateShut')).toHaveLength(1);
  });
});

describe('the pit traps', () => {
  it('are dug past the ring, off the fields, on the way the trouble came', () => {
    const w = valley();
    theft(w);
    for (const f of furnitureOf(w))
      if (f['kind'] === FENCE || f['kind'] === GATE) f['state'] = 'built';
    step(w, sim, 60);
    const traps = furnitureOf(w).filter((f) => f['kind'] === TRAP);
    expect(traps).toHaveLength(1);
    const [x, y] = [traps[0]!['x'] as number, traps[0]!['y'] as number];
    expect(cheb(greenOf(w), { x, y, z: 0 })).toBeGreaterThan(ringOf(w, content));
    const i = y * w.map.width + x;
    expect(fieldsOf(w).some((f) => fieldTiles(f).includes(i))).toBe(false);
  });

  it('catch a wolf, and never a person or a kept beast', () => {
    const w = valley();
    const g = greenOf(w);
    const trap = piece(w, TRAP, g.x + 3, g.y);
    const on = { x: trap['x'] as number, y: trap['y'] as number, z: 0 };
    const p = people(w)[0]!;
    Object.assign(p, { ...on, path: [], doing: '' });
    const { id: _, ...tame } = animalsOf(w).find((a) => !a['pack'])!;
    const kept = { ...tame, ...on, path: [], state: '' };
    const beast = addEntity(w, 'animal', kept);
    step(w, sim, 1);
    expect(furnitureOf(w).some((f) => f.id === trap.id)).toBe(true);
    expect(animalsOf(w).find((a) => a.id === beast)).toBeDefined();
    expect(p['status']).toBe('alive');
    expect(lines(w, 'defence.trapWounded')).toHaveLength(0);
    const one = wolf(w, on.x, on.y);
    step(w, sim, 1);
    expect(lines(w, 'defence.trapWounded')).toHaveLength(1);
    expect(one['hurt']).toBe(1);
    expect(furnitureOf(w).some((f) => f.id === trap.id)).toBe(false);
  });
});
