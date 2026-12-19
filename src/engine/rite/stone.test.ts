// P7 Slice 7 part 4 (V-354 q5 and defaults): the hungry stone. Done when: an offering takes goods
// from the store and blesses the row of the sown field nearest the stone, which yields a step
// better that harvest, citing the stone; a beast from the flock owes one more lamb at the next
// lambing; the life asked is one the keeper bears a grudge, never kin or a child, else an
// outsider; once the valley knows, a moot throws the stone down and the ground is gone.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { addEntity, allLines, createSim, createWorld, grown, withoutAccidents } from '../index.ts';
import type { EntityRow } from '../core/index.ts';
import { byTrust, measure } from '../calling/index.ts';
import { tileYield } from '../build/index.ts';
import { holyStone, lambsBlessed } from '../entity/index.ts';
import { renderEvent } from '../log/index.ts';
import { contextFor } from '../sim/system.ts';
import { pathDay } from '../dark/climb.ts';
import { darkSystem } from '../dark/index.ts';
import { riteSystem } from './system.ts';
import { stoneDay, stoneLines } from './stone.ts';

const content = withoutAccidents(game);
const sim = createSim(content);
const DAY = 1440;
type World = ReturnType<typeof createWorld>;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const said = (e: Parameters<typeof renderEvent>[0] | undefined) =>
  e ? renderEvent(e, sim.templates) : '';
const stone = content.callings.dark.stone;
const def = content.callings.callings.find((c) => c.id === 'hungry-stone')!;

/** Anvil at the stone's hour: a standing stone by a surface aura spot, its first grown-up a keeper
 * at stage `stage`, a store of bread, and a sown field of barley by the stone. */
function valley(stage = 0) {
  const w = createWorld(sim, 'anvil');
  const people = (w.entities['person'] ?? []).filter((q) => grown(w, content, q));
  const p = people[0]!;
  const spot = { x: (p['x'] as number) + 3, y: p['y'] as number, z: 0, school: 'earth' };
  (w.map.auraSpots as unknown as (typeof spot)[]).push(spot);
  const done = addEntity(w, 'bigwork', {
    ...{ kind: 'stone', state: 'done', x: spot.x, y: spot.y + 2, w: 1, h: 1 },
    ended: w.begunEvent,
  });
  const path = addEntity(w, 'path', {
    ...{ person: p.id, path: 'hungry-stone', stage, since: 0, line: w.begunEvent },
    ...{ opened: w.begunEvent, how: 'history', fed: 0, feedLine: 0, known: 0, seen: 0 },
    ...{ rich: 0, ended: 0, end: '', about: 0 },
  });
  const { startX: x, startY: y } = w.map;
  addEntity(w, 'depot', {
    ...{ store: 'larder', x: x + 6, y, z: 0, w: 5, h: 4, state: 'built', line: 1, built: 1 },
    builtTick: 1,
  });
  addEntity(w, 'item', { kind: 'bread', count: 5, holder: 0, made: 0, x: x + 7, y: y + 1, z: 0 });
  const W = w.map.width;
  const tiles = [0, 1, 2].flatMap((r) =>
    [0, 1, 2, 3].map((k) => (spot.y + 4 + r) * W + spot.x + k),
  );
  addEntity(w, 'field', {
    ...{ crop: 'barley', state: 'sown', tiles, done: [], sown: w.tick, line: 1, last: 1, took: 0 },
    ...{ why: '', sent: 0, leave: 0, got: 0, kept: 0, reapers: [], noSeed: 0, at: tiles[0]! },
    ...{ course: 0, prev: '', rested: 0, straw: 0, blight: [], dry: [], watered: [], cut: 0 },
    ...{ eaten: [], drowned: [], wline: 0, farmer: 0 },
  });
  w.tick = Math.floor(w.tick / DAY + 1) * DAY + stone.hour * 60;
  const row = w.entities['path']!.find((r) => r.id === path)!;
  const work = w.entities['bigwork']!.find((r) => r.id === done)!;
  return { w, p, people, row, work, ctx: contextFor(w, sim, riteSystem) };
}

