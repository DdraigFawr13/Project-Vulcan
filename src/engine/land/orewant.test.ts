// 6W review fixes (V-227): a walked rock face is fresh again a year on, or at once for a better
// miner; an ore wanted and not found is told of once a season; a shaft far out is gone to with a
// pack and sunk; a plan held two days with nothing sunk goes to the next free miner; a plan not
// begun in a season says why. Nobody is sent (V-041): every check here only reads lines.
import { describe, expect, it } from 'vitest';
import { content as game, type Content } from '../../content/index.ts';
import { withoutAccidents } from '../health/index.ts';
import { allLines, createSim, createWorld, step, submitCommand, whyOf } from '../index.ts';
import { plantSeam, shaftsOf } from '../mine/index.ts';
import { able, people } from '../band/index.ts';

const DAY = 1440;
type World = ReturnType<typeof createWorld>;
const base = withoutAccidents(game);
const YEAR = game.calendar.daysPerMonth * game.calendar.monthsPerYear * DAY;
const SEASON = YEAR / game.calendar.seasons.length;

const lines = (w: World, type: string) => allLines(w).filter((l) => l.type === type);
const withMine = (mine: Partial<Content['work']['mine']>): Content => ({
  ...base,
  work: { ...base.work, mine: { ...base.work.mine, ...mine } },
});

/** A colony that wants iron, the whole valley known. */
function wantsIron(content: Content, seed: string): World {
  const w = createWorld(createSim(content), seed);
  w.map.known.fill(1);
  submitCommand(w, {
    tick: w.tick + 1,
    kind: 'setStock',
    data: { good: 'iron-ingot', level: 'some' },
  });
  return w;
}

/** Every face walked at `at` by a miner of level `skill`. */
function walkAll(w: World, at: number, skill: number): void {
  const walks = (w.systems['faces'] ??= {});
  w.map.faces.forEach((v, i) => {
    if (!v) return;
    w.map.faces[i] = v | 128;
    walks[i] = at * 16 + skill;
  });
}

const MINING = game.jobs.find((j) => j.id === game.work.mine.job)!.skill!;
const bestMining = (w: World): number =>
  Math.max(
    0,
    ...(w.entities['skill'] ?? [])
      .filter((s) => s['skill'] === MINING)
      .map((s) => s['level'] as number),
  );

describe('ore wanted and not found', () => {
  it('walks the faces again a year on, or at once for a miner `better` levels above the walker', () => {
    const sim = createSim(base);
    const fresh = wantsIron(base, 'smoke');
    walkAll(fresh, fresh.tick, 15);
    step(fresh, sim, 3 * DAY);
    expect(lines(fresh, 'work.tookUpProspecting')).toHaveLength(0);
    const aged = wantsIron(base, 'smoke');
    walkAll(aged, aged.tick - YEAR, 15);
    step(aged, sim, 3 * DAY);
    expect(lines(aged, 'work.tookUpProspecting').length).toBeGreaterThan(0);
    // With `better` at 1, faces walked by someone a level below the best miner are fresh to them;
    // walked at the best miner's own level, they are not.
    const prospect = { ...base.work.scout.prospect, better: 1 };
    const one: Content = {
      ...base,
      work: { ...base.work, scout: { ...base.work.scout, prospect } },
    };
    const best = bestMining(createWorld(createSim(one), 'smoke'));
    expect(best).toBeGreaterThan(0);
    for (const [walker, goes] of [
      [best - 1, true],
      [best, false],
    ] as const) {
      const w = wantsIron(one, 'smoke');
      walkAll(w, w.tick, walker);
      step(w, createSim(one), 3 * DAY);
      expect(lines(w, 'work.tookUpProspecting').length > 0).toBe(goes);
    }
  });

  it('says once a season that the ore is still wanted, citing the want', () => {
    const sim = createSim(base);
    const w = wantsIron(base, 'smoke');
    walkAll(w, w.tick, 15);
    step(w, sim, DAY);
    expect(w.systems['orewant']?.['iron']).toBeDefined();
    // The want began a season ago: the next day's start says so, once.
    const since = w.systems['orewant']!;
    since['iron'] = since['iron']! - SEASON;
    step(w, sim, 2 * DAY);
    const said = lines(w, 'land.stillNoOre').filter((l) => l.data['metal'] === 'iron');
    expect(said).toHaveLength(1);
    expect(said[0]!.data['why']).toMatch(/^the tools are |^nobody has a tool$/);
    expect(whyOf(w, said[0]!.id).map((c) => c.event.type)).toContain('goods.stockSet');
  });
});

