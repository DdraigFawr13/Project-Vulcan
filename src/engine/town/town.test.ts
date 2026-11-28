// 6D Slice 1 done-whens (V-244, V-245, V-246): a town reaches a stage by what stands and who lives
// there, with a line citing the last thing it waited on; at the street stage the Town ways law is
// set and answered as law lines; a home sited then has its door on a road or lane, and a household
// that refuses the law sites where the ground suits it, its line citing the refusal. No lever and
// no order to anyone is used.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { addEntity } from '../entity/index.ts';
import { allLines, createSim, createWorld, step, type EntityRow } from '../index.ts';
import { contextFor } from '../sim/system.ts';
import { buildSystem, greenOf, housesOf, roadsOf } from '../build/index.ts';
import { placeHouse } from '../build/houses.ts';
import { planHomes } from '../build/homes.ts';
import { chooseHouse, outsideOf } from '../build/site.ts';
import { lawSystem } from '../law/index.ts';
import { townSystem } from './index.ts';

type World = ReturnType<typeof createWorld>;
type Sim = ReturnType<typeof createSim>;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const living = (w: World) =>
  (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive').sort((a, b) => a.id - b.id);

/** A built home for `p`, sited as the colony would, moved into under line `moved`. */
function homeFor(w: World, sim: Sim, p: EntityRow | undefined, moved: number): EntityRow {
  const ctx = contextFor(w, sim, buildSystem);
  const pick = chooseHouse(w, sim.content, greenOf(w), 1)!;
  const id = placeHouse(ctx, pick.site, pick.size, pick.wall, 1, {
    why: 'test',
    owner: p?.id ?? 0,
  });
  const h = housesOf(w).find((r) => r.id === id)!;
  Object.assign(h, { state: 'built', built: moved, moved, tried: -1e9 });
  return h;
}

/** The smoke valley an hour in, the band's first house built, and a world line id per name. */
function start(sim: Sim) {
  const w = createWorld(sim, 'smoke');
  step(w, sim, 60);
  const ids = allLines(w).map((e) => e.id);
  homeFor(w, sim, undefined, ids[0]!);
  return { w, ids };
}

describe('the town grows by stages', () => {
  it('a hamlet once every household has a home, citing the last; Town ways is set and answered', () => {
    const sim = createSim(game);
    const { w, ids } = start(sim);
    const people = living(w);
    people.forEach((p, k) => homeFor(w, sim, p, ids[k + 1]!));
    townSystem.run!(contextFor(w, sim, townSystem));
    const stage = lines(w, 'town.stage').at(-1)!;
    expect(stage.data['stage']).toBe('hamlet');
    expect(stage.causes[0]).toBe(ids[people.length]);
    const set = lines(w, 'law.set').at(-1)!;
    expect(set.causes).toContain(stage.id);
    expect(set.data['law']).toBe('Town ways law');
    const answers = lines(w, 'law.answered').filter((a) => a.causes.includes(set.id));
    expect(answers).toHaveLength(people.length);
  });

  it('a village once enough live there with a well, a shrine and a road, citing the last of them', () => {
    const sim = createSim(game);
    const { w, ids } = start(sim);
    const n = living(w).length;
    const stages = game.town.stages.map((s) =>
      s.id === 'village'
        ? { ...s, needs: s.needs.map((x) => (x.kind === 'living' ? { ...x, n } : x)) }
        : s,
    );
    const local = createSim({ ...game, town: { ...game.town, stages } });
    w.systems['town'] = { stage: 1, line: ids[0]! };
    const g = greenOf(w);
    const [a, b, c] = ids.slice(-3) as [number, number, number];
    const well = { kind: 'well', x: g.x + 2, y: g.y, z: 0, state: 'built', made: a };
    addEntity(w, 'furniture', { ...well, line: a });
    const shrine = addEntity(w, 'furniture', {
      ...{ kind: game.worship.shrine.kind, x: g.x - 2, y: g.y, z: 0, state: 'built' },
      ...{ made: b, line: b },
    });
    addEntity(w, 'creed', { faith: 'x', name: 'x', title: '', kind: '', shrine, line: b });
    const road = [g.y + 1, g.y + 2].map((y) => y * w.map.width + g.x + 3);
    addEntity(w, 'road', {
      ...{ from: 'the green', to: 'the field', tiles: road, walks: 9, state: 'built' },
      ...{ line: c, laid: c, kind: '' },
    });
    townSystem.run!(contextFor(w, local, townSystem));
    const stage = lines(w, 'town.stage').at(-1)!;
    expect(stage.data['stage']).toBe('village');
    expect(stage.data['met']).toMatch(/^A laid road/);
    expect(stage.causes[0]).toBe(c);
  });
});

describe('homes along the lanes', () => {
  /** At the street stage under Along the lanes, everyone housed but the last, who wants one. */
  function street() {
    const sim = createSim(game);
    const { w, ids } = start(sim);
    const people = living(w);
    const last = people.at(-1)!;
    people.slice(0, -1).forEach((p, k) => homeFor(w, sim, p, ids[k + 1]!));
    last['partner'] = 0;
    w.systems['town'] = { stage: 1, line: ids[0]! };
    lawSystem.commands!['setLaw']!(
      contextFor(w, sim, lawSystem),
      { type: 'setLaw', data: { law: 'town-ways', setting: 'lanes' } } as never,
      ids[0]!,
    );
    Object.assign(last, { wants: ids[1]!, wantsFrom: 1 });
    return { w, sim, last };
  }

  const answerOf = (w: World, p: EntityRow) =>
    (w.entities['answer'] ?? []).find((a) => a['law'] === 'town-ways' && a['person'] === p.id)!;

  it('a home keeping the law has its door on a road or lane, its line citing the answer', () => {
    const { w, sim, last } = street();
    Object.assign(answerOf(w, last), { answer: 'obeys' });
    planHomes(contextFor(w, sim, buildSystem), greenOf(w));
    const sited = lines(w, 'build.homeSited').at(-1)!;
    expect(sited.causes).toContain(answerOf(w, last)['line']);
    expect(sited.data['why']).toContain('as the Town ways law asks');
    const home = housesOf(w).find((h) => h['owner'] === last.id && h['state'] === 'plan')!;
    const width = w.map.width;
    const door = {
      x: (home['door'] as number) % width,
      y: Math.floor((home['door'] as number) / width),
      z: 0,
    };
    const out = outsideOf(
      { x: home['x'], y: home['y'], w: home['w'], h: home['h'] } as never,
      door,
    );
    const roads = roadsOf(w).flatMap((r) => r['tiles'] as number[]);
    const by = (i: number) =>
      Math.max(Math.abs((i % width) - out.x), Math.abs(Math.floor(i / width) - out.y));
    expect(Math.min(...roads.map(by))).toBeLessThanOrEqual(1);
  });

  it('a household that refuses it sites where the ground suits, its line naming why', () => {
    const { w, sim, last } = street();
    const no = answerOf(w, last);
    Object.assign(no, { answer: 'refuses', con: 'restless' });
    planHomes(contextFor(w, sim, buildSystem), greenOf(w));
    const sited = lines(w, 'build.homeSited').at(-1)!;
    expect(sited.causes).toContain(no['line']);
    expect(sited.data['why']).toContain('will not build along the lanes (restless)');
    expect(lines(w, 'town.lanePlanned')).toHaveLength(0);
  });
});
