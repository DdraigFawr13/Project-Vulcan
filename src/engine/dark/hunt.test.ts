// P7 Slice 4 done-whens (V-334): the witch-hunter marks the Gifted they saw (never a child), tests
// them a season at a time, names them at the moot, and hunts one cast out to their camp; the hunt
// ends three ways and more in content; the law at Welcome lays it down.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  allLines,
  createSim,
  createWorld,
  darkSystem,
  step,
  type EntityRow,
} from '../index.ts';
import { findEvent } from '../log/index.ts';
import { contextFor } from '../sim/system.ts';
import { pathDay } from './climb.ts';
import { huntDay, huntKillings } from './hunt.ts';
import { misfortune, zealotMoot } from './zealot.ts';

type World = ReturnType<typeof createWorld>;
const DAY = 1440;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const blightData = { crop: 'oats', x: 1, y: 1, wet: 9, span: 'a week', again: '', early: '' };

/** Anvil an hour in, strangers to each other: `h` a Skarn witch-hunter at `stage`, who saw a sign
 * of `g`'s gift; `kid` a child whose sign `h` saw later. */
function valley(stage: number) {
  const sim = createSim(content);
  const w = createWorld(sim, 'anvil');
  step(w, sim, 61);
  Object.assign(w.entities, { role: [], bond: [] });
  const ctx = contextFor(w, sim, darkSystem);
  const people = (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive');
  const [h, g, kid, ...rest] = people as [EntityRow, EntityRow, EntityRow, ...EntityRow[]];
  h['culture'] = 'skarn';
  kid['born'] = (h['born'] as number) + 30;
  const day = () => ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
  const sign = (of: EntityRow) => {
    const event = day();
    const story = addEntity(w, 'story', { tale: 'gift-sign', event, words: '', about: of.id });
    addEntity(w, 'tale', { person: h.id, story, level: 1, teller: 0, line: event, heard: 0 });
  };
  sign(g);
  sign(kid);
  misfortune(ctx, findEvent(w.log, ctx.emit('field.blight', { data: blightData }))!);
  const line = day();
  const id = addEntity(w, 'path', {
    ...{ person: h.id, path: 'witch-hunter', stage, since: w.tick, line, opened: line },
    ...{ how: 'history', fed: w.tick, feedLine: line, known: 0, seen: 0, rich: 0, ended: 0 },
    ...{ end: '', about: 0 },
  });
  const row = w.entities['path']!.find((r) => r.id === id)!;
  const moot = (there: EntityRow[]) =>
    ({ id: 0, at: w.tick, line: day(), there: there.map((q) => q.id), outside: [] }) as EntityRow;
  return { w, ctx, h, g, kid, rest, row, moot };
}

describe('the witch-hunter', () => {
  it('marks the Gifted they saw, never a child, and tests them a season at a time', () => {
    const { w, ctx, g, row } = valley(1);
    huntDay(ctx);
    expect(row['about']).toBe(g.id);
    const [first] = lines(w, 'dark.tested');
    expect(first!.actors[0]).toBe(g.id);
    expect(first!.data['test']).toContain('horseshoe');
    huntDay(ctx);
    expect(lines(w, 'dark.tested')).toHaveLength(1);
    w.tick += content.callings.dark.hunt.season * DAY;
    huntDay(ctx);
    expect(lines(w, 'dark.tested')[1]!.data['test']).toContain('salt');
    const mem = (w.entities['memory'] ?? []).filter((m) => m['person'] === g.id);
    expect(mem.map((m) => m['memory'])).toContain('witch-tested');
  });

  it('names them at the moot, and under Drive out hunts the one cast out to the camp', () => {
    const { w, ctx, g, row, rest, moot } = valley(2);
    huntDay(ctx);
    addEntity(w, 'law', { law: 'strange-ways', setting: 'drive', line: 1, changed: w.tick });
    const fear = rest.slice(0, 2);
    for (const q of fear) q['culture'] = 'skarn';
    const told = lines(w, 'dark.blamed').at(-1)!;
    const story = addEntity(w, 'story', {
      tale: 'gift-sign',
      event: told.id,
      words: '',
      about: g.id,
    });
    for (const q of fear)
      addEntity(w, 'tale', { person: q.id, story, level: 1, teller: 0, heard: 0 });
    zealotMoot(ctx, moot(fear));
    expect(lines(w, 'dark.accused').at(-1)!.data['n']).toBe(2);
    expect(lines(w, 'defy.left').at(-1)!.actors[0]).toBe(g.id);
    expect([row['stage'], row['ended']]).toEqual([3, 0]);
    // At the camp, in the dark: found and killed, heard under the Killing law.
    g['status'] = 'outlaw';
    pathDay(ctx); // still hunted though out of the valley
    expect(row['ended']).toBe(0);
    w.tick = Math.floor(w.tick / DAY + 1) * DAY + 23 * 60;
    for (let i = 0; i < 200 && !row['ended']; i++) huntKillings(ctx);
    expect(row['end']).toBe('killed');
    expect(lines(w, 'dark.killed').at(-1)!.actors).toEqual([row['person'], g.id]);
  });

  it('is laid down by the law at Welcome, with nobody seen, or the witch home; ends many ways', () => {
    const { w, ctx, row } = valley(1);
    const set = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
    addEntity(w, 'law', { law: 'strange-ways', setting: 'welcome', line: set, changed: w.tick });
    w.tick += DAY;
    pathDay(ctx);
    expect(row['end']).toBe('law');
    // Ready to name with no Gifted seen lately: the witch talk dies away.
    const late = valley(2);
    late.w.tick += (content.callings.dark.hunt.days + 1) * DAY;
    huntDay(late.ctx);
    expect(late.row['end']).toBe('dry');
    // Hunting one cast out who was taken back: the hunt ends.
    const home = valley(3);
    home.row['about'] = home.g.id;
    home.w.tick += DAY;
    pathDay(home.ctx);
    expect(home.row['end']).toBe('victim');
    const def = content.callings.callings.find((c) => c.id === 'witch-hunter')!;
    expect(Object.keys(def.ends ?? {}).length).toBeGreaterThanOrEqual(3);
  });
});