describe('a far shaft (V-227)', () => {
  /** `seed` with two iron seams planted, run until someone takes up sinking. */
  function untilSinking(content: Content, seed = 'smoke') {
    const sim = createSim(content);
    const w = wantsIron(content, seed);
    plantSeam(w, content, 'iron');
    plantSeam(w, content, 'iron');
    const sinker = () =>
      (w.entities['person'] ?? []).find((q) => q['job'] === 'mine' && q['task'] === 'sink');
    for (let m = 0; m < 8 * DAY && !sinker(); m += 10) step(w, sim, 10);
    return { sim, w, sinker: sinker()! };
  }

  it('is gone to with a pack and sunk', () => {
    // Ledger-1's miner goes out on day 2 (smoke's on day 9 once the band packs lunches at the
    // day's start, V-270, against day 5 before; searched 7 seeds 2026-11-30: gwerin, anvil, ledger
    // and tallow go out within 8 days too).
    const { sim, w, sinker } = untilSinking(withMine({ pack: 0 }), 'ledger-1');
    expect(sinker['packed']).toBe(1);
    for (let m = 0; m < 8 * DAY && !lines(w, 'mine.sank').length; m += 10) step(w, sim, 10);
    expect(lines(w, 'mine.sank')[0]?.actors).toEqual([sinker.id]);
  });

  it('goes to the next free miner when held two days with nothing sunk', () => {
    // A valley where more than one is able to mine (smoke has one) and someone takes up sinking
    // within 8 days: tallow on 2026-12-14 (day 5; anvil sank none once the idle looked again
    // hourly, V-323), then gwerin and glen/1 (days 4 and 3).
    let run: ReturnType<typeof untilSinking> | undefined;
    for (const k of ['tallow', 'anvil', 'gwerin', 'glen/1']) {
      const w0 = createWorld(createSim(base), k);
      if (people(w0).filter((q) => able(base, q, 'mine')).length < 2) continue;
      run = untilSinking(base, k);
      if (run.sinker) break;
    }
    expect(run?.sinker).toBeDefined();
    const { sim, w, sinker } = run!;
    const shaft = shaftsOf(w)[0]!;
    const holds = w.systems['minefar']!;
    holds[`t${shaft.id}`] = w.tick - 3 * DAY;
    holds[`f${shaft.id}`] = w.tick - 3 * DAY;
    for (let m = 0; m < DAY && sinker['task'] === 'sink'; m += 1) step(w, sim, 1);
    expect(sinker['task']).not.toBe('sink');
    // The player raises Mining for the rest of the band (a lever on the Work sheet, V-041).
    for (const q of w.entities['person'] ?? [])
      if (q.id !== sinker.id)
        submitCommand(w, {
          tick: w.tick + 1,
          kind: 'setPriority',
          data: { person: q.id, job: base.work.mine.job, level: 1 },
        });
    const before = lines(w, 'work.tookUp').length;
    for (let m = 0; m < 2 * DAY; m += 10) step(w, sim, 10);
    const next = lines(w, 'work.tookUp')
      .slice(before)
      .filter((l) => l.data['work'] === base.work.mine.words.sink);
    expect(next.length).toBeGreaterThan(0);
    expect(next.every((l) => !l.actors.includes(sinker.id))).toBe(true);
  });

  it('says once a season why a plan is not begun', () => {
    const content = withMine({ ladder: { logs: 100000 } });
    const sim = createSim(content);
    const w = wantsIron(content, 'tallow');
    plantSeam(w, content, 'iron');
    step(w, sim, 2 * DAY);
    const shaft = shaftsOf(w)[0]!;
    w.systems['minefar']![`f${shaft.id}`] = w.tick - SEASON;
    step(w, sim, 2 * DAY);
    const said = lines(w, 'mine.shaftWaits');
    expect(said).toHaveLength(1);
    expect(said[0]!.data['why']).toBe('fewer than 100000 logs can be reached for its ladder');
    expect(said[0]!.causes).toContain(shaft['line']);
  });
});
