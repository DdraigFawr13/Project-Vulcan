// 6D Slice 7 part B done-whens (V-258): a stage falls back only after a season with a need
// unmet, its line citing the deaths behind it, and everyone feels it once; a home nobody lives
// in stands cold, then its roof falls in and it is a ruin with a line and a tale held by those who
// knew the household; a household needing a home takes a free one, a ruin mended, before a new
// one is planned. Nobody is told to do anything.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { addEntity } from '../entity/index.ts';
import { allLines, createSim, createWorld, step, TICKS_PER_DAY, type EntityRow } from '../index.ts';
import { contextFor } from '../sim/system.ts';
import { buildSystem, greenOf, housesOf } from '../build/index.ts';
import { placeHouse } from '../build/houses.ts';
import { planHomes } from '../build/homes.ts';
import { chooseHouse } from '../build/site.ts';
import { isRuin, tendHomes } from '../build/ruins.ts';
import { roofsWanted } from '../build/roofs.ts';
import { talesSystem } from '../tales/index.ts';
import { townSystem } from './index.ts';

type World = ReturnType<typeof createWorld>;
type Sim = ReturnType<typeof createSim>;
const sim = createSim(game);
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const living = (w: World) =>
  (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive').sort((a, b) => a.id - b.id);
const SEASON = game.town.ruin.fall * TICKS_PER_DAY;

/** A line of its own to cite, emitted now. */
const mark = (w: World): number =>
  contextFor(w, sim, buildSystem).emit('build.nobody', { data: { part: 'wall', x: 1, y: 1 } });

/** Kills `p` as the game would leave them: dead, with a body row citing `line`. */
function kill(w: World, p: EntityRow, line: number): void {
  p['status'] = 'dead';
  addEntity(w, 'body', { person: p.id, died: line, diedAt: w.tick });
}

describe('the town falls back', () => {
  /** The smoke valley as a village needing all its living, so one death leaves it short. */
  function village() {
    const w = createWorld(sim, 'smoke');
    step(w, sim, 60);
    const n = living(w).length;
    const stages = game.town.stages.map((s) =>
      s.id === 'village'
        ? { ...s, needs: s.needs.filter((x) => x.kind === 'living').map((x) => ({ ...x, n })) }
        : s,
    );
    const local = createSim({ ...game, town: { ...game.town, stages } });
    const reached = mark(w);
    w.systems['town'] = { stage: 2, line: reached };
    const run = () => townSystem.run!(contextFor(w, local, townSystem));
    return { w, run, reached };
  }

  it('only after a season short, citing the death, felt by everyone once', () => {
    const { w, run, reached } = village();
    run();
    const [dead, ...rest] = living(w);
    const died = mark(w);
    kill(w, dead!, died);
    run();
    expect(lines(w, 'town.fell')).toHaveLength(0);
    w.tick += SEASON - TICKS_PER_DAY;
    run();
    expect(lines(w, 'town.fell')).toHaveLength(0);
    w.tick += TICKS_PER_DAY;
    run();
    const fell = lines(w, 'town.fell').at(-1)!;
    expect(fell.causes).toEqual([died, reached]);
    expect(fell.data['stage']).toBe('hamlet');
    expect(fell.data['who']).toBe(` ${dead!['name'] as string} died.`);
    expect(fell.data['lost']).toBe(`Only ${rest.length} live here now`);
    expect(w.systems['town']!['stage']).toBe(1);
    const felt = (w.entities['memory'] ?? []).filter((m) => m['memory'] === game.town.ruin.fell);
    expect(felt.map((m) => m['person']).sort()).toEqual(rest.map((p) => p.id).sort());
  });

  it('never from a hamlet, whose homes need counts only on the way up', () => {
    const { w, run } = village();
    w.systems['town']!['stage'] = 1;
    for (const h of housesOf(w)) h['owner'] = 0;
    w.tick += SEASON;
    run();
    w.tick += SEASON;
    run();
    expect(lines(w, 'town.fell')).toHaveLength(0);
  });

  it('a hall with no full moot for four weeks goes quiet, and the next moot wakes it', () => {
    const { w, run } = village();
    addEntity(w, 'house', { of: 0, state: 'built', owner: 0, hall: mark(w) });
    run();
    w.tick += (game.town.ruin.quiet - 1) * TICKS_PER_DAY;
    run();
    expect(lines(w, 'town.hallQuiet')).toHaveLength(0);
    w.tick += TICKS_PER_DAY;
    run();
    expect(lines(w, 'town.hallQuiet')).toHaveLength(1);
    w.tick += 60;
    const there = living(w)
      .slice(0, game.town.ruin.least)
      .map((p) => p.id);
    const held = mark(w);
    addEntity(w, 'moot', {
      ...{ kind: 'moot', day: 0, state: 'held', called: there, there, outside: [] },
      ...{ grudged: [], protest: '', room: 0, line: held, law: '', talk: 0, lean: 0 },
      ...{ heard: [], said: [], at: w.tick },
    });
    w.tick += TICKS_PER_DAY;
    run();
    const woke = lines(w, 'town.hallWoke').at(-1)!;
    expect(woke.causes).toEqual([held]);
  });

  it('not when the need is met again within the season', () => {
    const { w, run } = village();
    run();
    const [dead] = living(w);
    kill(w, dead!, mark(w));
    run();
    dead!['status'] = 'alive';
    w.tick += SEASON;
    run();
    expect(lines(w, 'town.fell')).toHaveLength(0);
  });
});

describe('empty homes and ruins', () => {
  /** A built home for `p`, sited as the colony would. */
  function homeOf(w: World, local: Sim, p: EntityRow): EntityRow {
    const ctx = contextFor(w, local, buildSystem);
    const pick = chooseHouse(w, local.content, greenOf(w), 1)!;
    const id = placeHouse(ctx, pick.site, pick.size, pick.wall, 1, { why: 't', owner: p.id });
    const h = housesOf(w).find((r) => r.id === id)!;
    Object.assign(h, { state: 'built', built: 1, moved: 1, roof: 'thatch', tried: -1e9 });
    return h;
  }

  it('stands cold, then falls to ruin with a tale; a newcomer takes it and its roof is mended', () => {
    const w = createWorld(sim, 'smoke');
    step(w, sim, 60);
    const [owner, friend, newcomer] = living(w);
    for (const p of [owner, friend, newcomer]) p!['partner'] = 0;
    const home = homeOf(w, sim, owner!);
    addEntity(w, 'bond', {
      ...{ a: Math.min(owner!.id, friend!.id), b: Math.max(owner!.id, friend!.id), close: 20 },
      ...{ state: '', since: 0, line: 0, due: 0, expect: 0, last: 0 },
    });
    const ctx = contextFor(w, sim, buildSystem);
    tendHomes(ctx);
    const died = mark(w);
    kill(w, owner!, died);
    for (const p of living(w)) Object.assign(p, { wants: 0, wantsFrom: 0 });
    tendHomes(ctx);
    const cold = lines(w, 'build.homeCold').at(-1)!;
    expect(cold.causes).toEqual([died]);
    expect(cold.data['whose']).toBe(`${owner!['name'] as string}'s`);
    // A newcomer's bedroll laid there keeps it from the ruin's clock until they go.
    const roll = (w.entities['item'] ?? []).find(
      (i) => i['owner'] === newcomer!.id && i['kind'] === game.life.cart.bedroll,
    )!;
    const was = { x: roll['x'], y: roll['y'], z: roll['z'], state: roll['state'] };
    Object.assign(roll, {
      ...{ x: (home['x'] as number) + 1, y: (home['y'] as number) + 1 },
      ...{ z: 0, state: 'laid', holder: 0 },
    });
    tendHomes(ctx);
    expect((w.entities['home'] ?? []).find((r) => r['house'] === home.id)!['empty']).toBe(0);
    Object.assign(roll, was);
    tendHomes(ctx);
    const coldAgain = lines(w, 'build.homeCold').at(-1)!;
    expect(coldAgain.id).toBeGreaterThan(cold.id);
    w.tick += game.town.ruin.days * TICKS_PER_DAY;
    tendHomes(ctx);
    const ruin = lines(w, 'build.ruin').at(-1)!;
    expect(ruin.causes).toEqual([coldAgain.id]);
    expect(ruin.actors).toContain(friend!.id);
    expect(isRuin(w, home)).toBe(true);
    expect(roofsWanted(w, game).some((h) => h.id === home.id)).toBe(false);
    talesSystem.run!(contextFor(w, sim, talesSystem));
    const story = (w.entities['story'] ?? []).find((s) => s['event'] === ruin.id)!;
    expect(story['tale']).toBe('ruin');
    const held = (w.entities['tale'] ?? []).filter((t) => t['story'] === story.id);
    expect(held.map((t) => t['person'])).toContain(friend!.id);

    // A newcomer who wants a home takes the ruin rather than build.
    Object.assign(newcomer!, { wants: ruin.id, wantsFrom: 1 });
    for (const h of housesOf(w)) if (h['owner'] === newcomer!.id) h['owner'] = 0;
    planHomes(ctx, greenOf(w));
    const taken = lines(w, 'build.homeTaken').at(-1)!;
    expect(taken.causes).toEqual([ruin.id]);
    expect(taken.data['mend']).toBe(game.town.ruin.mend);
    expect(home['owner']).toBe(newcomer!.id);
    expect(isRuin(w, home)).toBe(false);
    expect(roofsWanted(w, game).some((h) => h.id === home.id)).toBe(true);
    expect(lines(w, 'build.homeSited')).toHaveLength(0);
  });
});
