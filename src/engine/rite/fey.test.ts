// P7 Slice 8 part 2 (V-357 q5 and defaults): the fey-touched. Done when: hours alone by an old
// place after dark are counted (never with company, never by day, never for a child); the path's
// acts lose a night, leave something at the door (a find or a rot) and strike bargains from the
// store for the household's luck; a ward over the door keeps gifts and bargains off; at the last
// stage they are taken (gone, bed empty, path ended `taken`), and after a year and a day come home
// changed when kin keep watch, or with nobody to watch may never come home.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { addEntity, allLines, createSim, createWorld, grown, withoutAccidents } from '../index.ts';
import type { EngineContent, EntityRow } from '../core/index.ts';
import { byTrust, measure } from '../calling/index.ts';
import { inStoreOf } from '../cunning/index.ts';
import { layItem } from '../goods/index.ts';
import { homeHouse } from '../health/index.ts';
import { renderEvent } from '../log/index.ts';
import { contextFor } from '../sim/system.ts';
import { riteSystem } from './system.ts';
import { feyDay, feyHour } from './fey.ts';

const base = withoutAccidents(game);
const DAY = 1440;
type World = ReturnType<typeof createWorld>;
const def = base.callings.callings.find((c) => c.id === 'fey-touched')!;

/** The content with the fey dials changed. */
const withFey = (dials: Partial<EngineContent['callings']['dark']['fey']>): typeof base => ({
  ...base,
  callings: {
    ...base.callings,
    dark: { ...base.callings.dark, fey: { ...base.callings.dark.fey, ...dials } },
  },
});

/** Ledger at `hour`, a life aura spot far from the green, its first grown-up with a home there,
 * alone, Gifted in nothing, on the fey path at `stage` (or none). */
function valley(stage: number | undefined, hour: number, content = base) {
  const sim = createSim(content);
  const w = createWorld(sim, 'ledger');
  w.tick = Math.floor(w.tick / DAY + 1) * DAY + hour * 60;
  const ctx = contextFor(w, sim, riteSystem);
  const people = w.entities['person'] ?? [];
  const p = people.find((q) => grown(w, content, q))!;
  const { startX: x, startY: y, width: W } = w.map;
  addEntity(w, 'house', {
    ...{ size: 'cottage', x: x - 8, y: y - 8, w: 4, h: 4, door: (y - 5) * W + x - 7, of: 0 },
    ...{ state: 'built', line: w.begunEvent, why: '' },
  });
  addEntity(w, 'furniture', { kind: 'bed', state: 'built', x: x - 7, y: y - 7, z: 0, owner: p.id });
  const spot = { school: 'life', site: 'wood' as const, x: x + 40, y: y + 40, z: 0, strength: 1 };
  w.map.auraSpots = [...w.map.auraSpots.filter((s) => s.z !== 0), spot];
  Object.assign(p, { x: spot.x, y: spot.y, z: 0, doing: 'idle' });
  if (stage !== undefined)
    addEntity(w, 'path', {
      ...{ person: p.id, path: 'fey-touched', stage, since: 0, line: w.begunEvent },
      ...{ opened: w.begunEvent, how: 'history', fed: 0, feedLine: 0, known: 0, seen: 0 },
      ...{ rich: 0, ended: 0, end: '', about: 0 },
    });
  // A store of bread and grain by the green.
  for (const [i, kind] of ['bread', 'grain'].entries()) {
    addEntity(w, 'store', { x: x + 2 + i, y: y + 2, z: 0, made: w.begunEvent });
    layItem(w, { kind, count: 10, x: x + 2 + i, y: y + 2, z: 0, made: w.tick });
  }
  const path = w.entities['path']?.at(-1);
  const lines = (type: string) => allLines(w).filter((e) => e.type === type);
  const said = (type: string) => lines(type).map((e) => renderEvent(e, sim.templates));
  return { w, ctx, p, path, lines, said, others: people.filter((q) => q.id !== p.id) };
}

const fey = (w: World, p: EntityRow, content = base) =>
  measure({ world: w, content, state: {}, trust: byTrust(w, content) }, p, def.stages[0]!.bar[0]!);

const memories = (w: World, id: number, memory: string) =>
  (w.entities['memory'] ?? []).filter((m) => m['person'] === id && m['memory'] === memory);

