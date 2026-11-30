// 6D Slice 7 part A (V-259): the first moot held once the town is a village names it from its own
// story, most voices winning, the line citing the moot and what each name is after; a charter
// granted later confirms the name; a valley chartered first keeps the charter's. A road with a home
// on it is named after what stands on it, else after the first household on it.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { addEntity } from '../entity/index.ts';
import { allLines, createSim, createWorld, step, type EntityRow } from '../index.ts';
import { contextFor } from '../sim/system.ts';
import { buildSystem, greenOf, housesOf } from '../build/index.ts';
import { placeHouse } from '../build/houses.ts';
import { chooseHouse } from '../build/site.ts';
import { grantCharter } from '../lord/charter.ts';
import { lordSystem } from '../lord/index.ts';
import { townNameSystem, townSystem } from './index.ts';
import { offersOf, ownNameOf } from './name.ts';

type World = ReturnType<typeof createWorld>;
const sim = createSim(game);
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const living = (w: World) =>
  (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive').sort((a, b) => a.id - b.id);
const run = (w: World) => townNameSystem.run!(contextFor(w, sim, townNameSystem));
const daily = (w: World) => townSystem.run!(contextFor(w, sim, townSystem));

/** The smoke valley an hour in, a village since tick 0, with an old wood found by the first of
 * the band and its tale held by `holders`, and a held moot everyone living came to. */
function village(
  holders: (people: EntityRow[]) => EntityRow[],
  came?: (ps: EntityRow[]) => EntityRow[],
) {
  const w = createWorld(sim, 'smoke');
  step(w, sim, 60);
  // Two lines of their own (the last two), cited by nothing else here.
  const [found, moot] = allLines(w)
    .map((e) => e.id)
    .slice(-2) as [number, number];
  w.systems['town'] = { ...w.systems['town'], stage: 2, since: 0 };
  const people = living(w);
  const words = { name: people[0]!['name'], what: 'an old wood', dir: 'north' };
  const story = addEntity(w, 'story', {
    ...{ tale: 'found-place', event: found, words: JSON.stringify(words) },
    ...{ about: people[0]!.id, told: 0 },
  });
  for (const p of holders(people))
    addEntity(w, 'tale', {
      person: p.id,
      story,
      level: 0,
      teller: 0,
      line: found,
      heard: 0,
      day: 0,
    });
  addEntity(w, 'moot', {
    ...{ kind: 'moot', day: 0, state: 'held', called: people.map((p) => p.id) },
    ...{ there: (came ?? ((ps) => ps))(people).map((p) => p.id), outside: [], grudged: [] },
    ...{ protest: '', room: 0 },
    ...{ line: moot, law: '', talk: 0, lean: 0, heard: [], said: [], at: w.tick },
  });
  return { w, people, found, moot };
}

describe('the town names itself', () => {
  it('at the first moot after it is a village, from the tale most hold, citing the moot', () => {
    const { w, people, found, moot } = village((ps) => ps);
    run(w);
    const named = lines(w, 'town.named').at(-1)!;
    expect(named.data['name']).toBe('Oldwood');
    expect(named.data['why']).toBe(`after the old wood ${people[0]!['name'] as string} found`);
    expect(named.causes.slice(0, 2)).toEqual([moot, found]);
    expect(named.data['words']).toMatch(/spoke for it/);
    expect(ownNameOf(w)?.name).toBe('Oldwood');
    // Kept for good: another moot names nothing more.
    run(w);
    expect(lines(w, 'town.named')).toHaveLength(1);
  });

  it('with nobody holding a tale and nobody wed, the founder with most kin carries it', () => {
    const { w } = village(() => []);
    const founder = offersOf(w, game).find((o) => o.from === 'founder')!;
    run(w);
    const named = lines(w, 'town.named').at(-1)!;
    expect(named.data['name']).toBe(founder.name);
    expect(named.data['why']).toMatch(/, there from the first day$/);
  });

  it('not at a moot held before it became a village', () => {
    const { w } = village((ps) => ps);
    w.systems['town']!['since'] = w.tick + 1;
    run(w);
    expect(lines(w, 'town.named')).toHaveLength(0);
  });

  it('a level vote goes to the name the elder spoke for', () => {
    const probe = village(() => []);
    const f = probe.people.find((p) =>
      offersOf(probe.w, game)[0]!.name.startsWith(p['name'] as string),
    )!;
    const other = probe.people.find((p) => p.id !== f.id && p['partner'] !== f.id && !p['mother'])!;
    for (const elder of [f, other]) {
      const { w } = village(
        (ps) => ps.filter((p) => p.id === other.id),
        (ps) => ps.filter((p) => p.id === f.id || p.id === other.id),
      );
      w.entities['standing']![0]!['elder'] = elder.id;
      run(w);
      const named = lines(w, 'town.named').at(-1)!;
      expect(named.data['name']).toBe(elder === f ? offersOf(w, game)[1]!.name : 'Oldwood');
      expect(named.data['words']).toMatch(/level, and the elder spoke for it/);
    }
  });

  it('a charter granted later confirms the name; a valley chartered first keeps its own', () => {
    const { w } = village((ps) => ps);
    run(w);
    const lord = (w.entities['lord'] ??= []);
    if (!lord.length)
      addEntity(w, 'lord', {
        title: 'Earl',
        name: 'Hrafn',
        home: 'Kararby',
        reeve: 'Ulf',
        sex: 'm',
      });
    const line = grantCharter(contextFor(w, sim, lordSystem), lines(w, 'town.named')[0]!.id, 85);
    const charter = allLines(w).find((e) => e.id === line)!;
    expect(charter.data['name']).toBe('Oldwood');
    expect(charter.data['own']).toBe(game.lord.charter.own);

    const first = village((ps) => ps).w;
    Object.assign(first, { entities: { ...first.entities } });
    first.entities['lord'] = [{ id: 1, charter: 'Kararby', chartered: 1, charterAt: 0 }];
    run(first);
    expect(lines(first, 'town.named')).toHaveLength(0);
  });
});

describe('street names', () => {
  /** A built home beside a straight road of `n` tiles east of the green, and a road row on it. */
  function road(w: World, owner: EntityRow, dy: number, n: number): void {
    const ctx = contextFor(w, sim, buildSystem);
    const g = greenOf(w);
    const tiles = Array.from({ length: n }, (_, k) => (g.y + dy) * w.map.width + g.x + 2 + k);
    const pick = chooseHouse(w, sim.content, g, 1)!;
    const id = placeHouse(ctx, pick.site, pick.size, pick.wall, 1, { why: 't', owner: owner.id });
    const h = housesOf(w).find((r) => r.id === id)!;
    // Moved beside the road: its top wall one tile below it.
    Object.assign(h, { x: g.x + 2, y: g.y + dy + 1, state: 'built', built: 1, moved: 1 });
    addEntity(w, 'road', {
      ...{ from: 'the green', to: 'the field', tiles, walks: 9, state: 'built' },
      ...{ line: 1, laid: 1, kind: '' },
    });
  }

  it('after the well on it, a second such way Back, else after the first household; short ways stay unnamed', () => {
    const w = createWorld(sim, 'smoke');
    step(w, sim, 60);
    const [a, b] = living(w);
    road(w, a!, -12, 6);
    const g = greenOf(w);
    addEntity(w, 'furniture', {
      ...{ kind: 'well', x: g.x + 4, y: g.y - 13, z: 0, state: 'built', made: 1, line: 1 },
    });
    road(w, b!, 12, 6);
    road(w, b!, 20, 3);
    // A second way by a second well (Slice 8, mock-up q5).
    road(w, a!, -24, 6);
    addEntity(w, 'furniture', {
      ...{ kind: 'well', x: g.x + 4, y: g.y - 25, z: 0, state: 'built', made: 1, line: 1 },
    });
    daily(w);
    const named = lines(w, 'town.streetNamed').map((e) => e.data['name']);
    expect(named).toContain('Well Street');
    expect(named).toContain('Back Well Street');
    expect(named).toContain(`${b!['name'] as string}'s Lane`);
    expect(named).toHaveLength(3);
  });
});

describe('names from the land (V-268)', () => {
  it("offers the range above the valley and never a neighbour's name", () => {
    // Every trade's name is a neighbour's here, so the trade's offer must be dropped.
    const trade = game.town.names.land.trade;
    const all = Object.fromEntries(Object.keys(trade.names).map((k) => [k, ['Azgahold']]));
    const land = { ...game.town.names.land, trade: { ...trade, least: 1, names: all } };
    const names = { ...game.town.names, land };
    const own = { ...game, town: { ...game.town, names } } as typeof game;
    const s = createSim(own);
    const w = createWorld(s, 'smoke/2');
    step(w, s, 60);
    const offers = offersOf(w, own);
    const range = offers.find((o) => o.from === 'land')!;
    expect(range.name).toMatch(/^Blackspine/);
    expect(range.why).toBe('after the Blackspine above the valley');
    expect(offers.map((o) => o.name)).not.toContain('Azgahold');
  });
});
