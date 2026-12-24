// Who hears of the valley (Phase 8P Slice 4, V-399): the same dice fall whatever the laws, which
// only move each pair's chance; a law is heard once it has stood its days; whoever comes says
// what drew them, citing the law; and at most one line a season tells who a law kept away.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import {
  addEntity,
  allLines,
  createSim,
  createWorld,
  emit,
  step,
  submitCommand,
  tablesProblem,
  TICKS_PER_DAY,
  withoutAccidents,
} from '../index.ts';
import { decree } from '../law/system.ts';
import { neighboursOf } from '../region/index.ts';
import { contextFor } from '../sim/system.ts';
import { heardLaws, hearLaws } from './abroad.ts';
import { chancesOf, kindsThrown, noticeDay, pairsOf } from './notice.ts';
import { heardOf } from './odds.ts';
import { strangersSystem } from './strangers.ts';

const calm = withoutAccidents(game);
const n = calm.strangers.notice;
/** The day's dice certain and nobody waiting for a hall. */
const tuned = {
  ...calm,
  strangers: {
    ...calm.strangers,
    draw: { ...calm.strangers.draw, base: 100_000, first: { hall: false } },
  },
};
const SEED = 'tallow/1';
type World = ReturnType<typeof createWorld>;
type Content = typeof calm;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);

function start(content: Content = calm) {
  const sim = createSim(content);
  const w = createWorld(sim, SEED);
  return { sim, w, ctx: contextFor(w, sim, strangersSystem) };
}

/** `law` set to `setting` on a line of its own, as long ago as word takes to spread. */
function stood({ sim, w, ctx }: ReturnType<typeof start>, law: string, setting: string): number {
  const cause = emit(w, sim.templates, 'region.record', {
    causes: [w.begunEvent],
    data: { text: 'test' },
  });
  decree(ctx, law, setting, cause);
  const row = w.entities['law']!.find((r) => r['law'] === law)!;
  row['changed'] = w.tick - n.word * TICKS_PER_DAY;
  hearLaws(w, ctx.content);
  return row['line'] as number;
}

/** The world's clock at the strangers' hour of day `day`. */
const atHour = (w: World, day: number): void => {
  w.tick = day * TICKS_PER_DAY + calm.strangers.draw.hour * 60;
};

const chances = (run: ReturnType<typeof start>) => {
  const { w, ctx } = run;
  const pairs = pairsOf(w, ctx.content);
  const laws = heardLaws(w, ctx.content);
  const all = chancesOf(pairs, laws, ctx.content.strangers.law, 1, () => false);
  return (kind: string) =>
    pairs.reduce((sum, p, k) => sum + (p.kind === kind ? all[k]!.now : 0), 0);
};

describe('the daily dice', () => {
  it('throw as often whatever the laws, even with the pass shut', () => {
    // Nobody ever comes, but anyone could: no hall to wait for.
    const still = {
      ...tuned,
      strangers: { ...tuned.strangers, draw: { ...tuned.strangers.draw, base: 0 } },
    };
    const plain = start(still);
    const harsh = start(still);
    stood(harsh, 'strangers', 'closed');
    stood(harsh, 'punishment', 'stocks');
    for (let day = 40; day < 60; day += 1) {
      for (const { w } of [plain, harsh]) atHour(w, day);
      noticeDay(plain.ctx, false);
      noticeDay(harsh.ctx, day % 2 === 0);
    }
    expect(plain.w.rng['notice']).toBeDefined();
    expect(harsh.w.rng['notice']).toEqual(plain.w.rng['notice']);
  });

  it('move with the laws: Strangers sets how many, the others who, and some open a reason', () => {
    const base = chances(start());
    const total = (of: (kind: string) => number) =>
      kindsThrown(calm).reduce((sum, k) => sum + of(k.kind), 0);
    // A month's one percent is a million over a hundred.
    expect(total(base)).toBeCloseTo(10_000, 5);
    expect(base('wrongs')).toBe(0);
    const stocks = start();
    stood(stocks, 'punishment', 'stocks');
    const hard = chances(stocks);
    expect(hard('wrongs')).toBeGreaterThan(0);
    expect(total(hard)).toBeCloseTo(10_000, 5);
    expect(hard('wander')).toBeLessThan(base('wander'));
    const shut = start();
    stood(shut, 'strangers', 'closed');
    const closed = chances(shut);
    expect(closed('wander')).toBeCloseTo(base('wander') / 2, 5);
    for (const need of ['hunger', 'sickness']) expect(closed(need)).toBeCloseTo(base(need) / 4, 5);
  });

  it('fall more for a village that thinks well of the colony, less for one turned cold', () => {
    const { w } = start();
    const [a, b] = neighboursOf(SEED, calm);
    const weigh = (name: string) =>
      pairsOf(w, calm)
        .filter((p) => p.n.name === name)
        .reduce((sum, p) => sum + p.w, 0);
    const before = [weigh(a!.name), weigh(b!.name)];
    const row = { line: 0, owes: 0, how: '', what: '', why: '', comes: 0, refused: 0, refusal: 0 };
    addEntity(w, 'regard', { place: a!.name, regard: 100, cold: 0, ...row });
    addEntity(w, 'regard', { place: b!.name, regard: 50, cold: w.tick + 1, ...row });
    expect(weigh(a!.name)).toBeCloseTo(before[0]! * 2, 5);
    expect(weigh(b!.name)).toBeCloseTo((before[1]! * n.cold) / 100, 5);
  });
});

