// P7 Slice 1 done-when (PHASE_7.md, V-325): tier counts across many births match the race
// weights; a Gifted parent and an aura spot raise the odds, each named in the birth's line;
// a knack is said once a season, doubles the work in hand, and makes the next piece a step finer.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  allLines,
  createSim,
  createWorld,
  emit,
  streamFor,
  templatesOf,
  type EngineContent,
  type EntityRow,
} from '../index.ts';
import { contextFor } from '../sim/system.ts';
import { knackHand, knackScore } from './knack.ts';
import { rollGift, tierWeights } from './roll.ts';
import { giftSystem } from './system.ts';
import { giftOf } from './tables.ts';

type World = ReturnType<typeof createWorld>;
const human = content.races.find((r) => r.id === 'human')!;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const share = (w: [string, number][], up: (id: string) => boolean) => {
  const all = w.reduce((s, [, n]) => s + n, 0);
  return w.reduce((s, [id, n]) => s + (up(id) ? n : 0), 0) / all;
};
const gifted = (id: string) => ['gifted', 'strong', 'exceptional', 'legendary'].includes(id);

/** Content whose humans are always born Gifted (to test the line, not the odds). */
const certain: EngineContent = {
  ...content,
  gift: { ...content.gift, cap: { most: 1, of: 1 } },
  races: content.races.map((r) =>
    r.id === 'human' ? { ...r, magicTierWeights: { none: 0, faint: 0, gifted: 1 } } : r,
  ),
};

describe('the gift', () => {
  it('tier counts across 20,000 births match each race weight', () => {
    const rng = streamFor({ seed: 'gift-test', rng: {} }, 'magic');
    for (const race of content.races) {
      const n = 20_000;
      const tally: Record<string, number> = {};
      for (let i = 0; i < n; i++) {
        const t = rollGift(rng, content, race, [], undefined).tier;
        tally[t] = (tally[t] ?? 0) + 1;
      }
      const total = Object.values(race.magicTierWeights).reduce((s, x) => s + x, 0);
      for (const [tier, w] of Object.entries(race.magicTierWeights)) {
        const want = w / total;
        // Four standard deviations of a binomial share: a miss is a broken roll, not luck.
        const margin = 4 * Math.sqrt((want * (1 - want)) / n) + 0.001;
        expect(Math.abs((tally[tier] ?? 0) / n - want)).toBeLessThan(margin);
      }
      expect(tally['legendary'] ?? 0).toBe(0);
    }
  });

  it('a Gifted parent triples the odds, a spot doubles them, never past two in three', () => {
    const plain = share(tierWeights(content, human, 1), gifted);
    expect(plain).toBeCloseTo(0.05, 3);
    const odds = (times: number) => {
      const w = tierWeights(content, human, times);
      return w.filter(([id]) => gifted(id)).reduce((s, [, n]) => s + n, 0) / 5000;
    };
    expect([odds(3), odds(2), odds(6)]).toEqual([3, 2, 6]);
    expect(share(tierWeights(content, human, 1000), gifted)).toBeCloseTo(2 / 3, 3);
    // Rolled: a Gifted parent's child born near a spot is Gifted 6 x 5% / (95% + 6 x 5%).
    const rng = streamFor({ seed: 'gift-odds', rng: {} }, 'magic');
    let n = 0;
    for (let i = 0; i < 10_000; i++)
      if (gifted(rollGift(rng, content, human, ['fire'], 'life').tier)) n++;
    expect(Math.abs(n / 10_000 - 0.3 / 1.25)).toBeLessThan(0.02);
  });

  it('a child born near a spot to a Gifted mother: the line cites the birth and her gift', () => {
    const sim = createSim(certain);
    const w = createWorld(sim, 'anvil');
    const ctx = contextFor(w, sim, giftSystem);
    giftSystem.run!(ctx);
    const spot = w.map.auraSpots.find((s) => s.z === 0)!;
    const people = (w.entities['person'] ?? []).filter((p) => p['race'] === 'human');
    const mother = people.find((p) => p['sex'] === 'f') ?? people[0]!;
    const g = giftOf(w, mother.id)!;
    expect(g['tier']).toBe('gifted');
    // A newcomer's line: they came, and nobody here knows.
    expect(lines(w, 'gift.came').length).toBeGreaterThanOrEqual(people.length);
    // One of the founders stands in for a child born beside the spot.
    const child = people.find((p) => p !== mother)!;
    w.entities['gift'] = (w.entities['gift'] ?? []).filter((x) => x['person'] !== child.id);
    const born = emit(w, templatesOf(content.events), 'family.born', {
      actors: [child.id, mother.id],
      data: { name: 'x', mother: 'y', father: 'z', race: 'human', child: 'son', taken: '' },
    });
    Object.assign(child, { bornLine: born, mother: mother.id, x: spot.x + 3, y: spot.y });
    // Their bedroll, laid at the mother's side, marks where they were born.
    for (const i of w.entities['item'] ?? [])
      if (i['owner'] === child.id) Object.assign(i, { x: spot.x + 3, y: spot.y });
    giftSystem.run!(ctx);
    const [line] = lines(w, 'gift.born');
    expect(line!.causes).toEqual([born, g['line'] as number].sort((a, b) => b - a));
    expect(giftOf(w, child.id)!['why']).toBe('both');
    const text = String(line!.data['why']);
    expect(text).toContain('mother before');
    expect(text).toContain(content.gift.sites[spot.site]!);
  });

  it('a knack is said once a season, doubles the work in hand and finishes a piece finer', () => {
    const every: EngineContent = {
      ...certain,
      gift: { ...certain.gift, knack: { ...content.gift.knack, perHours: 1 } },
    };
    const sim = createSim(every);
    const w = createWorld(sim, 'anvil');
    const ctx = contextFor(w, sim, giftSystem);
    giftSystem.run!(ctx);
    const g = (w.entities['gift'] ?? []).find((x) => x['tier'] === 'gifted')!;
    const p = (w.entities['person'] ?? []).find((x) => x.id === g['person']) as EntityRow;
    const job = every.gift.jobs[g['school'] as string]!.find(
      (j) => !every.gift.knack.made.includes(j),
    )!;
    Object.assign(p, { doing: 'work', job });
    const said = lines(w, 'gift.knack').length;
    giftSystem.run!(ctx);
    giftSystem.run!(ctx);
    expect(g['knacks']).toBe(2);
    expect(lines(w, 'gift.knack').length).toBe(said);
    // The first doubled minute says it; the rest of the hour runs twice, at that job only.
    expect(knackHand(ctx, p)).toBe(true);
    expect(lines(w, 'gift.knack').length).toBe(said + 1);
    expect(knackHand(ctx, p)).toBe(true);
    expect(lines(w, 'gift.knack').length).toBe(said + 1);
    // A second knack the same season works unsaid.
    giftSystem.run!(ctx);
    expect(knackHand(ctx, p)).toBe(true);
    expect(lines(w, 'gift.knack').length).toBe(said + 1);
    p['job'] = 'haul';
    expect(knackHand(ctx, p)).toBe(false);
    // A made piece: a plain score comes out fine, once.
    g['piece'] = 1;
    // A masterwork can go no higher: the knack waits for a piece it can lift.
    expect(knackScore(ctx, p, 30)).toBe(30);
    const fine = content.buildings.furniture.quality.find((q) => q.id === 'fine')!.at;
    expect(knackScore(ctx, p, 3)).toBe(fine);
    expect(knackScore(ctx, p, 3)).toBe(3);
  });
});
