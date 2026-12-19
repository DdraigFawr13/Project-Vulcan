// 6E Slice 6 part 2 done-when (V-321, V-333): the cult town, the pilgrim town, the witch-hunt and
// the free valley each by its own test, citing the share behind it, and each ending by its own;
// the world's answer: a killer left unpunished kept for the lord, the pedlar keeping away from a
// cult town one visit in two, and strangers who come already on a path (one a year, a town path
// seeking them), whose path opens once they stay.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  allLines,
  clockAt,
  createSim,
  createWorld,
  emit,
  grown,
  templatesOf,
  TICKS_PER_DAY,
  type EntityRow,
} from '../index.ts';
import { comeOnPath } from '../band/onpath.ts';
import { openDay } from '../dark/open.ts';
import { darkSystem } from '../dark/index.ts';
import { pathOf } from '../entity/index.ts';
import { decree } from '../law/system.ts';
import { shuns } from '../market/fence.ts';
import { marketSystem } from '../market/index.ts';
import { strangersSystem } from '../band/index.ts';
import { memoriesOf } from '../needs/index.ts';
import { contextFor } from '../sim/system.ts';
import { townPathSystem } from './system.ts';
import { townPathOf } from './tables.ts';

type World = ReturnType<typeof createWorld>;
const SEASON = 84 * TICKS_PER_DAY;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const adults = (w: World) =>
  (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive' && grown(w, content, p));

function setup() {
  const sim = createSim(content);
  const w = createWorld(sim, 'anvil');
  const ctx = contextFor(w, sim, townPathSystem);
  const say = (type: string, data: Record<string, string>, actors: number[] = []) =>
    emit(w, templatesOf(sim.content.events), type, { actors, data });
  return { sim, w, ctx, say };
}

function toSeason(w: World, seasons = 1): void {
  w.tick = (Math.floor(w.tick / SEASON) + seasons) * SEASON;
  expect(clockAt(w.tick, content.calendar).day).toBe(1);
}

const sign = (w: World, f: Record<string, string | number | number[]>) =>
  addEntity(w, 'townSign', { n: 1, a: 0, b: 0, what: '', name: '', ids: [], at: w.tick, ...f });

/** `q` holds creed `id`. */
function hold(w: World, q: EntityRow, id: number): void {
  const f = (w.entities['faithful'] ?? []).find((r) => r['person'] === q.id);
  if (f) f['creed'] = id;
  else
    addEntity(w, 'faithful', { person: q.id, creed: id, devotion: 5, prayed: 0, until: 0, was: 0 });
}

/** A cult whose prophet is `p`, held by `holders`. */
function cult(s: ReturnType<typeof setup>, p: EntityRow, holders: EntityRow[]): EntityRow {
  const line = s.say('turning.point', { what: 'a cult' });
  const id = addEntity(s.w, 'creed', {
    ...{ faith: 'x', name: 'The Hollow Stones', title: 'Prophet', kind: '', shrine: 0 },
    ...{ line, priest: p.id, named: line, cult: 1 },
  });
  for (const q of holders) hold(s.w, q, id);
  return (s.w.entities['creed'] ?? []).find((c) => c.id === id)!;
}

describe('town paths, part 2', () => {
  it('the cult town begins at its share of the grown-ups and ends when the cult scatters', () => {
    const s = setup();
    toSeason(s.w);
    const all = adults(s.w);
    const share = content.townpaths.paths.find((d) => d.id === 'cult')!.share!;
    const few = Math.ceil((all.length * share) / 100);
    const c = cult(s, all[0]!, all.slice(0, few - 1));
    townPathSystem.run!(s.ctx);
    expect(lines(s.w, 'town.path')).toEqual([]);
    for (const q of all.slice(0, few)) hold(s.w, q, c.id);
    toSeason(s.w);
    townPathSystem.run!(s.ctx);
    const line = lines(s.w, 'town.path')[0]!;
    expect(line.data['path']).toBe('cult');
    expect(line.causes).toContain(c['line']);
    expect(String(line.data['share'])).toBe(`${few} of ${all.length} grown-ups hold the creed`);
    // V-370 q1: a prophecy come true while it holds, or in the year before, feeds the cult and
    // opens no pilgrim town.
    const came = s.say('turning.point', { what: 'foretold' });
    const one = { kind: 'foretold', a: all[0]!.id, line: came };
    sign(s.w, { ...one, name: 'Odo', what: 'it would snow', at: s.w.tick - 2 * SEASON });
    sign(s.w, { ...one, name: 'Ysolt', what: 'it would rain' });
    townPathSystem.run!(s.ctx);
    const fed = lines(s.w, 'town.cultFed');
    expect(fed.map((e) => e.data['name'])).toEqual(['Odo', 'Ysolt']);
    expect(fed[1]!.causes).toEqual([came, line.id]);
    expect(String(fed[0]!.data['sect'])).toBe('The Hollow Stones');
    c['priest'] = 0;
    toSeason(s.w);
    townPathSystem.run!(s.ctx);
    expect(String(lines(s.w, 'town.pathEnded')[0]!.data['why'])).toBe(
      'The Hollow Stones has scattered',
    );
    toSeason(s.w);
    townPathSystem.run!(s.ctx);
    expect(lines(s.w, 'town.path').map((e) => e.data['path'])).toEqual(['cult']);
  });

  it('the pilgrim town from a prophecy come true; it marks those living there', () => {
    const s = setup();
    toSeason(s.w);
    const [p, ...saw] = adults(s.w);
    const came = s.say('turning.point', { what: 'foretold' });
    sign(s.w, {
      kind: 'foretold',
      a: p!.id,
      name: 'Ysolt',
      what: 'the river would rise',
      line: came,
      ids: saw.slice(0, 2).map((q) => q.id),
    });
    townPathSystem.run!(s.ctx);
    const line = lines(s.w, 'town.path')[0]!;
    expect(line.data['path']).toBe('pilgrim');
    expect(String(line.data['why'])).toBe(
      'Ysolt foretold that the river would rise, and it came true',
    );
    expect(String(line.data['share'])).toMatch(/^2 of \d+ grown-ups were there$/);
    expect(memoriesOf(s.w, saw[3]!.id).some((m) => m['memory'] === 'pilgrim-town')).toBe(true);
  });

  it('the witch-hunt needs an agreed accusation in each of its seasons running', () => {
    const s = setup();
    const n = content.townpaths.paths.find((d) => d.id === 'witch')!.n!;
    toSeason(s.w, n + 1);
    const at = s.w.tick;
    const line = s.say('turning.point', { what: 'accused' });
    // Every season but the eldest has an agreed accusation; the eldest only one not agreed.
    for (let k = 1; k < n; k++)
      sign(s.w, { kind: 'accused', name: 'Bera', line, at: at - k * SEASON + TICKS_PER_DAY });
    sign(s.w, { kind: 'accused', n: 0, name: 'Bera', line, at: at - n * SEASON + TICKS_PER_DAY });
    townPathSystem.run!(s.ctx);
    expect(lines(s.w, 'town.path')).toEqual([]);
    sign(s.w, { kind: 'accused', name: 'Odo', line, at: at - n * SEASON + 2 * TICKS_PER_DAY });
    townPathSystem.run!(s.ctx);
    const begun = lines(s.w, 'town.path')[0]!;
    expect(begun.data['path']).toBe('witch');
    expect(String(begun.data['why'])).toMatch(new RegExp(`${n} seasons running, last Bera$`));
    toSeason(s.w);
    townPathSystem.run!(s.ctx);
    expect(lines(s.w, 'town.pathEnded')[0]!.data['path']).toBe('witch');
  });

  it('the free valley from the Lord law at Defiant a year, ending when it is eased', () => {
    const s = setup();
    const cause = s.say('turning.point', { what: 'defiance' });
    decree(s.ctx, 'lord', 'defiant', cause);
    toSeason(s.w, 4);
    townPathSystem.run!(s.ctx);
    expect(lines(s.w, 'town.path')).toEqual([]);
    toSeason(s.w);
    townPathSystem.run!(s.ctx);
    const line = lines(s.w, 'town.path')[0]!;
    expect(line.data['path']).toBe('free');
    expect(String(line.data['why'])).toBe('the Lord law has stood at Defiant a year');
    expect(townPathOf(s.w, content)?.def.favour).toBe('free');
    decree(s.ctx, 'lord', 'loyal', cause);
    toSeason(s.w);
    townPathSystem.run!(s.ctx);
    expect(lines(s.w, 'town.pathEnded')[0]!.data['path']).toBe('free');
  });

  it('keeps a killer a season unpunished for the lord, until sentenced', () => {
    const s = setup();
    const killer = adults(s.w)[0]!;
    const line = s.say('turning.point', { what: 'killing' });
    sign(s.w, { kind: 'killed', a: killer.id, line });
    s.w.tick += SEASON - TICKS_PER_DAY;
    townPathSystem.run!(s.ctx);
    expect(s.ctx.state['unpunished']).toBe(0);
    s.w.tick += TICKS_PER_DAY;
    townPathSystem.run!(s.ctx);
    expect(s.ctx.state).toMatchObject({ unpunished: line, killer: killer.id });
    sign(s.w, { kind: 'punished', a: killer.id, line });
    townPathSystem.run!(s.ctx);
    expect(s.ctx.state['unpunished']).toBe(0);
  });

  it('the pedlar keeps away from a cult town one visit in two', () => {
    const s = setup();
    const m = contextFor(s.w, s.sim, marketSystem);
    const src = { place: 'x', kind: 'x', from: 'from Cwm,', items: [] };
    expect(shuns(m, src)).toBe(false);
    Object.assign(s.w.systems['townpath']!, { path: 6, line: 1 });
    expect([shuns(m, src), shuns(m, src), shuns(m, src)]).toEqual([true, false, true]);
    expect(String(lines(s.w, 'market.cartShunned')[0]!.data['epithet'])).toBe('the cult town');
  });

  it('a stranger from a war comes already on a path, one a year, opened once they stay', () => {
    const s = setup();
    const st = contextFor(s.w, s.sim, strangersSystem);
    const [a, b] = adults(s.w).slice(-2);
    comeOnPath(st, a!, 'war', 199, 'Cwm');
    expect(a!['onPath']).toBe('');
    comeOnPath(st, a!, 'war', 120, 'Cwm');
    expect(a).toMatchObject({ onPath: 'deserter', onPathWhy: 'ran from the war at Cwm' });
    Object.assign(s.w.systems['townpath']!, { path: 9, line: 1 });
    comeOnPath(st, b!, 'hunger', 199, 'Cwm');
    expect(b!['onPath']).toBe('');
    s.w.tick += 336 * TICKS_PER_DAY;
    comeOnPath(st, b!, 'feud', 199, 'Cwm');
    expect(b!['onPath']).toBe('fugitive');
    openDay(contextFor(s.w, s.sim, darkSystem));
    expect(pathOf(s.w, a!.id)?.['how']).toBe('came');
    expect(a!['onPath']).toBe('');
    expect(String(lines(s.w, 'dark.opened')[0]!.data['why'])).toBe('ran from the war at Cwm');
  });
});