describe('the fey-touched', () => {
  it('counts hours alone by an old place after dark, never in company, by day or as a child', () => {
    const { w, ctx, p, others } = valley(undefined, 22);
    for (let i = 0; i < 8; i++) feyHour(ctx);
    expect(fey(w, p)).toMatchObject({ pass: true, score: 8 });
    expect(fey(w, p).word).toContain('8 hours alone by the old wood');
    // Company within `alone` tiles: no hour.
    const q = others[0]!;
    Object.assign(q, { x: p['x'], y: (p['y'] as number) + 2, z: 0 });
    feyHour(ctx);
    expect(fey(w, p).score).toBe(8);
    Object.assign(q, { x: 0, y: 0 });
    // By day: no hour.
    w.tick += 12 * 60;
    feyHour(ctx);
    expect(fey(w, p).score).toBe(8);
    // A child: no hour.
    w.tick += 12 * 60;
    p['born'] = w.tick;
    feyHour(ctx);
    expect(fey(w, p).score).toBe(8);
  });

  it('loses a night at the first stage, back strange', () => {
    const { w, ctx, p, said } = valley(0, base.callings.dark.fey.hour);
    feyDay(ctx);
    expect(said('rite.feyLost')[0]).toContain('old wood');
    expect(memories(w, p.id, base.callings.dark.fey.strange)).toHaveLength(1);
    feyDay(ctx); // not due again for 28 days
    expect(said('rite.feyLost')).toHaveLength(1);
  });

  it('leaves a find at the door, or a rot on the store', () => {
    const lucky = valley(1, base.callings.dark.fey.hour, withFey({ luck: 100 }));
    const items = (lucky.w.entities['item'] ?? []).length;
    feyDay(lucky.ctx);
    expect(lucky.said('rite.feyGift')[0]).toContain('left on the step');
    expect((lucky.w.entities['item'] ?? []).length).toBe(items + 1);
    // The find cites its line, not the tick: a tick made the save unreadable.
    const find = lucky.w.entities['item']!.at(-1)!;
    expect(find['made']).toBe(lucky.lines('rite.feyGift')[0]!.id);
    const rot = valley(1, base.callings.dark.fey.hour, withFey({ luck: 0 }));
    const before = base.callings.dark.fey.rot.map((k) => inStoreOf(rot.w, k));
    expect(before.some((n) => n > 0)).toBe(true);
    feyDay(rot.ctx);
    expect(rot.said('rite.feyGift')[0]).toContain('a rot fell on the');
    const after = base.callings.dark.fey.rot.map((k) => inStoreOf(rot.w, k));
    expect(after.reduce((a, b) => a + b)).toBeLessThan(before.reduce((a, b) => a + b));
  });

  it("strikes bargains from the store for the household's luck; a ward keeps them off", () => {
    const f = base.callings.dark.fey;
    // Luck at the door this time, so no rot spoils the bread first.
    const { w, ctx, p, said } = valley(2, f.hour, withFey({ luck: 100 }));
    const store = () => f.pay.reduce((n, k) => n + inStoreOf(w, k), 0);
    const had = store();
    expect(had).toBeGreaterThan(0);
    feyDay(ctx);
    expect(said('rite.feyBargain')[0]).toContain('old wood');
    expect(store()).toBe(had - 2);
    expect(memories(w, p.id, f.lucky)).toHaveLength(1);
    // A ward over the door: next round, lost still, but no gift and no bargain.
    const warded = valley(2, f.hour);
    addEntity(warded.w, 'ward', {
      ...{ house: homeHouse(warded.w, base, warded.p), against: 'fey', asker: warded.p.id },
      ...{ carver: 0, cause: 0, asked: 0, state: 'carved', line: warded.w.begunEvent },
      ...{ season: 0, paid: '', ended: 0 },
    });
    feyDay(warded.ctx);
    expect(warded.lines('rite.feyLost')).toHaveLength(1);
    expect(warded.lines('rite.feyGift')).toHaveLength(0);
    expect(warded.lines('rite.feyBargain')).toHaveLength(0);
  });

  it('is taken at the last stage and comes home changed a year and a day later, kin watching', () => {
    const f = base.callings.dark.fey;
    const { w, ctx, p, path, others, said, lines } = valley(3, f.hour);
    const kin = others.find((q) => grown(w, base, q))!;
    p['partner'] = kin.id;
    kin['partner'] = p.id;
    // A child of theirs at home, and no gift yet.
    const child = others.find((q) => q.id !== kin.id)!;
    Object.assign(child, { born: w.tick, mother: p.id, father: 0, household: p.id, left: 0 });
    const g = w.entities['gift']?.find((r) => r['person'] === p.id);
    const none = { tier: 'none', school: '', power: 0, taught: 0 };
    if (g) Object.assign(g, none);
    else addEntity(w, 'gift', { person: p.id, ...none });
    feyDay(ctx);
    expect(said('rite.feyTaken')[0]).toContain('taken by the Fair Folk');
    expect(p['status']).toBe('gone');
    expect(path).toMatchObject({ end: 'taken' });
    expect((w.entities['furniture'] ?? []).some((b) => b['owner'] === p.id)).toBe(false);
    const taken = lines('rite.feyTaken')[0]!.id;
    expect(child['left']).toBe(taken); // left on the taking, for the growing day
    expect(memories(w, child.id, f.grief)).toHaveLength(1); // the household grieves
    child['household'] = kin.id; // as the growing day would
    w.tick += (f.away - 1) * DAY;
    feyDay(ctx);
    expect(p['status']).toBe('gone');
    w.tick += DAY;
    feyDay(ctx);
    expect(p['status']).toBe('alive');
    expect(path).toMatchObject({ end: 'home' });
    const home = said('rite.feyHome')[0]!;
    expect(home).toContain(`${kin['name'] as string} kept watch at the old wood`);
    expect(home).toMatch(/a gift of \w+ woke in/);
    expect(child['household']).toBe(p.id);
    expect(memories(w, p.id, f.back)).toHaveLength(1);
  });

  it('with nobody to keep watch, may never come home', () => {
    const f = base.callings.dark.fey;
    const content = withFey({ never: 100 });
    const { w, ctx, p, others, said } = valley(3, f.hour, content);
    for (const q of others) if (q['partner'] === p.id) q['partner'] = 0;
    Object.assign(p, { partner: 0, mother: 0, father: 0 });
    for (const q of others) if (q['mother'] === p.id || q['father'] === p.id) q['status'] = 'dead';
    feyDay(ctx);
    w.tick += f.away * DAY;
    feyDay(ctx);
    expect(p['status']).toBe('gone');
    expect(said('rite.feyNever')[0]).toContain('nobody kept watch');
  });
});
