// V-402 (the blind playtest's notes F4 and F7, docs/playtest/): a new law's reactions are true.
// Nobody remembers days they have not worked, and an answer's line gives only what weighed its
// way, with only those lines behind it.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  allLines,
  createSim,
  createWorld,
  step,
  submitCommand,
  TICKS_PER_DAY,
} from '../index.ts';
import { deliverTithe } from '../band/tithehaul.ts';
import { INN_TITHE } from '../build/houses.ts';
import { addMemory, thoughtOf } from '../needs/index.ts';
import { contextFor } from '../sim/system.ts';
import { grudged } from './index.ts';

const sim = createSim(content);
type World = ReturnType<typeof createWorld>;
const set = (w: World, law: string, setting: string) =>
  submitCommand(w, { tick: w.tick + 1, kind: 'setLaw', data: { law, setting } });
const answers = (w: World, law: string) =>
  (w.entities['answer'] ?? []).filter((a) => a['law'] === law);
const holders = (w: World, memory: string) =>
  (w.entities['memory'] ?? []).filter((m) => m['memory'] === memory).map((m) => m['person']);

/** Everyone bent to grumble at the long days: with no other trait, greedy and hot-tempered. */
function grumblers(): World {
  const w = createWorld(sim, 'anvil');
  w.entities['trait'] = [];
  w.entities['role'] = [];
  for (const p of w.entities['person']!)
    for (const trait of ['greedy', 'hot-tempered']) addEntity(w, 'trait', { person: p.id, trait });
  set(w, 'work-hours', 'long');
  step(w, sim, 1);
  return w;
}

