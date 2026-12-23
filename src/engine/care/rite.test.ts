// 6E Slice 7 done-when (V-327): the dead law's answers are law events and a faith that abhors
// burning leans against Burn, in its own words; under Burn the dead go on a pyre of the store's
// logs and leave no grave, and a grave holds goods by the dead's faith.
import { describe, expect, it } from 'vitest';
import { content as game, type Content } from '../../content/index.ts';
import {
  allLines,
  createSim,
  createWorld,
  step,
  submitCommand,
  withoutAccidents,
  type WorldState,
} from '../index.ts';

const DAY = 1440;
const LAW = game.health.burial.law;

/** No accidents; a grave wound always bleeds out. */
const mortal: Content = {
  ...withoutAccidents(game),
  health: {
    ...game.health,
    accidents: [],
    severities: game.health.severities.map((s) => (s.id === 'grave' ? { ...s, mortal: 100 } : s)),
  },
};

const send = (w: WorldState, kind: string, data: Record<string, string | number>) =>
  submitCommand(w, { tick: w.tick + 1, kind, data });
const lines = (w: WorldState, type: string) => allLines(w).filter((e) => e.type === type);
const faithOf = (w: WorldState, person: number): string | undefined => {
  const f = (w.entities['faithful'] ?? []).find((r) => r['person'] === person);
  return (w.entities['creed'] ?? []).find((c) => c.id === f?.['creed'])?.['faith'] as string;
};
const setting = (id: string) =>
  game.laws.laws.find((l) => l.id === LAW)!.settings.find((s) => s.id === id)!;

/** A grown-up of `w` dies of a grave wound and lies a day or more until laid to rest. */
function dies(w: WorldState, sim: ReturnType<typeof createSim>) {
  const p = w.entities['person']![2]!;
  send(w, 'hurt', { person: p.id, part: 'body', severity: 'grave' });
  for (let d = 0; d < 6 && p['status'] !== 'buried'; d += 1) step(w, sim, DAY);
  return p;
}

describe('the dead law', () => {
  it('answers Burn with a line each, and a faith against burning leans against it in its words', () => {
    const sim = createSim(game);
    const w = createWorld(sim, 'smoke');
    step(w, sim, 60);
    send(w, 'setLaw', { law: LAW, setting: 'burn' });
    step(w, sim, 2);
    const answered = lines(w, 'law.answered').filter(
      (e) => e.data['days'] === setting('burn').days,
    );
    expect(answered.length).toBeGreaterThan(0);
    const against = (w.entities['faithful'] ?? []).filter(
      (r) =>
        (setting('burn').faiths?.[faithOf(w, r['person'] as number) ?? ''] ?? 0) < 0 &&
        (r['devotion'] as number) > 0,
    );
    expect(against.length, 'smoke holds a faith against burning').toBeGreaterThan(0);
    for (const r of against) {
      const say = setting('burn').faithSay![faithOf(w, r['person'] as number)!]!;
      const row = w.entities['answer']!.find(
        (a) => a['law'] === LAW && a['person'] === r['person'],
      )!;
      expect(row['con']).toContain(say);
      // The line gives only the reasons for the answer it tells (V-402).
      const line = answered.find((e) => e.id === row['line'])!;
      const reasons = String(line.data['reasons']);
      if (row['answer'] === 'obeys') expect(reasons).not.toContain(say);
      else expect(reasons).toContain(say);
    }
  });

  it('burns the dead on a pyre of the store’s logs under Burn, leaving no grave', () => {
    const sim = createSim(mortal);
    const w = createWorld(sim, 'smoke');
    step(w, sim, DAY / 2);
    send(w, 'setLaw', { law: LAW, setting: 'burn' });
    step(w, sim, 2);
    // Nobody refuses it here, so the band's builders take it up.
    for (const a of w.entities['answer']!.filter((r) => r['law'] === LAW)) a['answer'] = 'obeys';
    const p = dies(w, sim);
    expect(p['status']).toBe('buried');
    const burned = lines(w, 'health.burned')[0]!;
    expect(burned.actors).toContain(p.id);
    const row = w.entities['grave']!.find((g) => g['person'] === p.id)!;
    expect([row['rite'], row['x'], row['worth']]).toEqual(['burn', -1, 0]);
    expect(lines(w, 'work.laidWith')).toEqual([]);
  });

  it('buries the dead with goods by their faith under Bury, the start', () => {
    const sim = createSim(mortal);
    const w = createWorld(sim, 'smoke');
    step(w, sim, DAY / 2);
    const p = dies(w, sim);
    expect(lines(w, 'health.buried').some((e) => e.actors.includes(p.id))).toBe(true);
    const row = w.entities['grave']!.find((g) => g['person'] === p.id)!;
    expect(row['rite']).toBe('bury');
    const how = game.health.burial.goods[faithOf(w, p.id) ?? ''] ?? 'none';
    if (how === 'none') expect(row['worth']).toBe(0);
    else {
      expect(row['worth'], `goods by ${how}`).toBeGreaterThan(0);
      const laid = lines(w, 'work.laidWith').find((e) => e.actors.includes(p.id))!;
      expect(laid.data['goods']).toBeTruthy();
    }
  });
});