describe('a law abroad', () => {
  it('is heard once it has stood its days, and the old one until then', () => {
    const { sim, w, ctx } = start();
    const set = (setting: string) => decree(ctx, 'punishment', setting, w.begunEvent);
    const heard = () => heardLaws(w, calm).find((h) => h.def.law === 'punishment');
    set('stocks');
    hearLaws(w, calm);
    expect(heard()).toBeUndefined();
    w.tick += n.word * TICKS_PER_DAY;
    hearLaws(w, calm);
    const line = w.entities['law']!.find((r) => r['law'] === 'punishment')!['line'];
    expect(heard()?.line).toBe(line);
    // Repealed: the stocks are what people have heard until that has stood too.
    set('none');
    hearLaws(w, calm);
    expect(heard()?.line).toBe(line);
    w.tick += n.word * TICKS_PER_DAY;
    hearLaws(w, calm);
    expect(heard()).toBeUndefined();
    expect(tablesProblem(w, sim.tables)).toBeUndefined();
  });

  it('is named first by whoever it drew, with one thing more', () => {
    const run = start();
    const line = stood(run, 'punishment', 'stocks');
    const wrongs = heardOf(run.ctx, 'wrongs');
    expect(wrongs.line).toBe(line);
    expect(wrongs.words).toMatch(
      /^, and word reached it that wrongs are answered here(, and of |$)/,
    );
    // It puts wanderers off, so they do not name it.
    expect(heardOf(run.ctx, 'wander').line).toBe(0);
    expect(heardOf(run.ctx, 'wander').words).toMatch(/^, and word reached it of .+ here$/);
  });

  it('that draws one kind is named before the open door, which draws everyone (V-426)', () => {
    const run = start();
    const open = stood(run, 'strangers', 'open');
    const spears = stood(run, 'militia', 'willing');
    expect(heardOf(run.ctx, 'feud').line).toBe(spears);
    expect(heardOf(run.ctx, 'move').line).toBe(open);
  });
});

describe('who comes', () => {
  it('comes any day, with a line that names what drew them and cites the law', () => {
    const run = start(tuned);
    const { sim, w } = run;
    const line = stood(run, 'strangers', 'open');
    let days = 0;
    for (; days < 6 && !lines(w, 'people.strangerCame').length; days += 1)
      step(w, sim, TICKS_PER_DAY);
    const [came] = lines(w, 'people.strangerCame');
    expect(came!.causes).toContain(line);
    expect(came!.data['draw']).toContain('that the gate stands open here');
    const caller = w.entities['caller']!;
    expect(caller).toHaveLength(1);
    // The same village and reason rest; nobody else sets out within the gap.
    const at = caller[0]!['at'] as number;
    while (w.tick < at + (n.gap - 1) * TICKS_PER_DAY) step(w, sim, 60);
    expect(w.entities['caller']).toHaveLength(1);
  });

  it('or was kept away by a law: one line a season, citing it', () => {
    const run = start({
      ...tuned,
      strangers: {
        ...tuned.strangers,
        // Closed to all, so every hit is one put off.
        notice: {
          ...n,
          laws: n.laws.map((r) => (r.keeps === 'the closed gate' ? { ...r, all: 0 } : r)),
        },
      },
    });
    const { w, ctx } = run;
    const line = stood(run, 'strangers', 'closed');
    for (let day = 1; day < 30; day += 1) {
      atHour(w, day);
      noticeDay(ctx, false);
    }
    const [away, ...more] = lines(w, 'people.keptAway');
    expect(away!.causes).toEqual([line]);
    expect(away!.data['word']).toBe('the closed gate');
    expect(more).toHaveLength(0);
    expect(w.entities['caller'] ?? []).toHaveLength(0);
    atHour(w, 90);
    for (let day = 90; day < 100; day += 1) {
      atHour(w, day);
      noticeDay(ctx, false);
    }
    expect(lines(w, 'people.keptAway')).toHaveLength(2);
  });
});

describe('the lever', () => {
  it('a law set by the player is on its way abroad, not heard at once', () => {
    const { sim, w } = start();
    submitCommand(w, { tick: w.tick, kind: 'setLaw', data: { law: 'feasts', setting: 'many' } });
    step(w, sim, 120);
    expect(w.entities['law']!.some((r) => r['law'] === 'feasts')).toBe(true);
    expect((w.entities['heard'] ?? []).some((r) => r['law'] === 'feasts')).toBe(false);
  });
});
