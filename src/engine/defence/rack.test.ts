// P8 Slice 3 part 3 (V-378 defaults, V-386): weapon racks in the hall and the safe place, filled
// by stock levels. The colony asks a rack once a Militia law stands and the Stock sheet asks arms;
// the bowyer makes for it with nobody's own want; at the bell a militia member first takes up what
// they lack from the nearest rack; racked arms are nobody's free tools.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import {
  furnitureOf,
  greenOf,
  houseAt,
  housesOf,
  mainOf,
  roomsOf,
  siteFor,
} from '../build/index.ts';
import { clockAt, TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { addEntity, removeEntity } from '../entity/index.ts';
import { armsHeld, freeTools, heldBy, layItem, RACKED, rackedCount } from '../goods/index.ts';
import { createSim, createWorld, step, submitCommand, withoutAccidents } from '../index.ts';
import { animalsOf } from '../wild/index.ts';
import { inMilitia, nextDefence } from './index.ts';

const content = withoutAccidents(game);
const sim = createSim(content);
type World = ReturnType<typeof createWorld>;
const lines = (w: World, type: string) => w.log.filter((e) => e.type === type);
const people = (w: World) => (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive');
const lever = (w: World, kind: string, data: Record<string, number | string>) =>
  submitCommand(w, { tick: w.tick + 1, kind, data });
const RACK = content.fight.defence.rack.piece;

/** Gwerin's first week at 10:00, run once; each test takes a copy whose built house is the hall,
 * no beast near, one bold grown-up keeping arms under Every able. */
let base: World | undefined;
function morning(): { w: World; hall: EntityRow; armed: EntityRow } {
  if (!base) {
    base = createWorld(sim, 'gwerin');
    step(base, sim, 7 * TICKS_PER_DAY);
    while (clockAt(base.tick, content.calendar).hour !== 10) step(base, sim, 60);
  }
  const w = structuredClone(base);
  const hall = housesOf(w).find((h) => !h['of'] && h['state'] === 'built')!;
  Object.assign(hall, { hall: 1, owner: 0 });
  for (const a of animalsOf(w)) if (a['pack']) removeEntity(w, 'animal', a.id);
  const armed = people(w)[0]!;
  for (const t of (w.entities['trait'] ?? []).filter((r) => r['person'] === armed.id))
    removeEntity(w, 'trait', t.id);
  for (const trait of ['steady', 'hardy']) addEntity(w, 'trait', { person: armed.id, trait });
  lever(w, 'setLaw', { law: 'militia', setting: 'able' });
  step(w, sim, 2);
  return { w, hall, armed };
}

/** A rack standing in the hall, where the colony would put it. */
function standRack(w: World, hall: EntityRow): EntityRow {
  const rr = roomsOf(w, content).find((r) => mainOf(w, r.h).id === hall.id)!;
  const at = siteFor(w, content, rr, RACK)!;
  const id = addEntity(w, 'furniture', {
    ...{ kind: RACK, x: at.x, y: at.y, z: 0, facing: at.facing, quality: 0, maker: 0 },
    ...{ owner: 0, made: w.begunEvent, line: w.begunEvent, state: 'built', have: 3, work: 0 },
    waited: 0,
  });
  return furnitureOf(w).find((f) => f.id === id)!;
}

/** Lays `kind` on the rack. */
const rackIt = (w: World, rack: EntityRow, kind: string, count = 1): EntityRow => {
  const at = { x: rack['x'] as number, y: rack['y'] as number, z: 0 };
  const id = layItem(w, { kind, count, ...at, made: w.begunEvent }, { state: RACKED });
  return (w.entities['item'] ?? []).find((i) => i.id === id)!;
};

const inHouse = (w: World, f: EntityRow): number | undefined => {
  const h = houseAt(w, f['x'] as number, f['y'] as number);
  return h ? mainOf(w, h).id : undefined;
};

describe('weapon racks', () => {
  it('are asked in the hall once a Militia law stands and the Stock sheet asks arms', () => {
    const { w, hall } = morning();
    step(w, sim, 61);
    // No level above None: nothing to keep, so no rack.
    expect(furnitureOf(w).filter((f) => f['kind'] === RACK)).toEqual([]);
    lever(w, 'setStock', { good: 'spears', level: 'some' });
    step(w, sim, 61);
    const rack = furnitureOf(w).find((f) => f['kind'] === RACK)!;
    expect(rack['state']).toBe('plan');
    expect(inHouse(w, rack)).toBe(hall.id);
    const asked = lines(w, 'build.workWanted').at(-1)!;
    expect(asked.data['where']).toBe(content.fight.defence.rack.where.hall);
    expect(asked.causes).toContain(lines(w, 'goods.stockSet').at(-1)!.id);
    expect(nextDefence(w, content).kind).not.toBe('rack');
    expect(w.commandLog.map((c) => c.kind)).toEqual(['setLaw', 'setStock']);
  });

  it('are filled by the bowyer to the level with nobody wanting a bow', () => {
    const { w, hall } = morning();
    const rack = standRack(w, hall);
    lever(w, 'setStock', { good: 'bows', level: 'some' });
    const before = lines(w, 'arms.made').length;
    for (let h = 0; h < 48 && rackedCount(w, content, 'bows') < 1; h += 1) step(w, sim, 60);
    expect(rackedCount(w, content, 'bows')).toBeGreaterThan(0);
    const made = lines(w, 'arms.made').slice(before)[0]!;
    expect(made.data['made']).toContain('for the rack at the hall');
    expect(made.causes).toContain(lines(w, 'goods.stockSet').at(-1)!.id);
    const bow = (w.entities['item'] ?? []).find((i) => i['kind'] === 'hunting-bow')!;
    expect([bow['x'], bow['y'], bow['state']]).toEqual([rack['x'], rack['y'], RACKED]);
  });

  it('arm the militia at the bell, and are no free tool for a hunter', () => {
    const { w, hall, armed } = morning();
    const rack = standRack(w, hall);
    const spear = rackIt(w, rack, 'iron-spear');
    rackIt(w, rack, 'war-helm');
    // Nobody takes a racked spear up as a free tool; it stays on the rack.
    expect(freeTools(w, content, 'spear').map((i) => i.id)).not.toContain(spear.id);
    step(w, sim, 120);
    expect([spear['x'], spear['y'], spear['state']]).toEqual([rack['x'], rack['y'], RACKED]);
    expect(inMilitia(w, content, armed)).toBe(true);
    for (const p of people(w)) Object.assign(p, { ...greenOf(w), z: 0, path: [], job: '' });
    lever(w, 'ringBell', { on: 1 });
    step(w, sim, 40);
    const took = lines(w, 'defence.armed');
    expect(took).toHaveLength(1);
    expect(took[0]!.actors).toEqual([armed.id]);
    expect(took[0]!.causes).toContain(lines(w, 'defence.rang')[0]!.id);
    expect(took[0]!.data['took']).toContain('an iron spear and a helm');
    expect(heldBy(w, content, armed.id).map((i) => i.id)).toContain(spear.id);
    expect(armsHeld(w, armed.id, 'war-helm')).toHaveLength(1);
    expect(rackedCount(w, content, 'spears') + rackedCount(w, content, 'helms')).toBe(0);
    expect(armed['doing']).toBe('muster');
  });
});
