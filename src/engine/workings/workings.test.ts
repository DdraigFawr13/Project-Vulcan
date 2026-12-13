// 6F Slice 6 (V-295): props, cave-ins and mine floods. A tile dug while logs are held is propped;
// one dug with none stands unpropped under a line; only unpropped tiles fall, and the fall's line
// names the missing props and the logs held; digging through it clears it. Ten wet days running
// flood a shaft's lowest workings, naming the rain, and work waits until it drains; groundwater
// broken into floods the working, naming it.
import { describe, expect, it } from 'vitest';
import { content as game, type Content } from '../../content/index.ts';
import {
  allLines,
  createSim,
  createWorld,
  step,
  submitCommand,
  withoutAccidents,
} from '../index.ts';
import type { EntityRow, WorldState } from '../core/index.ts';
import { addEntity, removeEntity } from '../entity/index.ts';
import { itemsOf } from '../goods/index.ts';
import { layerOf, setTile } from '../map/index.ts';
import { contextFor } from '../sim/system.ts';
import { renderEvent } from '../log/render.ts';
import { workingsSystem } from './system.ts';
import { dugOf, fallsOf, floodsOf, propsOf } from './tables.ts';
import { noteDug } from './props.ts';
import { floodedAt } from './flood.ts';

const quiet = withoutAccidents(game);
/** Every unpropped tile falls the day it is looked at. */
const falling: Content = {
  ...quiet,
  seasons: {
    ...quiet.seasons,
    under: { ...quiet.seasons.under, fall: { ...quiet.seasons.under.fall, odds: 1 } },
  },
};

/** A world three days on, with a shaft sunk to level 2 a few tiles from the green. */
function sunk(content: Content) {
  const sim = createSim(content);
  const world = createWorld(sim, 'anvil');
  const { startX: x, startY: y } = world.map;
  submitCommand(world, { tick: 1, kind: 'sinkShaft', data: { x: x + 6, y, z: 0, to: 2 } });
  // Three days on, the first logs lie in the store.
  step(world, sim, 3 * 1440);
  // The shaft row the miners would work from.
  addEntity(world, 'shaft', {
    ...{ x: x + 6, y, metal: 'iron', to: 2, state: 'done', depth: 2 },
    ...{ sentBack: 0, line: world.begunEvent, why: '' },
  });
  return { sim, world, foot: { x: x + 6, y } };
}

const miner = (world: WorldState): EntityRow =>
  world.entities['person']!.find((p) => p['status'] === 'alive')!;

/** Digs out the tile (x, y) on level 2 as a miner would, and notes it. */
function dig(sim: ReturnType<typeof createSim>, world: WorldState, x: number, y: number): number {
  const ctx = contextFor(world, sim, workingsSystem);
  const layer = layerOf(world.map, 2)!;
  const i = y * world.map.width + x;
  const rock = layer.tiles[i]!;
  const floor = sim.content.terrain.kinds.findIndex((k) => k.id === 'stone-floor');
  const line = ctx.emit('mine.dug', {
    causes: [world.begunEvent],
    data: { name: 'Test', rock: 'rock', level: 2, gave: '' },
  });
  setTile(ctx, x, y, floor, line, 2);
  const p = miner(world);
  p['plan'] = 0;
  noteDug(ctx, p, { x, y, z: 2 }, line, rock);
  return line;
}

const lines = (world: WorldState, type: string) => allLines(world).filter((e) => e.type === type);

