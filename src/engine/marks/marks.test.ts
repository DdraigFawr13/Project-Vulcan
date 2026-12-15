// 6E Slice 7 done-when (V-327 q3 to q5): a mark ages and draws tales, with a line. The hanged hang
// a season on a gibbet (not buried), dreaded by those who pass and grieved again by kin, then are
// cut down for the dead law, and the gibbet comes down a year on; a wooden grave marker falls after
// ten years; once a year the most-held tale is carved on a stone, which brings it back to passers.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  allLines,
  createSim,
  createWorld,
  defySystem,
  TICKS_PER_DAY,
  type EntityRow,
} from '../index.ts';
import { toBury } from '../build/index.ts';
import { layItem, storeOf } from '../goods/index.ts';
import { die } from '../health/index.ts';
import { memoriesOf } from '../needs/index.ts';
import { contextFor } from '../sim/system.ts';
import { raiseGibbet } from './gibbet.ts';
import { carveStone } from './stone.ts';
import { marksSystem } from './system.ts';

type World = ReturnType<typeof createWorld>;
const sim = createSim(content);
const M = content.tales.marks;
const DAY = TICKS_PER_DAY;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const living = (w: World) => w.entities['person']!.filter((p) => p['status'] === 'alive');
const mem = (w: World, p: EntityRow, id: string) =>
  memoriesOf(w, p.id).some((m) => m['memory'] === id);

/** The marks system at hour `h` of the day `w.tick` falls on. */
function runAt(w: World, h: number): void {
  w.tick = Math.floor(w.tick / DAY) * DAY + h * 60;
  marksSystem.run!(contextFor(w, sim, marksSystem));
}

