// P8 Slice 4 done-when (V-380): no threat without a cause (a hostile neighbour's record, cited
// through the settling line), none in the first year, a death brings a breather, the one clock's
// quiet spell holds threats and turning points alike, the pace grows with people and wealth by the
// temper, and defences cut a raid's odds.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  alive,
  allLines,
  clockAt,
  createSim,
  createWorld,
  emit,
  grown,
  householdOf,
  hostileOf,
  layItem,
  temperOf,
  templatesOf,
  TICKS_PER_DAY,
  type EngineContent,
} from '../index.ts';
import { contextFor } from '../sim/system.ts';
import { turningSystem } from '../turning/index.ts';
import { breatherOf, calmNow, defenceCut, oddsNow, paceOf, wealthOf } from './odds.ts';
import { storySystem, threatsDue } from './system.ts';

type World = ReturnType<typeof createWorld>;
const S = content.storyteller;
const DAY = TICKS_PER_DAY;
/** A valley whose neighbours hold a feud and famines (docs/STORYTELLER.md), and a plain seed. */
const HOSTILE = 'tallow/1';

/** Odds so high every calm day past the first year draws a threat. */
const sure: EngineContent = {
  ...content,
  storyteller: { ...S, pace: { ...S.pace, base: 1000, most: 1000 } },
};

/** Runs the storyteller at its hour on day `day`. */
function at(w: World, sim: ReturnType<typeof createSim>, day: number): void {
  w.tick = day * DAY + S.hour * 60;
  expect(clockAt(w.tick, content.calendar).hour).toBe(S.hour);
  storySystem.run!(contextFor(w, sim, storySystem));
}

const line = (w: World, type: string, actors: number[] = []) =>
  emit(w, templatesOf(content.events), type, {
    actors,
    data: {
      name: 'x',
      asker: 'x',
      where: 'here',
      cause: '',
      house: 'x',
      other: 'y',
      days: 'x',
      why: 'y',
      what: 'x',
    },
  });