describe('props and cave-ins', () => {
  it('props a tunnel while logs are held, and only an unpropped tile falls', () => {
    const { sim, world, foot } = sunk(falling);
    // Logs in hand: the first tile gets a prop that holds the next three.
    for (let k = 1; k <= 3; k += 1) dig(sim, world, foot.x + k, foot.y);
    expect(propsOf(world).length).toBe(1);
    expect(lines(world, 'mine.unpropped').length).toBe(0);
    // No logs anywhere: two more tiles beyond the prop's hold stand unpropped, under one line.
    for (const i of itemsOf(world).filter((r) => r['kind'] === 'logs'))
      removeEntity(world, 'item', i.id);
    for (let k = 5; k <= 6; k += 1) dig(sim, world, foot.x + k, foot.y);
    expect(lines(world, 'mine.unpropped').length).toBe(1);
    const bare = dugOf(world).filter((d) => (d['bare'] as number) > 0);
    expect(bare.map((d) => d['x'])).toEqual([foot.x + 5, foot.x + 6]);
    // Someone stands on one with a stone at their feet.
    const p = miner(world);
    Object.assign(p, { x: foot.x + 5, y: foot.y, z: 2, path: [] });
    const stone = addEntity(world, 'item', {
      kind: 'stone',
      count: 5,
      x: foot.x + 5,
      y: foot.y,
      z: 2,
      made: 0,
    });
    // The day's look: both unpropped tiles fall, the propped ones stand.
    workingsSystem.run!(contextFor(world, sim, workingsSystem));
    // Nobody and nothing is left in the rock: both are beside it, on open ground.
    expect([p['x'], p['z']]).not.toEqual([foot.x + 5, 2]);
    const left = itemsOf(world).find((r) => r.id === stone)!;
    expect(left['x']).not.toBe(foot.x + 5);
    expect(allLines(world).some((e) => e.type === 'health.hurt' || e.type === 'health.died')).toBe(
      true,
    );
    const fell = lines(world, 'mine.fellIn');
    expect(fell.map((e) => e.data['x'])).toEqual([foot.x + 5, foot.x + 6]);
    expect(String(fell[0]!.data['why'])).toContain('no logs');
    expect(fell[0]!.data['logs']).toBe('no logs are held');
    expect(fell[0]!.causes).toContain(bare[0]!['line']);
    expect(renderEvent(fell[0]!, sim.templates)).toMatch(
      new RegExp(
        `^The tunnel on level 2 fell in at ${foot.x + 5}, ${foot.y}: no prop held it: it was dug while no logs could be had; no logs are held\\. ${p['name']} was under it\\.`,
      ),
    );
    const layer = layerOf(world.map, 2)!;
    const i = foot.y * world.map.width + foot.x + 5;
    expect(sim.content.terrain.kinds[layer.tiles[i]!]!.stone).toBe(true);
    expect(layer.tileCauses[i]).toBe(fell[0]!.id);
    expect(dugOf(world).length).toBe(3);
    // Digging it out again clears the fall.
    dig(sim, world, foot.x + 5, foot.y);
    expect(lines(world, 'mine.dugThrough').length).toBe(1);
    expect(fallsOf(world).map((f) => f['x'])).toEqual([foot.x + 6]);
  });

  it('a rotted prop in a working still used is renewed; in a spent one the tunnel falls', () => {
    const { sim, world, foot } = sunk(falling);
    dig(sim, world, foot.x + 1, foot.y);
    const rot = sim.content.seasons.under.prop.rot;
    for (const r of propsOf(world)) r['day'] = -rot;
    workingsSystem.run!(contextFor(world, sim, workingsSystem));
    expect(lines(world, 'mine.propsRenewed').length).toBe(1);
    expect(lines(world, 'mine.fellIn').length).toBe(0);
    world.entities['shaft']!.at(-1)!['state'] = 'spent';
    for (const r of propsOf(world)) r['day'] = -rot;
    workingsSystem.run!(contextFor(world, sim, workingsSystem));
    expect(lines(world, 'mine.propsRotted').length).toBe(1);
    const fell = lines(world, 'mine.fellIn');
    expect(fell.length).toBe(1);
    expect(String(fell[0]!.data['why'])).toContain('rotted');
  });
});

describe('mine floods', () => {
  it('ten wet days flood the shaft, naming the rain, until dry days drain it', () => {
    const { sim, world, foot } = sunk(quiet);
    const ctx = contextFor(world, sim, workingsSystem);
    const weather = world.systems['weather']!;
    const rain = sim.content.seasons.under.flood.rain;
    weather['wetRun'] = rain - 1;
    workingsSystem.run!(ctx);
    expect(floodsOf(world).length).toBe(0);
    weather['wetRun'] = rain;
    workingsSystem.run!(ctx);
    const flooded = lines(world, 'mine.flooded');
    expect(flooded.length).toBe(1);
    expect(renderEvent(flooded[0]!, sim.templates)).toMatch(
      new RegExp(`^${rain} days of rain ran down the iron shaft and flooded the lowest workings`),
    );
    expect(floodedAt(world, sim.content, { x: foot.x + 3, y: foot.y, z: 2 })).toBe(true);
    expect(floodedAt(world, sim.content, { x: foot.x + 3, y: foot.y, z: 1 })).toBe(false);
    Object.assign(weather, { wetRun: 0, dryRun: sim.content.seasons.under.flood.dry });
    workingsSystem.run!(ctx);
    expect(lines(world, 'mine.floodDrained').length).toBe(1);
    expect(floodedAt(world, sim.content, { x: foot.x + 3, y: foot.y, z: 2 })).toBe(false);
  });

  it('groundwater nobody had seen floods a working on level 1, naming it', () => {
    const { sim, world } = sunk(quiet);
    const ctx = contextFor(world, sim, workingsSystem);
    const layer = layerOf(world.map, 1)!;
    const gw = sim.content.terrain.kinds.findIndex((k) => k.id === 'groundwater');
    const i = layer.tiles.findIndex(
      (t, j) => t === gw && layer.tiles[j - 1] !== gw && !layer.known[j - 1],
    );
    const W = world.map.width;
    const at = { x: (i % W) - 1, y: Math.floor(i / W), z: 1 };
    const p = miner(world);
    noteDug(ctx, p, at, world.begunEvent, layer.tiles[i - 1]!);
    const flood = lines(world, 'mine.floodedGround');
    expect(flood.length).toBe(1);
    expect(flood[0]!.data['name']).toBe(p['name']);
    expect(floodedAt(world, sim.content, at)).toBe(true);
    // Once seen, the same water floods nothing more.
    layer.known.fill(1);
    floodsOf(world)[0]!['state'] = 'drained';
    noteDug(ctx, p, { ...at, y: at.y + 1 }, world.begunEvent, layer.tiles[i - 1]!);
    expect(lines(world, 'mine.floodedGround').length).toBe(1);
  });
});
