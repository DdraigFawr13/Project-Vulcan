// 6U Slice 4 (V-279): ore opens only on land rich in ore with a seam found, naming the metal;
// game from the deer, boar and goats the valley started with, failing when they fall under half;
// the holy spring fails unvisited a year; pilgrims come to a known spring unless the Strangers law
// lets nobody in; a known lean under half its bar fails, and once gone the next known names it; a
// known lean offers the naming moot its name; an ore lean keeps the miners digging.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  allLines,
  createSim,
  createWorld,
  emit,
  step,
  streamFor,
  templatesOf,
  TICKS_PER_DAY,
  type SystemContext,
  type WorldState,
} from '../index.ts';
import { tablesProblem } from '../entity/index.ts';
import { oreShort, plantSeam } from '../mine/index.ts';
import { offersOf } from '../town/name.ts';
import { failDaily } from './fail.ts';
import { findsOf, gameAtStart, holySpring } from './finds.ts';
import { pilgrims } from './pilgrim.ts';
import { underBar } from './quiet.ts';
import { leanRow } from './tables.ts';
import { carryWord, knownFor, onceKnown } from './tally.ts';

const sim = createSim(content);
const ctxOf = (w: WorldState): SystemContext => ({
  world: w,
  content,
  state: w.systems['lean']!,
  rng: () => streamFor(w, 'lean'),
  emit: (type, fields) => emit(w, templatesOf(content.events), type, fields),
  hooks: {},
});
const linesOf = (w: WorldState, type: string) => allLines(w).filter((l) => l.type === type);
const day = (w: WorldState) => step(w, sim, TICKS_PER_DAY);
const DAYS = (n: number) => n * TICKS_PER_DAY;

describe('valley leans, part 2', () => {
  it('opens ore on land rich in ore once a seam is found, naming the metal and the find', () => {
    // Anvil 1 is rich in ore; Smoke 2 below middling (V-279's table).
    const rich = createWorld(sim, 'anvil/1');
    const poor = createWorld(sim, 'smoke/2');
    const ore = content.leans.kinds.find((k) => k.id === 'ore')!;
    // No seam found, the rich land offers no ore; the poor land's riches stay under the bar with one.
    expect(findsOf(rich, content, ore)).toBe(0);
    for (const w of [rich, poor]) plantSeam(w, content, 'iron', w.begunEvent);
    expect(findsOf(poor, content, ore)).toBeLessThan(ore.opens.least);
    day(rich);
    const r = leanRow(rich, 'ore')!;
    expect(r['what']).toBe('iron');
    const line = linesOf(rich, 'lean.opened').find((l) => l.id === r['line'])!;
    expect(String(line.data['land'])).toContain('rich in ore, with a seam of iron');
    // While it holds, the miners dig 60 ore past what the smiths want.
    expect(oreShort(rich, content, 'iron')).toBeGreaterThanOrEqual(60);
    // Known, its word is the metal, and it offers the naming moot a name after it.
    Object.assign(r, { due: rich.tick, got: 200 });
    carryWord(ctxOf(rich), rich.begunEvent, 'The reeve');
    expect(knownFor(rich, content)).toContain('iron');
    expect(offersOf(rich, content).find((o) => o.from === 'lean')?.name).toMatch(/^Iron/);
    // Every lean row carries every field of its table, so a save made now loads (LESSONS engine).
    expect(tablesProblem(rich, sim.tables)).toBeUndefined();
  });

  it('opens game from 60 deer, boar and goats, and fails when they fall under half', () => {
    const w = createWorld(sim, 'smoke/2');
    day(w);
    const r = leanRow(w, 'game')!;
    expect(r['at']).toBe(gameAtStart(w, content));
    const herds = new Set(
      (w.entities['herd'] ?? [])
        .filter((h) => content.leans.game.includes(h['species'] as string))
        .map((h) => h.id),
    );
    w.entities['animal'] = (w.entities['animal'] ?? []).filter(
      (a, k) => !herds.has(a['herd'] as number) || k % 3 === 0,
    );
    for (let d = 0; d <= content.leans.season; d += 1) {
      w.tick += TICKS_PER_DAY;
      failDaily(ctxOf(w));
    }
    expect(r['state']).toBe('failing');
    expect(String(linesOf(w, 'lean.failing').at(-1)!.data['why'])).toContain(
      `under half the ${r['at']} there were`,
    );
  });

  it('fails the holy spring unvisited a year; pilgrims come to it unless the law shuts them out', () => {
    // Glen 1's water spring lies 24 steps out, found in its first year.
    const w = createWorld(sim, 'glen/1');
    const spring = holySpring(w, content)!;
    spring.line = w.begunEvent;
    day(w);
    const r = leanRow(w, 'spring')!;
    expect(r['state']).toBe('open');
    const ctx = ctxOf(w);
    // Known: on a pilgrims' day one comes, leaves an offering and counts as a visit.
    Object.assign(r, { state: 'known', known: w.begunEvent, seen: 0 });
    const c = content.leans.buyer.come[0]!;
    const month = content.calendar.monthNames.indexOf(c.month);
    w.tick = DAYS(month * content.calendar.daysPerMonth + c.day - 1);
    pilgrims(ctx);
    expect(linesOf(w, 'lean.pilgrim')).toHaveLength(1);
    expect(r['seen']).toBe(w.tick);
    // Under a Strangers law that lets nobody in, the next is turned back.
    w.entities['law'] = [
      ...(w.entities['law'] ?? []),
      { id: 99999, law: 'strangers', setting: 'closed' },
    ];
    pilgrims(ctx);
    expect(linesOf(w, 'lean.pilgrimTurned')).toHaveLength(1);
    // Nobody there for a year: failing, naming why.
    w.tick += DAYS(content.leans.goneAfter);
    failDaily(ctx);
    expect(r['state']).toBe('failing');
    expect(linesOf(w, 'lean.failing').at(-1)!.data['why']).toBe(content.leans.failWords.unvisited);
  });

  it('fails a known lean under half its bar a year; gone, the next known takes its place', () => {
    const w = createWorld(sim, 'anvil/1');
    day(w);
    const ctx = ctxOf(w);
    const fish = leanRow(w, 'fish')!;
    Object.assign(fish, { state: 'known', known: w.begunEvent, last: 100 });
    underBar(ctx);
    expect(fish['state']).toBe('failing');
    expect(String(linesOf(w, 'lean.failing').at(-1)!.data['why'])).toBe(
      'only 100 this year, under half the 300 it was known for',
    );
    w.tick += DAYS(content.leans.goneAfter);
    failDaily(ctx);
    expect(fish['state']).toBe('gone');
    expect(onceKnown(w, content)).toBe('fish');
    const timber = leanRow(w, 'timber')!;
    Object.assign(timber, { due: w.tick, got: 30 });
    carryWord(ctx, w.begunEvent, 'A cart');
    const known = linesOf(w, 'lean.known').at(-1)!;
    expect(known.data['turn']).toContain("the valley's fish");
    expect(known.causes).toContain(fish['gone']);
    expect(onceKnown(w, content)).toBe('');
    expect(tablesProblem(w, sim.tables)).toBeUndefined();
  });
});
