// 6D Slice 2 part B, far work set up by its ground (V-041, V-231, V-247): clay for the kiln dug
// far from it on three digs in a season brings a clay yard by the bank, with a kiln of its own and
// a line citing the dig; the clay lying there is left for the yard, not carried to town; a potter
// bound for the yard's kiln packs food and a bedroll as a far miner does. Lime the same way.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import { streamFor } from '../core/index.ts';
import { addEntity } from '../entity/index.ts';
import { freeTile, itemsOf, layItem } from '../goods/index.ts';
import { emit, templatesOf } from '../log/index.ts';
import { packOfPerson } from '../land/index.ts';
import { reachFrom, walkAt, type Spot } from '../paths/index.ts';
import { createSim, createWorld, step, type SystemContext, type WorldState } from '../index.ts';
import { packForYard } from '../people/afield.ts';
import { greenOf, noteFarDig, stationsOf, yardKiln, yardOf } from './index.ts';
import { planYards } from './yards.ts';

const sim = createSim(content);
const cheb = (a: Spot, b: Spot) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const contextOf = (w: WorldState): SystemContext => ({
  world: w,
  content,
  state: w.systems['people']!,
  rng: () => streamFor(w, 'people'),
  emit: (type, fields) => emit(w, templatesOf(content.events), type, fields),
  hooks: {},
});

/** Open, flat ground the green can reach, `d` tiles (the larger axis) from it. */
function groundAt(w: WorldState, d: number): Spot {
  const map = w.map;
  const green = greenOf(w);
  const reach = reachFrom(content, map, green);
  for (let y = green.y - d; y <= green.y + d; y += 1)
    for (let x = green.x - d; x <= green.x + d; x += 1) {
      const i = y * map.width + x;
      if (cheb({ x, y, z: 0 }, green) !== d || walkAt(content, map, 0, i) !== 1) continue;
      if (freeTile(w, content, x, y) && !map.features[i] && reach({ x, y, z: 0 }))
        return { x, y, z: 0 };
    }
  throw new Error('no ground');
}

/** A world whose town kiln stands 3 tiles from the green, its ground all known. */
function withKiln(): WorldState {
  const w = createWorld(sim, 'anvil/1');
  // The diggers have seen the far ground they dug.
  w.map.known = new Uint8Array(w.map.known.length).fill(1);
  const at = groundAt(w, 3);
  const s = content.work.potter.kiln.size;
  addEntity(w, 'station', {
    ...{ kind: 'kiln', x: at.x, y: at.y, z: 0, w: s, h: s, state: 'built', line: w.begunEvent },
    ...{ have: 0, work: -1, made: w.begunEvent, lit: 0, litLine: 0, alert: 0, waitFor: '' },
    sent: 0,
  });
  return w;
}

describe('a clay yard', () => {
  it('is set by a far bank after three digs for the kiln, and keeps its clay', () => {
    const w = withKiln();
    const ctx = contextOf(w);
    const bank = groundAt(w, 60);
    const near = groundAt(w, 20);
    const dug = ctx.emit('town.ringWidened', { causes: [], data: { ring: 1 } });
    // Two far digs and a near one: no yard yet.
    noteFarDig(ctx, 'clay', bank.x, bank.y, dug);
    noteFarDig(ctx, 'clay', near.x, near.y, dug);
    noteFarDig(ctx, 'clay', bank.x, bank.y, dug);
    planYards(ctx, greenOf(w));
    expect(yardOf(w, 'clay')).toBeUndefined();
    noteFarDig(ctx, 'clay', bank.x, bank.y, dug);
    planYards(ctx, greenOf(w));
    const yard = yardOf(w, 'clay')!;
    expect(yard, 'a yard once three far digs are counted').toBeDefined();
    const line = w.log.find((e) => e.type === 'build.yardSited')!;
    expect(line.causes).toEqual([dug]);
    expect(yard['line']).toBe(line.id);
    const kiln = stationsOf(w).find((s) => s.id === yard['station'])!;
    expect(kiln['kind']).toBe('kiln');
    expect(
      cheb({ x: kiln['x'] as number, y: kiln['y'] as number, z: 0 }, bank),
    ).toBeLessThanOrEqual(content.town.yard.reach);
    // Once its kiln is built, clay lying at the yard stays there for it; haulers leave it.
    kiln['state'] = 'built';
    const id = layItem(w, { kind: 'clay', count: 4, ...bank, made: dug });
    step(w, sim, 1440);
    const clay = itemsOf(w).find((i) => i.id === id);
    expect(clay?.['holder'] ?? 0).toBe(0);
    expect(clay && cheb({ x: clay['x'] as number, y: clay['y'] as number, z: 0 }, bank)).toBe(0);
  });

  it('has a potter bound for its kiln pack food and a bedroll, as a far miner does', () => {
    const w = withKiln();
    const ctx = contextOf(w);
    const bank = groundAt(w, 60);
    for (let k = 0; k < content.town.yard.loads; k += 1)
      noteFarDig(ctx, 'clay', bank.x, bank.y, w.begunEvent);
    planYards(ctx, greenOf(w));
    const yard = yardOf(w, 'clay')!;
    const kiln = stationsOf(w).find((s) => s.id === yard['station'])!;
    kiln['state'] = 'built';
    expect(yardKiln(w, 'clay')?.id).toBe(kiln.id);
    const p = w.entities['person']!.find((q) => q['status'] === 'alive')!;
    const pack = content.work.mine.pack;
    Object.assign(p, { job: 'potter', plan: 0, path: Array.from({ length: pack + 1 }, () => 0) });
    packForYard(ctx, p);
    expect(p['packed'] ?? 0, 'not bound for the yard: no pack').toBe(0);
    p['plan'] = kiln.id;
    packForYard(ctx, p);
    expect(p['packed']).toBe(1);
    expect(packOfPerson(w, p).some((i) => content.life.eat[i['kind'] as string])).toBe(true);
  });

  it('has a lime twin: far limestone brings a lime yard, its burner packed as a far miner', () => {
    const w = withKiln();
    const ctx = contextOf(w);
    const rock = groundAt(w, 60);
    for (let k = 0; k < content.town.yard.loads; k += 1)
      noteFarDig(ctx, 'lime', rock.x, rock.y, w.begunEvent);
    planYards(ctx, greenOf(w));
    expect(yardOf(w, 'clay'), 'no clay was dug: no clay yard').toBeUndefined();
    const yard = yardOf(w, 'lime')!;
    expect(yard, 'a lime yard once three far breaks are counted').toBeDefined();
    expect(w.log.find((e) => e.id === yard['line'])?.type).toBe('build.yardSited');
    const kiln = stationsOf(w).find((s) => s.id === yard['station'])!;
    kiln['state'] = 'built';
    expect(yardKiln(w, 'lime')?.id).toBe(kiln.id);
    const p = w.entities['person']!.find((q) => q['status'] === 'alive')!;
    const job = content.buildings.masonry.lime.job;
    const path = Array.from({ length: content.work.mine.pack + 1 }, () => 0);
    Object.assign(p, { job, make: 'burn', plan: kiln.id, path });
    packForYard(ctx, p);
    expect(p['packed']).toBe(1);
  });
});