describe('marks on the land', () => {
  it('hangs the hanged a season on a gibbet, dreaded and grieved, then cut down, then gone', () => {
    const w = createWorld(sim, 'anvil');
    const ctx = contextFor(w, sim, defySystem);
    const [p, q] = living(w);
    // Wed, so the grief of the hanged one's kin shows.
    Object.assign(p!, { partner: q!.id });
    Object.assign(q!, { partner: p!.id });
    const hangLine = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
    die(ctx, p!, 'Hanged on the green.', [hangLine]);
    raiseGibbet(ctx, p!, hangLine);
    expect(lines(w, 'mark.gibbet')[0]?.causes).toContain(hangLine);
    expect(toBury(w).map((d) => d.id)).not.toContain(p!.id);
    // A passer by the gibbet: dread, and grief again if kin.
    Object.assign(q!, { x: p!['x'], y: (p!['y'] as number) + 1, z: 0, doing: 'idle' });
    runAt(w, 10);
    const passed = lines(w, 'mark.passed').find((e) => e.actors[0] === q!.id)!;
    expect(passed.causes).toContain(hangLine);
    expect(mem(w, q!, M.kinds['gibbet']!.feel!)).toBe(true);
    const grief = M.kinds['gibbet']!.grief!;
    expect(
      allLines(w).length && memoriesOf(w, q!.id).find((m) => m['memory'] === grief)?.['line'],
    ).toBe(passed.id);
    // Once a season: an hour later, no second line.
    runAt(w, 11);
    expect(lines(w, 'mark.passed').filter((e) => e.actors[0] === q!.id)).toHaveLength(1);
    w.tick += (M.gibbet.hangs + 1) * DAY;
    runAt(w, 0);
    expect(lines(w, 'mark.cutDown')).toHaveLength(1);
    expect(toBury(w).map((d) => d.id)).toContain(p!.id);
    w.tick += (M.gibbet.stands + 1) * DAY;
    runAt(w, 0);
    expect(lines(w, 'mark.gibbetDown')[0]?.causes).toContain(lines(w, 'mark.cutDown')[0]!.id);
  });

  it('lets a wooden marker fall after its years, with a line', () => {
    const w = createWorld(sim, 'anvil');
    const ctx = contextFor(w, sim, marksSystem);
    const p = living(w)[0]!;
    const buried = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
    const g = addEntity(w, 'grave', {
      ...{ person: p.id, x: 1, y: 1, by: 0, line: 0, marker: 1, state: 'filled' },
      ...{ buried, rite: 'bury', goods: '', worth: 0 },
    });
    w.tick += (M.kinds['grave']!.lasts - 1) * DAY;
    runAt(w, 0);
    expect(lines(w, 'mark.markerFell')).toEqual([]);
    w.tick += 2 * DAY;
    runAt(w, 0);
    expect(lines(w, 'mark.markerFell')[0]?.causes).toContain(buried);
    expect(w.entities['grave']!.find((r) => r.id === g)!['marker']).toBe(0);
  });

  it('carves the most-held tale on a stone once a year, and the stone brings it back', () => {
    const w = createWorld(sim, 'anvil');
    const ctx = contextFor(w, sim, marksSystem);
    const people = living(w);
    const e = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
    const words = JSON.stringify({ name: 'Old Brin', where: 'in the river' });
    const story = addEntity(w, 'story', { tale: 'death', event: e, words, about: 0, told: 3 });
    for (const q of people.slice(0, -1))
      addEntity(w, 'tale', { person: q.id, story, level: 1, teller: 0, line: e, heard: 0, day: 0 });
    // A hall supper, told more and held by all, is everyday: never carved (6E balance, `skip`).
    const supper = JSON.stringify({ count: 5, meal: 'stew', where: 'in the hall' });
    const feast = addEntity(w, 'story', {
      tale: 'feast',
      event: e,
      words: supper,
      about: 0,
      told: 9,
    });
    for (const q of people)
      addEntity(w, 'tale', {
        person: q.id,
        story: feast,
        level: 1,
        teller: 0,
        line: e,
        heard: 0,
        day: 0,
      });
    const at = storeOf(w)[0]!;
    const spot = { x: at['x'] as number, y: at['y'] as number, z: 0 };
    layItem(w, { kind: M.stone.item, count: M.stone.count, ...spot, made: w.tick }, {});
    carveStone(ctx);
    const carved = lines(w, 'mark.carved')[0]!;
    expect(carved.data['tale']).toContain('Old Brin');
    expect(w.entities['stone']).toHaveLength(1);
    carveStone(ctx);
    expect(lines(w, 'mark.carved')).toHaveLength(1);
    // The one who never heard it reads it at the stone.
    const last = people.at(-1)!;
    const stone = w.entities['stone']![0]!;
    Object.assign(last, { x: stone['x'], y: stone['y'], z: 0, doing: 'idle' });
    runAt(w, 10);
    expect(w.entities['tale']!.some((t) => t['person'] === last.id && t['story'] === story)).toBe(
      true,
    );
  });

  it('raises the stocks on the first day sat in them, uses them again, and takes them down a year unused', () => {
    const w = createWorld(sim, 'anvil');
    const ctx = contextFor(w, sim, defySystem);
    const [p] = living(w);
    const sentence = (day: number) =>
      addEntity(w, 'sentence', {
        ...{ person: p!.id, kind: 'stocks', day },
        line: ctx.emit('calendar.day', { data: { day: 1, month: 'x' } }),
      });
    runAt(w, 0);
    expect(w.entities['stocks'] ?? []).toEqual([]);
    w.tick += DAY;
    sentence(Math.floor(w.tick / DAY));
    // Not before midnight's look, nor for a sentence of extra work.
    addEntity(w, 'sentence', { person: p!.id, kind: 'work', day: 0, line: 0 });
    runAt(w, 0);
    const set = lines(w, 'mark.stocks');
    expect(set).toHaveLength(1);
    expect(set[0]!.actors).toEqual([p!.id]);
    const stocks = w.entities['stocks']![0]!;
    expect(stocks['fell']).toBe(0);
    // Sat in again half a year on: still one stocks, used later.
    w.tick += 168 * DAY;
    sentence(Math.floor(w.tick / DAY));
    runAt(w, 0);
    expect(w.entities['stocks']).toHaveLength(1);
    expect(stocks['used']).toBe(w.tick);
    // A year less a day unused: standing; a year: down, with a line.
    w.tick += (M.stocks.stands - 1) * DAY;
    runAt(w, 0);
    expect(stocks['fell']).toBe(0);
    w.tick += DAY;
    runAt(w, 0);
    expect(stocks['fell']).toBe(lines(w, 'mark.stocksDown')[0]!.id);
  });
});
