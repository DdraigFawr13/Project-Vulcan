// 6F Slice 4 (V-291): the land law starts at the founders' custom and is answered like every law;
// a year's carrying past 200 hours wants a ditch to the field that took most, citing the carrying,
// unless the land law leaves the land be (a line naming the law); farmers dig it from the water's
// side; a running ditch keeps rows beside it from drying; a stream mill stands for low water
// unless it has a leat.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  allLines,
  createSim,
  createWorld,
  farFromWater,
  fieldsOf,
  peopleSystem,
  step,
  turning,
  WATER,
  type EntityRow,
  type WorldState,
} from '../index.ts';
import { customFor } from '../law/index.ts';
import { contextFor } from '../sim/system.ts';
import { digging, ditchWork, takeUpDitch } from './dig.ts';
import { ditchSystem } from './system.ts';
import { wantDitch, wantLeat } from './want.ts';
import { standMill } from '../build/millpond.ts';

const DAY = 1440;
const sim = createSim(content);
const lines = (w: WorldState, type: string) => allLines(w).filter((e) => e.type === type);
const ditches = (w: WorldState) => w.entities['ditch'] ?? [];
const SEEDS = ['ledger', 'anvil', 'smoke', 'tallow', 'gwerin', 'harrow', 'cairn', 'bryn'];

/** A world a day old with its first field sown, that field's rows far from water, and a year's
 * carrying to it: `hours` noted against its first person, citing that person's first line. */
function carried(seed: string, hours: number) {
  const w = createWorld(sim, seed);
  step(w, sim, DAY);
  const f = fieldsOf(w)[0];
  if (!f) return undefined;
  Object.assign(f, { state: 'sown', crop: 'barley', sown: w.tick });
  const far = (f['tiles'] as number[]).filter((i) => farFromWater(w, content, i));
  const p = w.entities['person']![0]!;
  const line = lines(w, 'law.answered')[0]!.id;
  const year = 1;
  addEntity(w, 'carry', { field: f.id, person: p.id, year, minutes: hours * 60, line });
  return { w, f, far, line, ctx: contextFor(w, sim, ditchSystem) };
}

/** The first seed whose first field has rows far from water and a ditch way to them. */
function withDitch() {
  for (const seed of SEEDS) {
    const s = carried(seed, 201);
    if (!s || !s.far.length) continue;
    wantDitch(s.ctx);
    if (ditches(s.w).length) return s;
  }
  throw new Error('no seed with a ditch way');
}

describe('the land law', () => {
  it("starts at the founders' people's custom, and everyone answers it citing that line", () => {
    const w = createWorld(sim, 'ledger');
    step(w, sim, 120);
    const [custom] = lines(w, 'law.custom');
    expect(custom).toBeDefined();
    const row = (w.entities['law'] ?? []).find((r) => r['law'] === 'land')!;
    const def = content.laws.laws.find((l) => l.id === 'land')!;
    const people = w.entities['person']!.filter((p) => p['status'] === 'alive');
    const counts = new Map<string, number>();
    for (const p of people)
      counts.set(p['culture'] as string, (counts.get(p['culture'] as string) ?? 0) + 1);
    const top = Math.max(...counts.values());
    const larger = people.find((p) => counts.get(p['culture'] as string) === top)!;
    expect(row['setting']).toBe(customFor(def, larger['culture'] as string).id);
    const answers = (w.entities['answer'] ?? []).filter((a) => a['law'] === 'land');
    expect(answers.length).toBe(people.length);
    for (const a of answers) {
      const line = allLines(w).find((e) => e.id === a['line'])!;
      expect(line.causes).toContain(custom!.id);
    }
  });

  it('has Dvergar, Ushani and Redcaps bend the land and both elf peoples leave it be', () => {
    const def = content.laws.laws.find((l) => l.id === 'land')!;
    expect(['dvergar', 'ushani', 'redcap'].map((c) => customFor(def, c).id)).toEqual([
      'bend',
      'bend',
      'bend',
    ]);
    expect(customFor(def, 'tylwyth').id).toBe('leave');
    expect(customFor(def, 'gwerin').id).toBe('gentle');
  });
});

