// 6D Slice 5 part A done-whens (V-255): a long walk from home or a frost queue over its line
// brings another well whose line cites the minutes; one draws at a well at a time, the wait
// counted; stumbles in the dark bring a lamp post by the hall door, whose light keeps the
// ground round it safe; a home's slops foul the water by it, and a flux from it brings a
// cesspit behind that home. Every new work's line names its strain. No lever and no order is
// used.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { addEntity } from '../entity/index.ts';
import { allLines, createSim, createWorld, step, type EntityRow } from '../index.ts';
import { contextFor } from '../sim/system.ts';
import { isDark, lampSystem, lightPosts, litAt } from '../lamp/index.ts';
import { drankAt } from '../care/index.ts';
import { peopleSystem } from '../people/index.ts';
import { stumbleMinute } from '../people/stumble.ts';
import { buildSystem, furnitureOf, greenOf, housesOf } from './index.ts';
import { placeHouse } from './houses.ts';
import { chooseHouse, outsideOf, rectOf } from './site.ts';
import { noteStrain } from './strains.ts';
import { planMoreWells } from './wellmore.ts';
import { planLampPosts } from './lampposts.ts';
import { planCesspits, sloppedBy } from './cesspits.ts';

type World = ReturnType<typeof createWorld>;
type Sim = ReturnType<typeof createSim>;
const DAY = 1440;
const living = (w: World) =>
  (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive').sort((a, b) => a.id - b.id);
const wanted = (w: World) => allLines(w).filter((e) => e.type === 'build.workWanted');

/** A built home for `p`, sited as the colony would. */
function homeFor(w: World, sim: Sim, p: EntityRow | undefined): EntityRow {
  const ctx = contextFor(w, sim, buildSystem);
  const pick = chooseHouse(w, sim.content, greenOf(w), 1)!;
  const id = placeHouse(ctx, pick.site, pick.size, pick.wall, 1, {
    why: 'test',
    owner: p?.id ?? 0,
  });
  const h = housesOf(w).find((r) => r.id === id)!;
  const line = allLines(w).at(-1)!.id;
  Object.assign(h, { state: 'built', built: line, moved: line, tried: -1e9 });
  return h;
}

/** A built well at (x, y). */
const wellAt = (w: World, x: number, y: number) =>
  addEntity(w, 'furniture', {
    ...{ kind: 'well', x, y, z: 0, facing: 's', quality: 0, maker: 0, owner: 0 },
    ...{ made: 0, line: 0, state: 'built', have: 0, work: 0, waited: 0 },
  });

/** The smoke valley an hour in, everyone housed, a well far off in the corner. */
function housed(sim: Sim) {
  const w = createWorld(sim, 'smoke');
  step(w, sim, 60);
  homeFor(w, sim, undefined);
  const homes = living(w).map((p) => homeFor(w, sim, p));
  wellAt(w, 2, 2);
  return { w, homes };
}

const doorOf = (w: World, h: EntityRow) => {
  const d = h['door'] as number;
  return outsideOf(rectOf(h), { x: d % w.map.width, y: Math.floor(d / w.map.width), z: 0 });
};

describe('growing pains: wells', () => {
  it('a long walk from a home brings another well by it, its line citing the minutes', () => {
    const sim = createSim(game);
    const { w, homes } = housed(sim);
    const ctx = contextFor(w, sim, buildSystem);
    const day = Math.floor(w.tick / DAY);
    Object.assign(ctx.state, { wellsSeen: 1, wellSince: day - 28, moreWellDay: 0 });
    const home = homes[0]!;
    const at = doorOf(w, home);
    // Two people at most live there; 900 minutes a day of walks out is far over the line.
    for (let d = day - 27; d <= day; d += 1)
      addEntity(w, 'strain', {
        strain: 'walk',
        day: d,
        n: 900,
        x: at.x,
        y: at.y,
        of: home.id,
        line: 0,
      });
    planMoreWells(ctx, greenOf(w));
    const line = wanted(w).at(-1)!;
    expect(line.data['strain']).toBe('the walk to water');
    expect(line.data['why']).toMatch(/walk \d+ minutes a day to water and back/);
    expect(line.causes).toContain(home['built']);
    const plan = furnitureOf(w).find((f) => f['kind'] === 'well' && f['state'] === 'plan')!;
    expect(plan['line']).toBe(line.id);
    expect(
      Math.max(Math.abs((plan['x'] as number) - at.x), Math.abs((plan['y'] as number) - at.y)),
    ).toBeLessThanOrEqual(game.town.strains.well.near);
    // One at a time: no other while it is planned.
    ctx.state['moreWellDay'] = 0;
    planMoreWells(ctx, greenOf(w));
    expect(wanted(w)).toHaveLength(1);
  });

  it('a frost queue over its line brings another well, its line naming the minutes waited', () => {
    const sim = createSim(game);
    const { w } = housed(sim);
    const ctx = contextFor(w, sim, buildSystem);
    const day = Math.floor(w.tick / DAY);
    Object.assign(ctx.state, { wellsSeen: 1, wellSince: day - 28, moreWellDay: 0 });
    noteStrain(w, 'queue', 30, { x: 2, y: 2 });
    planMoreWells(ctx, greenOf(w));
    expect(wanted(w)).toHaveLength(0);
    noteStrain(w, 'queue', 200, { x: 2, y: 2 });
    ctx.state['moreWellDay'] = 0;
    planMoreWells(ctx, greenOf(w));
    const line = wanted(w).at(-1)!;
    expect(line.data['strain']).toBe('the queue at the well');
    expect(line.data['why']).toContain('230 minutes');
  });

  it('one draws at a well at a time; the other waits, and the wait is counted', () => {
    const sim = createSim(game);
    const w = createWorld(sim, 'smoke');
    step(w, sim, 60);
    const [a, b] = living(w);
    const at = { x: a!['x'] as number, y: (a!['y'] as number) + 1 };
    wellAt(w, at.x, at.y);
    const i = at.y * w.map.width + at.x;
    for (const p of [a!, b!])
      Object.assign(p, {
        x: at.x,
        y: at.y - 1,
        z: 0,
        path: [],
        doing: 'drink',
        drinkAt: i + 1,
        draw: 0,
      });
    peopleSystem.run!(contextFor(w, sim, peopleSystem));
    const drawers = [a!, b!].filter((p) => (p['draw'] as number) > 0);
    expect(drawers).toHaveLength(1);
    const queue = (w.entities['strain'] ?? []).filter((r) => r['strain'] === 'queue');
    expect(queue.reduce((n, r) => n + (r['n'] as number), 0)).toBe(1);
  });
});

describe('growing pains: the dark', () => {
  it('stumbles in the dark bring a lamp post by the hall door; its light keeps the ground round it', () => {
    const sim = createSim(game);
    // Every dark step stumbles, for the stumbles this test makes, not for the walking before.
    const dark = { ...game.town.strains.dark, per: 1 };
    const sure = createSim({
      ...game,
      town: { ...game.town, strains: { ...game.town.strains, dark } },
    });
    const { w, homes } = housed(sim);
    const hall = housesOf(w).find((h) => !h['owner'] && h['state'] === 'built')!;
    hall['hall'] = hall['built'] as number;
    while (!isDark(sim.content, w.tick)) step(w, sim, 30);
    const p = living(w)[0]!;
    // Out on open ground after dusk, a step taken: a bruise, and a stumble counted.
    const spot = doorOf(w, homes[1]!);
    Object.assign(p, { x: spot.x, y: spot.y, z: 0 });
    const people = contextFor(w, sure, peopleSystem);
    const before = allLines(w).length;
    stumbleMinute(people, p, true);
    stumbleMinute(people, p, true);
    const hurtOf = () =>
      allLines(w)
        .slice(before)
        .filter((e) => e.type === 'health.hurt' && e.actors.includes(p.id));
    const hurt = hurtOf();
    expect(hurt).toHaveLength(2);
    expect(hurt[0]!.data['what']).toContain('stumbled in the dark');
    const ctx = contextFor(w, sim, buildSystem);
    ctx.state['lampDay'] = 0;
    planLampPosts(ctx, greenOf(w));
    const line = wanted(w).at(-1)!;
    expect(line.data['strain']).toBe('the dark');
    expect(line.data['where']).toBe('by the hall door');
    expect(line.causes).toEqual(expect.arrayContaining(hurt.map((e) => e.id)));
    const post = furnitureOf(w).find((f) => f['kind'] === 'lamp-post')!;
    post['state'] = 'built';
    const [x, y] = [post['x'] as number, post['y'] as number];
    expect(litAt(w, sim.content, x, y)).toBe(false);
    // Someone walks past after dark: it is lit from the store's candles.
    Object.assign(p, { x: x + 1, y });
    lightPosts(contextFor(w, sim, lampSystem), p);
    expect(litAt(w, sim.content, x + 3, y)).toBe(true);
    expect(litAt(w, sim.content, x + 5, y)).toBe(false);
    // On the lit ground nobody stumbles.
    stumbleMinute(people, p, true);
    expect(hurtOf()).toHaveLength(2);
  });
});

describe('growing pains: slops', () => {
  it('slops foul the water by a home; a flux from it brings a cesspit, then the water is clean', () => {
    const sure = {
      ...game,
      health: {
        ...game.health,
        ills: game.health.ills.map((i) =>
          i.id === 'flux' ? { ...i, catch: game.health.sick.per } : i,
        ),
      },
    };
    const sim = createSim(sure);
    const { w, homes } = housed(sim);
    const home = homes[0]!;
    const r = rectOf(home);
    // A drink at a tile two from its wall (taken as water for the rule's geometry).
    const tile = r.y * w.map.width + r.x + r.w + 1;
    expect(sloppedBy(w, sim.content, r.x + r.w + 1, r.y)?.id).toBe(home.id);
    const p = living(w)[0]!;
    drankAt(contextFor(w, sim, peopleSystem), p, tile);
    const bout = (w.entities['ill'] ?? []).find((b) => b['person'] === p.id)!;
    expect(bout['how']).toContain('home');
    expect(bout['cause']).toBe(home['built']);
    // Once it shows, a cesspit is wanted behind that home.
    const ctx = contextFor(w, sim, buildSystem);
    ctx.state['pitDay'] = 0;
    planCesspits(ctx, greenOf(w));
    expect(wanted(w)).toHaveLength(0);
    bout['line'] = allLines(w).at(-1)!.id;
    ctx.state['pitDay'] = 0;
    planCesspits(ctx, greenOf(w));
    const line = wanted(w).find((e) => e.data['strain'] === 'slops by the water')!;
    expect(line.causes).toContain(bout['line']);
    expect(line.data['why']).toContain('took the flux');
    const pit = furnitureOf(w).find((f) => f['kind'] === 'cesspit' && f['owner'] === home.id)!;
    expect(pit['line']).toBe(line.id);
    pit['state'] = 'built';
    expect(sloppedBy(w, sim.content, r.x + r.w + 1, r.y)?.id).not.toBe(home.id);
  });
});