describe('how a band takes a new law', () => {
  it('gives a grumbler the memory of long days only once one is worked, and a word until then', () => {
    const w = grumblers();
    const grumbles = answers(w, 'work-hours').filter((a) => a['answer'] === 'grumbles');
    expect(grumbles.length).toBeGreaterThan(0);
    expect(holders(w, 'grumbled-long')).toEqual([]);
    const said = thoughtOf(w, content, grumbles[0]!['person'] as number);
    expect(said.text.toLowerCase()).toContain('the long days');
    expect(said.why).toBe(grumbles[0]!['line']);
    // What has happened to them since is on their mind first.
    const later = structuredClone(w);
    later.tick += 10;
    const ctx = contextFor(later, sim, sim.systems[0]!);
    addMemory(ctx, grumbles[0]!['person'] as number, 'cold-night', later.begunEvent);
    const now = thoughtOf(later, content, grumbles[0]!['person'] as number);
    expect(now.why).toBe(later.begunEvent);
    // 19:59, an hour past the custom, then 20:00, the long day's end.
    step(w, sim, 20 * 60 - 1 - (w.tick % TICKS_PER_DAY));
    expect(holders(w, 'grumbled-long')).toEqual([]);
    const still = answers(w, 'work-hours').filter((a) => a['answer'] === 'grumbles');
    step(w, sim, 1);
    expect(still.length).toBeGreaterThan(0);
    for (const a of still) expect(holders(w, 'grumbled-long')).toContain(a['person']);
  });

  it('gives no memory of a long day to someone who set out on it after the custom had ended', () => {
    const w = createWorld(sim, 'anvil');
    step(w, sim, 19 * 60 - (w.tick % TICKS_PER_DAY));
    set(w, 'work-hours', 'long');
    step(w, sim, 60);
    for (const a of answers(w, 'work-hours')) a['answer'] = 'grumbles';
    step(w, sim, 30);
    expect(holders(w, 'grumbled-long')).toEqual([]);
  });

  it('gives only the reasons for the answer, and only their lines', () => {
    const w = createWorld(sim, 'anvil');
    const [p, other] = w.entities['person']!;
    w.entities['trait'] = [];
    addEntity(w, 'trait', { person: p!.id, trait: 'hardy' });
    addEntity(w, 'trait', { person: p!.id, trait: 'hot-tempered' });
    // One memory each way, on lines of their own: refusing outweighs.
    step(w, sim, 60);
    const [kept, against] = allLines(w).slice(-2);
    const hold = (memory: string, line: number) =>
      addEntity(w, 'memory', {
        ...{ person: p!.id, memory, until: w.tick + TICKS_PER_DAY, line, about: other!.id },
        ...{ weight: 1, since: 0, first: 0, last: 0, days: 1, mask: 1, fresh: 0 },
      });
    hold('harvested', kept!.id);
    for (const m of ['went-hungry', 'cold-night', 'short-meals-hard']) hold(m, against!.id);
    set(w, 'work-hours', 'long');
    step(w, sim, 1);
    const row = answers(w, 'work-hours').find((a) => a['person'] === p!.id)!;
    expect(row['answer']).toBe('refuses');
    // Both sides stay on their answer for the Laws sheet.
    expect(row['pro']).toContain('hardy');
    expect(row['cites']).toEqual(expect.arrayContaining([kept!.id, against!.id]));
    const line = allLines(w).find((e) => e.id === row['line'])!;
    const against_ = (row['con'] as string).split('|');
    for (const said of (line.data['reasons'] as string).split(', '))
      expect(against_).toContain(said);
    expect(line.causes).toContain(against!.id);
    expect(line.causes).not.toContain(kept!.id);
  });

  it('says what turned someone who answers again, and still cites the law', () => {
    const w = grumblers();
    const row = answers(w, 'work-hours').find((a) => a['answer'] === 'grumbles')!;
    // As if they had answered in high spirits; now each need is near its floor.
    Object.assign(row, { pro: 'in high spirits', mems: 'changed', at: -99 * TICKS_PER_DAY });
    const mood = w.entities['mood']!.find((m) => m['person'] === row['person'])!;
    for (const n of w.entities['need']!) if (n['person'] === mood['person']) n['value'] = 3200;
    step(w, sim, 60 - (w.tick % 60));
    Object.assign(row, { pro: 'in high spirits', mems: 'changed', at: -99 * TICKS_PER_DAY });
    step(w, sim, 60);
    expect(row['answer']).toBe('refuses');
    const line = allLines(w).find((e) => e.id === row['line'])!;
    expect(line.data['now']).toBe('now ');
    // What is new since the last answer comes first, never the traits they had all along.
    const first = (line.data['reasons'] as string).split(', ')[0]!;
    expect(['greedy', 'hot-tempered']).not.toContain(first);
    expect(first).not.toBe('it asks too much');
    expect(line.causes).toContain(allLines(w).find((e) => e.type === 'law.set')!.id);
  });

  it("gives the lord's grumblers their memory when they carry his share, not when it is set", () => {
    const w = grumblers();
    set(w, 'lord', 'loyal');
    step(w, sim, 1);
    const [a] = answers(w, 'lord');
    a!['answer'] = 'grumbles';
    expect(holders(w, 'grumbled-lord')).toEqual([]);
    // They stand in the tithe barn with a load of his turnips.
    const p = w.entities['person']!.find((x) => x.id === a!['person'])!;
    const at = { x: p['x'], y: p['y'], z: 0 };
    const spot = { ...at, w: 1, h: 1, state: 'built', inn: INN_TITHE };
    w.entities['house'] = [{ id: 900_001, ...spot }] as never;
    const row = { kind: 'turnips', brought: 9, due: 0, set: 5, barn: 0 };
    addEntity(w, 'tithe', { ...row, by: [], going: [], lines: [] });
    const load = { id: 900_002, kind: 'turnips', count: 5, state: 'tithe', holder: 0 };
    const ctx = contextFor(w, sim, sim.systems[0]!);
    // Under Defiant nobody is made to carry, so it leaves nothing to remember.
    const law = w.entities['law']!.find((r) => r['law'] === 'lord')!;
    law['setting'] = 'defiant';
    grudged(ctx, 'lord', p.id);
    expect(holders(w, 'grumbled-lord')).toEqual([]);
    law['setting'] = 'loyal';
    p['path'] = [];
    w.entities['item']!.push(load as never);
    expect(deliverTithe(ctx, p, load as never)).toBe(true);
    expect(holders(w, 'grumbled-lord')).toEqual([p.id]);
  });
});