describe('ditches', () => {
  it('wants one to the field after 200 hours of carrying, citing the carrying and the law', () => {
    const { w, f, line } = withDitch();
    const [want] = lines(w, 'build.ditchWanted');
    expect(want!.causes).toContain(line);
    expect(want!.data['hours']).toBe(201);
    const d = ditches(w)[0]!;
    expect(d['field']).toBe(f.id);
    // From water as high, a run that never climbs towards the field.
    const tiles = d['tiles'] as number[];
    const el = w.map.elevation;
    expect(WATER[w.map.water[d['from'] as number]!]).toBeTruthy();
    expect(el[d['from'] as number]!).toBeGreaterThanOrEqual(el[tiles[0]!]!);
    for (let k = 1; k < tiles.length; k += 1)
      expect(el[tiles[k]!]!).toBeLessThanOrEqual(el[tiles[k - 1]!]!);
    expect(tiles.length).toBeLessThanOrEqual(content.seasons.ditch.most);
  });

  it('wants none under 200 hours', () => {
    const s = carried('ledger', 199)!;
    wantDitch(s.ctx);
    expect(ditches(s.w)).toEqual([]);
  });

  it('wants none under Leave it be, with a line naming the law', () => {
    const s = carried('ledger', 300)!;
    const law = (s.w.entities['law'] ?? []).find((r) => r['law'] === 'land')!;
    law['setting'] = 'leave';
    wantDitch(s.ctx);
    expect(ditches(s.w)).toEqual([]);
    const [left] = lines(s.w, 'build.ditchLeft');
    expect(left!.data['days']).toBe('to leave the land be');
    expect(left!.causes).toContain(law['line']);
  });

  it('is dug by a farmer from the water side, and then its rows never dry', () => {
    const { w, far } = withDitch();
    const d = ditches(w)[0]!;
    const p = w.entities['person']!.find((q) => q['status'] === 'alive' && !q['child'])!;
    const ctx = contextFor(w, sim, peopleSystem);
    expect(ditchWork(ctx, p)?.id).toBe(d.id);
    takeUpDitch(ctx, p, d, 0);
    for (let m = 0; m < 20 * DAY && d['state'] === 'plan'; m += 1) {
      if (!digging(ctx, p)) break;
      // The walk is the people system's; here the digger steps straight beside the tile.
      const t = p['target'] as number;
      if (t >= 0)
        Object.assign(p, { x: t % w.map.width, y: Math.floor(t / w.map.width) + 1, z: 0 });
      w.tick += 1;
    }
    expect(d['state']).toBe('dug');
    const [dug] = lines(w, 'build.ditchDug');
    expect(dug!.causes).toContain(d['line']);
    const beside = far.filter((i) => !farFromWater(w, content, i));
    expect(beside.length).toBeGreaterThan(0);
    d['fed'] = 0;
    expect(beside.every((i) => farFromWater(w, content, i))).toBe(true);
  });

  it('is not dug by a refuser whose own people leave the land be', () => {
    const { w } = withDitch();
    const p = w.entities['person']!.find((q) => q['status'] === 'alive' && !q['child'])!;
    p['culture'] = 'tylwyth';
    const a = (w.entities['answer'] ?? []).find(
      (r) => r['law'] === 'land' && r['person'] === p.id,
    )!;
    a['answer'] = 'refuses';
    expect(ditchWork(contextFor(w, sim, peopleSystem), p)).toBeUndefined();
  });
});

describe('silt', () => {
  it('silts each Thawmonth; one left silted a year chokes, and clearing opens it again', () => {
    const { w, ctx, far } = withDitch();
    const d = ditches(w)[0]!;
    Object.assign(d, { state: 'dug', fed: 1, dug: (d['tiles'] as number[]).length });
    const thaw = content.calendar.monthNames.indexOf(content.seasons.ditch.silt);
    const toYear = (y: number) => {
      w.tick =
        ((y - 1) * content.calendar.monthsPerYear + thaw) * content.calendar.daysPerMonth * DAY;
      ditchSystem.run!(ctx);
    };
    toYear(2);
    expect(d['silt']).toBe((d['tiles'] as number[]).length);
    expect(d['fed']).toBe(1);
    expect(lines(w, 'build.ditchSilted')).toHaveLength(1);
    toYear(3);
    expect(d['fed']).toBe(0);
    expect(lines(w, 'build.ditchChoked')).toHaveLength(1);
    expect(far.every((i) => farFromWater(w, content, i))).toBe(true);
    // A choked ditch's field waits on it: no second ditch is wanted.
    wantDitch(ctx);
    expect(ditches(w)).toHaveLength(1);
    const p = w.entities['person']!.find((q) => q['status'] === 'alive' && !q['child'])!;
    const people = contextFor(w, sim, peopleSystem);
    takeUpDitch(people, p, d, 0);
    for (let m = 0; m < 5 * DAY && (d['silt'] as number) > 0; m += 1) {
      if (!digging(people, p)) break;
      const t = p['target'] as number;
      if (t >= 0)
        Object.assign(p, { x: t % w.map.width, y: Math.floor(t / w.map.width) + 1, z: 0 });
    }
    expect(d['fed']).toBe(1);
    expect(lines(w, 'build.ditchCleared')).toHaveLength(1);
  });
});

describe('the mill and low water', () => {
  it('stands on a stream while the streams are low, unless its leat is dug', () => {
    const w = createWorld(sim, 'ledger');
    const stream = w.map.water.findIndex((x) => x === WATER.indexOf('stream'));
    expect(stream).toBeGreaterThanOrEqual(0);
    const id = addEntity(w, 'mill', { wheel: stream, state: 'built', stood: 0, built: 0 });
    const m = (w.entities['mill'] as EntityRow[]).find((r) => r.id === id)!;
    expect(turning(w, m)).toBe(true);
    w.systems['weather']!['low'] = 1;
    expect(turning(w, m)).toBe(false);
    // Once it has stood for low water, a pond and leat are wanted, or a line says why not.
    m['stood'] = standMill(contextFor(w, sim, ditchSystem), m, 'low');
    wantLeat(contextFor(w, sim, ditchSystem));
    const wanted = lines(w, 'build.leatWanted').length + lines(w, 'build.ditchNoWay').length;
    expect(wanted).toBe(1);
    addEntity(w, 'ditch', { kind: 'leat', mill: id, state: 'dug', fed: 1, tiles: [], from: 0 });
    expect(turning(w, m)).toBe(true);
  });
});