describe('the storyteller', () => {
  it('draws a raid only from a hostile neighbour, citing its record, never in the first year', () => {
    const sim = createSim(sure);
    const w = createWorld(sim, HOSTILE);
    const hostile = hostileOf(HOSTILE, content);
    expect(hostile.length).toBeGreaterThan(0);
    at(w, sim, S.quietYear - 1);
    expect(threatsDue(w)).toEqual([]);
    at(w, sim, S.quietYear);
    const [t] = threatsDue(w, 'raid');
    const settled = allLines(w).find((e) => e.type === 'region.settled')!;
    expect(t!['line']).toBe(settled.id);
    expect(hostile.map((h) => h.line)).toContain(t!['record']);
    // A plain seed has no neighbours: nothing stands, nothing comes.
    const plain = createWorld(sim, 'anvil');
    at(plain, sim, S.quietYear + 10);
    expect(threatsDue(plain)).toEqual([]);
  });

  it('draws one from a village refused twice in need, citing the refusal, never from once', () => {
    const drawn = (refused: number) => {
      const sim = createSim(sure);
      const w = createWorld(sim, 'glen/1');
      expect(hostileOf('glen/1', content)).toEqual([]);
      const refusal = line(w, 'ask.unanswered');
      addEntity(w, 'regard', {
        ...{ place: 'Yesunordu', regard: 30, line: refusal, owes: 0, how: '', what: '', why: '' },
        ...{ comes: 0, refused, refusal, cold: 0 },
      });
      at(w, sim, S.quietYear);
      return { refusal, threat: threatsDue(w, 'raid')[0] };
    };
    expect(drawn(content.asks.visit.raid - 1).threat).toBeUndefined();
    const { refusal, threat } = drawn(content.asks.visit.raid);
    expect(threat!['line']).toBe(refusal);
  });

  it('names the temper once on the settling line', () => {
    const w = createWorld(createSim(content), HOSTILE);
    const settled = allLines(w).find((e) => e.type === 'region.settled')!;
    const temper = temperOf(HOSTILE, content);
    expect(String(settled.data['temper'])).toContain(temper.words.split(':')[0]!);
    expect(temper.id).not.toBe('calm');
  });

  it('keeps two threats 14 days apart and lets one no system takes lapse', () => {
    const sim = createSim(sure);
    const w = createWorld(sim, HOSTILE);
    at(w, sim, S.quietYear);
    at(w, sim, S.quietYear + S.quiet.days - 1);
    expect(w.entities['threat']).toHaveLength(1);
    at(w, sim, S.quietYear + S.quiet.days);
    expect(w.entities['threat']).toHaveLength(2);
    expect(w.entities['threat']![0]!['state']).toBe('lapsed');
  });

  it('a death brings a breather: none for 28 days, back over 56', () => {
    const sim = createSim(content);
    const w = createWorld(sim, HOSTILE);
    const day = S.quietYear + 20;
    w.tick = day * DAY;
    line(w, 'health.died', [1]);
    storySystem.run!(contextFor(w, sim, storySystem));
    const odds = (d: number) => {
      w.tick = (day + d) * DAY;
      return [breatherOf(w, content), oddsNow(w, content)];
    };
    expect(odds(S.breather.none - 1)).toEqual([0, 0]);
    const half = odds(S.breather.none + S.breather.back / 2);
    expect(half[0]).toBe(0.5);
    expect(half[1]).toBeCloseTo(paceOf(w, content) / 2);
    expect(odds(S.breather.none + S.breather.back)[0]).toBe(1);
  });

  it('a flood into homes holds turning points for the quiet spell', () => {
    const T = content.colony.turning;
    const sim = createSim({
      ...content,
      storyteller: { ...S, turning: { perYear: 336 } },
      colony: {
        ...content.colony,
        turning: {
          ...T,
          heap: { ...T.heap, lines: 1 },
          kinds: T.kinds.filter((k) => k.id === 'feud'),
        },
      },
    });
    const w = createWorld(sim, 'anvil');
    const grownUps = alive(w).filter((p) => grown(w, content, p));
    const a = grownUps[0]!;
    const b = grownUps.find((q) => !householdOf(w, a.id).includes(q.id)) ?? grownUps[1]!;
    w.tick = 40 * DAY;
    line(w, 'defy.brawled', [a.id, b.id]);
    line(w, 'build.homeFlooded');
    storySystem.run!(contextFor(w, sim, storySystem));
    const turn = (d: number) => {
      w.tick = (40 + d) * DAY + T.hour * 60;
      turningSystem.run!(contextFor(w, sim, turningSystem));
      return allLines(w).filter((e) => e.type === 'turning.point').length;
    };
    expect([calmNow(w, content), turn(S.quiet.days - 1)]).toEqual([false, 0]);
    expect(turn(S.quiet.days)).toBe(1);
  });

  it('the pace grows with people and wealth by the temper, at most 2.5; racked arms cut a raid', () => {
    const sim = createSim(content);
    const w = createWorld(sim, HOSTILE);
    const before = [paceOf(w, content), wealthOf(w, content)];
    layItem(w, { kind: 'grain', count: 200, x: 0, y: 0, z: 0, made: 0 });
    expect(wealthOf(w, content)).toBe(before[1]! + 10);
    const factor = temperOf(HOSTILE, content).factor;
    expect(paceOf(w, content)).toBeCloseTo(before[0]! + 10 * S.pace.wealth * factor);
    const rich = { ...content, storyteller: { ...S, pace: { ...S.pace, person: 1 } } };
    expect(paceOf(w, rich)).toBe(S.pace.most);
    expect(defenceCut(w, content)).toBe(0);
    layItem(w, { kind: 'iron-spear', count: 1, x: 0, y: 0, z: 0, made: 0 }, { state: 'racked' });
    expect(defenceCut(w, content)).toBe(S.defences.racked);
    // Built posts cut more, never past a third; a post still planned cuts nothing.
    addEntity(w, 'furniture', { kind: 'watch-post', x: 1, y: 1, z: 0, state: 'planned' });
    expect(defenceCut(w, content)).toBe(S.defences.racked);
    for (const kind of ['watch-post', 'guard-post'])
      addEntity(w, 'furniture', { kind, x: 2, y: 2, z: 0, state: 'built' });
    const big = { ...content, storyteller: { ...S, defences: { ...S.defences, racked: 0.3 } } };
    expect(defenceCut(w, big)).toBe(S.defences.most);
  });

  it('a turning point holds threats for the quiet spell too', () => {
    const sim = createSim(sure);
    const w = createWorld(sim, HOSTILE);
    w.tick = (S.quietYear + 1) * DAY;
    line(w, 'turning.point');
    at(w, sim, S.quietYear + 1);
    at(w, sim, S.quietYear + S.quiet.days);
    expect(threatsDue(w)).toEqual([]);
    at(w, sim, S.quietYear + S.quiet.days + 1);
    expect(threatsDue(w)).toHaveLength(1);
  });
});