const field = (w: World) => w.entities['field']!.at(-1)!;

describe('the hungry stone', () => {
  it('stands only by an aura spot, and the bar says so', () => {
    const { w, p, work } = valley();
    const s = { world: w, content, state: {}, trust: byTrust(w, content) };
    const t = def.stages[0]!.bar[1]!;
    expect(measure(s, p, t)).toMatchObject({ pass: true, cite: w.begunEvent });
    expect(measure(s, p, t).word).toContain('standing stone');
    work['x'] = (work['x'] as number) + content.works.circle.near + 1;
    expect(holyStone(w, content)).toBeUndefined();
    expect(measure(s, p, t).pass).toBe(false);
  });

  it('an offering takes goods and blesses the nearest row a step better, citing the stone', () => {
    const { w, ctx } = valley();
    const bread = () =>
      (w.entities['item'] ?? [])
        .filter((i) => i['kind'] === 'bread')
        .reduce((n, i) => n + (i['count'] as number), 0);
    const f = field(w);
    const before = (f['tiles'] as number[]).map((t) => tileYield(w, content, f, 1000, t));
    const had = bread();
    stoneDay(ctx);
    const [line] = lines(w, 'rite.offered');
    expect(line?.causes).toEqual([w.begunEvent]);
    expect(said(line)).toContain('2 loaves of bread');
    expect(said(line)).toContain('barley row');
    expect(had - bread()).toBe(2);
    const after = (f['tiles'] as number[]).map((t) => tileYield(w, content, f, 1000, t));
    const better = after.filter((y, i) => y > before[i]!);
    expect(better.length).toBe(4); // one row of four
    expect(after[0]).toBe(Math.round((before[0]! * stone.row) / 100));
    // Not again until `every` days have passed; a new sowing is not blessed.
    stoneDay(ctx);
    expect(lines(w, 'rite.offered').length).toBe(1);
    f['sown'] = (f['sown'] as number) + 1;
    expect(tileYield(w, content, f, 1000, (f['tiles'] as number[])[0]!)).toBe(before[0]);
  });

  it('a beast from the flock: one more lamb owed at the next lambing', () => {
    const { w, ctx } = valley(1);
    const kd = content.flock.kinds[0]!;
    const flock = addEntity(w, 'flock', { pasture: 999 });
    const herd = addEntity(w, 'herd', {
      ...{ species: kd.species, x: 0, y: 0, radius: 0, start: 0, line: w.begunEvent },
      ...{ taken: 0, lost: 0, byPack: 0, bySnow: 0, low: 0, kept: 999 },
    });
    addEntity(w, 'animal', {
      ...{ herd, pack: 0, kind: kd.male, x: 5, y: 5, z: 0, path: [], stride: 0 },
      ...{ facing: 'e', state: '', until: 0, hurt: 0, sex: 'm', born: 0, young: 0, tamedBy: 0 },
      ...{ cull: 0, shorn: 0, dies: 0 },
    });
    for (const young of [1, 0])
      addEntity(w, 'animal', {
        ...{ herd, pack: 0, kind: kd.female, x: 5, y: 5, z: 0, path: [], stride: 0 },
        ...{ facing: 'e', state: '', until: 0, hurt: 0, sex: 'f', born: 0, young, tamedBy: 0 },
        ...{ cull: 0, shorn: 0, dies: 0 },
      });
    stoneDay(ctx);
    const [line] = lines(w, 'rite.beast');
    expect(said(line)).toContain(kd.femaleName);
    // The grown ewe went; the only ram and the lamb stayed.
    const left = w.entities['animal']!.filter((a) => a['herd'] === herd);
    expect(left.map((a) => [a['sex'], a['young']])).toEqual([
      ['m', 0],
      ['f', 1],
    ]);
    const ys = [1, 2, 3].map((y) => lambsBlessed(w, flock, y));
    expect(ys.reduce((a, b) => a + b)).toBe(1);
  });

  it('the life asked: one the keeper bears a grudge, never kin or a child; else an outsider, asked again', () => {
    const { w, p, people, row, ctx } = valley(2);
    const grudge = stone.grudges[0]!;
    const [kin, other, sib, next] = people.filter((q) => q.id !== p.id) as EntityRow[] as [
      EntityRow,
      EntityRow,
      EntityRow,
      EntityRow,
    ];
    p['partner'] = kin.id;
    Object.assign(p, { mother: 999_999 });
    Object.assign(sib, { mother: 999_999 });
    const child = (w.entities['person'] ?? []).find((q) => !grown(w, content, q));
    const remember = (about: number, line: number) =>
      addEntity(w, 'memory', { person: p.id, memory: grudge, until: 0, line, about, weight: 1 });
    remember(kin.id, 9_000_001);
    remember(sib.id, 9_000_003);
    if (child) remember(child.id, 9_000_002);
    remember(other.id, 1);
    stoneDay(ctx);
    expect(row['about']).toBe(other.id);
    const [line] = lines(w, 'rite.asked');
    expect(line?.actors).toEqual([p.id, other.id]);
    expect(line?.causes).toContain(1);
    // With no grudge, an outsider.
    row['about'] = 0;
    w.entities['memory'] = (w.entities['memory'] ?? []).filter((m) => m['person'] !== p.id);
    other['stranger'] = w.begunEvent;
    stoneDay(ctx);
    expect(row['about']).toBe(other.id);
    // The one asked is dead: the stone asks again.
    other['status'] = 'dead';
    next['stranger'] = w.begunEvent;
    stoneDay(ctx);
    expect(row['about']).toBe(next.id);
  });

  it('once the valley knows, a moot throws the stone down', () => {
    const { w, p, row, work, ctx } = valley(1);
    stoneLines(ctx);
    const moot = () =>
      ctx.emit('colony.moot', { causes: [], data: { where: 'on the green', words: 'met' } });
    moot();
    stoneLines(ctx);
    expect(lines(w, 'rite.thrown').length).toBe(0); // a secret
    row['known'] = w.begunEvent;
    const m = moot();
    stoneLines(ctx);
    const [line] = lines(w, 'rite.thrown');
    expect(line?.actors).toEqual([p.id]);
    expect(line?.causes).toEqual([m, w.begunEvent]);
    expect(work['state']).toBe('ruin');
    expect(holyStone(w, content)).toBeUndefined();
    stoneDay(ctx);
    expect(lines(w, 'rite.offered').length).toBe(0);
  });

  it("the stone's luck fails only from the second stage, on a misfortune after the last offering", () => {
    const sure = {
      ...content,
      callings: {
        ...content.callings,
        callings: content.callings.callings.map((c) =>
          c !== def ? c : { ...c, turns: c.turns!.map((t) => ({ ...t, odds: 100 })) },
        ),
      },
    };
    const { w, row, ctx } = valley(0);
    const dctx = contextFor(w, createSim(sure), darkSystem);
    const misfortune = () => {
      const line = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
      Object.assign(dctx.state, { misfortune: line, 'misfortune@': w.tick, 'misfortune#': 0 });
      return line;
    };
    misfortune();
    pathDay(dctx);
    expect(row).toMatchObject({ stage: 0, end: '' }); // first stage: no luck to fail
    row['stage'] = 1;
    misfortune();
    const offered = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
    Object.assign(row, { fed: w.tick, feedLine: offered });
    pathDay(dctx);
    expect(row['stage']).toBe(1); // the misfortune came before the last offering
    const m = misfortune();
    pathDay(dctx);
    expect(row['stage']).toBe(0);
    const [eased] = lines(w, 'dark.eased');
    expect(eased?.causes).toContain(m);
    expect(said(eased)).toContain("the stone's luck failed");
  });
});
