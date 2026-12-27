// P8 Slice 8 (V-443): magic that only holds the walking dead fast, or drives them off, turns them
// back; it lays none of them for good, as putting them down does.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { greenOf } from '../build/index.ts';
import { giftSystem } from '../gift/index.ts';
import { always, makeGifted, setLaw, taleOf } from '../herding/testbout.ts';
import { addEntity, alive, createSim, createWorld, grown } from '../index.ts';
import { contextFor } from '../sim/system.ts';
import { hostSystem } from './system.ts';
import { hostNow } from './tables.ts';

type Row = Parameters<typeof addEntity>[2];

/** One of the dead out for a night, a Gifted on the green who knows `spell` and stands. */
function night(school: string, spell: string) {
  const courage = { ...game.fight.courage, stand: -1000 };
  const fight = { ...game.fight, courage, magic: always(100)(game.fight.magic) };
  const sim = createSim({ ...game, fight });
  const w = createWorld(sim, 'ledger');
  w.tick = 400 * 1440 + 20 * 60 + 1;
  giftSystem.run!(contextFor(w, sim, giftSystem));
  const green = greenOf(w);
  for (const q of alive(w)) Object.assign(q, { x: 1, y: 1, z: 0, path: [], doing: '' });
  const p = alive(w).find((q) => grown(w, sim.content, q))!;
  makeGifted(w, p, school, spell);
  setLaw(w, 'strange-ways', 'welcome');
  taleOf(w, p);
  const { id: _, ...like } = structuredClone(p);
  const kin = { partner: 0, mother: 0, father: 0, household: 0 };
  const person = addEntity(w, 'person', {
    ...like,
    ...kin,
    name: 'Osric',
    status: 'buried',
  } as Row);
  addEntity(w, 'grave', {
    ...{ person, x: green.x + 3, y: green.y + 6, by: 0, line: 1, marker: 1, state: 'filled' },
    ...{ buried: 1, rite: 'bury', goods: '', worth: 0, young: 0, robbed: 0, robber: 0, found: 0 },
  });
  contextFor(w, sim, hostSystem).emit('below.woke', { data: { level: 4, tiles: 200 } });
  for (let i = 0; i < 9 * 60; i += 1) {
    Object.assign(p, { x: green.x, y: green.y, path: [] });
    hostSystem.run!(contextFor(w, sim, hostSystem));
    w.tick += 1;
  }
  const said = (type: string) => w.log.filter((e) => e.type === type);
  return { w, fought: String(said('host.fought')[0]!.data['fight']), laid: said('host.laid') };
}

describe('the walking dead before magic', () => {
  it('give ground to a grip of the earth and are still abroad; fire lays them', () => {
    const held = night('earth', 'earth_grip');
    expect(held.fought).toContain('the earth gripped the dead Osric fast');
    expect(held.fought).toContain('the dead gave ground');
    expect(held.laid).toEqual([]);
    expect(hostNow(held.w)).toBeDefined();
    const burnt = night('fire', 'flame_lash');
    expect(burnt.fought).toContain('went down in');
    expect(burnt.laid).toHaveLength(1);
  });
});
