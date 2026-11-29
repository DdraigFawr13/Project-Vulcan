// 6E Slice 4 part A (V-262): a loner who has lost close kin chooses a cell past the town with a
// line citing the loss, builds it in free time and sleeps there (never homeless); a child never
// goes; the strange one opens on the cell and names another's secret path to someone by; the Strange ways law starts at Watch for a people wary of magic and
// its answers are law events that weigh the people's magic.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  addMemory,
  allLines,
  createSim,
  createWorld,
  darkSystem,
  homeless,
  inCell,
  ringOf,
  greenOf,
  step,
  submitCommand,
  TICKS_PER_DAY,
  type EntityRow,
} from '../index.ts';
import { contextFor } from '../sim/system.ts';
import { openDay } from '../dark/open.ts';
import { uncanny } from '../dark/uncanny.ts';
import { cellSystem } from './system.ts';
import { buildCell } from './build.ts';
import { cellsOf } from './tables.ts';

const sim = createSim(content);
type World = ReturnType<typeof createWorld>;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const living = (w: World) => (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive');
const traitOf = (w: World, p: EntityRow, ...ids: string[]) => {
  w.entities['trait'] = (w.entities['trait'] ?? []).filter((t) => t['person'] !== p.id);
  for (const t of ids) addEntity(w, 'trait', { person: p.id, trait: t });
};
/** Runs the cell system's daily look now. */
function cellDay(w: World) {
  const ctx = contextFor(w, sim, cellSystem);
  w.tick += (content.callings.hour * 60 - (w.tick % TICKS_PER_DAY) + TICKS_PER_DAY) % TICKS_PER_DAY;
  cellSystem.run!(ctx);
  return ctx;
}

describe('the hermit and the strange one', () => {
  it('goes apart after a loss, builds a cell past the town and sleeps there', () => {
    const w = createWorld(sim, 'anvil');
    const [a, b, kid] = living(w) as [EntityRow, EntityRow, EntityRow];
    for (const p of [a, b, kid]) p['partner'] = 0;
    traitOf(w, a, 'solitary', 'melancholic');
    traitOf(w, kid, 'solitary');
    kid['born'] = (a['born'] as number) + 60; // a child, never sent apart
    const ctx = cellDay(w);
    expect(cellsOf(w)).toHaveLength(0); // nothing drives them apart yet
    const cause = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
    a['mother'] = b.id;
    addMemory(ctx, a.id, 'lost-parent', cause, b.id);
    addMemory(ctx, kid.id, 'lost-parent', cause, b.id);
    kid['mother'] = a.id;
    cellDay(w);
    expect(cellsOf(w)).toHaveLength(0); // never while a child of theirs is young
    kid['mother'] = b.id;
    cellDay(w);
    const [cell, ...more] = cellsOf(w);
    expect(more).toHaveLength(0);
    expect(cell!['person']).toBe(a.id);
    const [chosen] = lines(w, 'cell.chosen');
    expect(chosen!.causes).toContain(cause);
    const g = greenOf(w);
    const d = Math.hypot((cell!['x'] as number) - g.x, (cell!['y'] as number) - g.y);
    expect(d).toBeGreaterThanOrEqual(ringOf(w, content) + content.callings.dark.cell.past);
    // Built in free time, then theirs to sleep in: warm as a bed and never counted homeless.
    for (let i = 0; i < content.callings.dark.cell.minutes; i++) buildCell(ctx, cell!, a);
    expect(cell!['built']).toBe(lines(w, 'cell.built')[0]!.id);
    Object.assign(a, { x: cell!['x'], y: cell!['y'], z: 0 });
    expect(inCell(w, a)).toBe(true);
    expect(homeless(w, content).some((p) => p.id === a.id)).toBe(false);
  });

  it('a fresh wound drives a loner apart too: shame before everyone', () => {
    const w = createWorld(sim, 'anvil');
    const [a] = living(w) as [EntityRow];
    a['partner'] = 0;
    traitOf(w, a, 'melancholic');
    const ctx = cellDay(w);
    expect(cellsOf(w)).toHaveLength(0);
    const cause = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
    addMemory(ctx, a.id, 'shamed', cause);
    cellDay(w);
    expect(cellsOf(w).map((c) => c['person'])).toEqual([a.id]);
    const [chosen] = lines(w, 'cell.chosen');
    expect(chosen!.causes).toContain(cause);
    expect(chosen!.data['why']).toBe('melancholic, shamed before everyone');
  });

  it('opens the strange one on a cell, who names a secret path to someone by', () => {
    const w = createWorld(sim, 'anvil');
    const [a, b, c] = living(w) as [EntityRow, EntityRow, EntityRow];
    traitOf(w, a, 'solitary', 'melancholic');
    const ctx = contextFor(w, sim, darkSystem);
    const cause = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
    addEntity(w, 'cell', {
      ...{
        person: a.id,
        x: a['x'] as number,
        y: a['y'] as number,
        where: 'wood north of the green',
        line: cause,
      },
      ...{ why: '', work: 0, built: cause, since: w.tick, ended: 0 },
    });
    openDay(ctx);
    const row = (w.entities['path'] ?? []).find((r) => r['person'] === a.id)!;
    expect(row['path']).toBe('strange-one');
    // b walks a secret path; a, at the stage that sees, tells c beside them.
    addEntity(w, 'path', {
      ...{ person: b.id, path: 'drunkard', stage: 0, since: w.tick, line: cause, opened: cause },
      ...{ how: 'history', fed: w.tick, feedLine: cause, known: 0, seen: 0, rich: 0 },
      ...{ ended: 0, end: '', about: 0 },
    });
    Object.assign(row, { stage: 1 });
    Object.assign(c, { x: a['x'], y: (a['y'] as number) + 1, z: a['z'], doing: '' });
    a['doing'] = '';
    // Everyone else out of sight: only c is by to hear it.
    for (const q of living(w).filter((q) => q.id !== a.id && q.id !== c.id))
      Object.assign(q, { x: 0, y: 0 });
    uncanny(ctx);
    const [said] = lines(w, 'dark.uncanny');
    expect(said?.actors).toEqual([b.id, a.id, c.id]);
    expect(said?.causes).toEqual([row['line'], cause]);
    uncanny(ctx); // once a season
    expect(lines(w, 'dark.uncanny')).toHaveLength(1);
  });

  it('starts the Strange ways law at Watch for a wary people, answered as a law', () => {
    const w = createWorld(sim, 'tallow/1'); // the Skarn, wary of magic
    step(w, sim, 60);
    const set = lines(w, 'law.set').filter((e) => e.data['law'] === 'Strange ways law');
    expect(set.map((e) => e.data['setting'])).toEqual(['Watch']);
    submitCommand(w, {
      tick: w.tick + 1,
      kind: 'setLaw',
      data: { law: 'strange-ways', setting: 'drive' },
    });
    step(w, sim, 2);
    const drive = lines(w, 'law.set').at(-1)!;
    const answered = lines(w, 'law.answered').filter((e) => e.causes.includes(drive.id));
    expect(answered).toHaveLength(living(w).length);
    const rows = (w.entities['answer'] ?? []).filter((r) => r['law'] === 'strange-ways');
    expect(rows.every((r) => String(r['pro']).includes('of a people wary of magic'))).toBe(true);
  });
});
