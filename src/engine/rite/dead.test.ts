// P7 Slice 8 part 1 (V-357 q1 to q4 and defaults): the necromancer. Done when: under Burn the
// necromancer has nothing to raise; nothing is raised from or spoken with at a child's grave, and
// nothing is raised while a child sleeps under their roof; the path ends three ways in content
// (laid down, cast out, worn out). Also: the opening asks a Gifted of life or mind who buried one
// close; speaking tells one true thing (the grave's robber) and eases the grief; a raised beast
// guards home a season, a raised worker leaves a night's labour by the door; a raising seen is
// heard at the moot, warned first and then cast out, the raised one's kin holding it for life; a
// Gifted's grave robbed gives the robber a book of the dead.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { addEntity, allLines, createSim, createWorld, grown, withoutAccidents } from '../index.ts';
import type { EntityRow } from '../core/index.ts';
import { byTrust, measure } from '../calling/index.ts';
import { homeHouse } from '../health/index.ts';
import { renderEvent } from '../log/index.ts';
import { contextFor } from '../sim/system.ts';
import { riteSystem } from './system.ts';
import { deadDay } from './dead.ts';
import { deadLines } from './deadmoot.ts';

const content = withoutAccidents(game);
const sim = createSim(content);
const DAY = 1440;
type World = ReturnType<typeof createWorld>;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const said = (e: Parameters<typeof renderEvent>[0] | undefined) =>
  e ? renderEvent(e, sim.templates) : '';
const dead = content.callings.dark.dead;
const def = content.callings.callings.find((c) => c.id === 'necromancer')!;

/** Ledger at the necromancer's hour: its first grown-up with a home is Gifted in life, mourning
 * another grown-up (buried in a filled grave, a lost-friend memory), on the path at `stage`. */
function valley(stage = 0) {
  const w = createWorld(sim, 'ledger');
  w.tick = Math.floor(w.tick / DAY + 1) * DAY + dead.hour * 60;
  const ctx = contextFor(w, sim, riteSystem);
  const grownUps = (w.entities['person'] ?? []).filter((q) => grown(w, content, q));
  const p = grownUps[0]!;
  // A built cottage a few tiles off the start, p's bed in it.
  const { startX: x, startY: y, width: W } = w.map;
  addEntity(w, 'house', {
    ...{ size: 'cottage', x: x - 8, y: y - 8, w: 4, h: 4, door: (y - 5) * W + x - 7, of: 0 },
    ...{ state: 'built', line: w.begunEvent, why: '' },
  });
  addEntity(w, 'furniture', { kind: 'bed', state: 'built', x: x - 7, y: y - 7, z: 0, owner: p.id });
  const d = grownUps.find((q) => q.id !== p.id && q['partner'] !== p.id)!;
  d['status'] = 'dead';
  const buried = ctx.emit('health.buried', {
    actors: [d.id],
    data: { name: d['name'] as string, by: 'x', mourners: 'y', them: 'them' },
  });
  addEntity(w, 'grave', {
    ...{ person: d.id, x: 3, y: 3, by: p.id, line: buried, marker: 0, state: 'filled' },
    ...{ buried, rite: 'bury', goods: 'bread', worth: 1, young: 0, robbed: 0, robber: 0, found: 0 },
  });
  const g = w.entities['gift']?.find((r) => r['person'] === p.id);
  const gift = { tier: 'gifted', school: 'life', power: 5, taught: 0 };
  if (g) Object.assign(g, gift);
  else addEntity(w, 'gift', { person: p.id, ...gift });
  addEntity(w, 'path', {
    ...{ person: p.id, path: 'necromancer', stage, since: 0, line: w.begunEvent },
    ...{ opened: w.begunEvent, how: 'history', fed: 0, feedLine: 0, known: 0, seen: 0 },
    ...{ rich: 0, ended: 0, end: '', about: d.id },
  });
  const grave = w.entities['grave']!.at(-1)!;
  return { w, ctx, p, d, grave, others: grownUps.filter((q) => q.id !== p.id && q.id !== d.id) };
}

const bar = (w: World, p: EntityRow, i: number) =>
  measure({ world: w, content, state: {}, trust: byTrust(w, content) }, p, def.stages[0]!.bar[i]!);

/** Sets the dead law. */
function setDeadLaw(w: World, setting: string) {
  const law = w.entities['law']?.find((r) => r['law'] === 'dead');
  if (law) law['setting'] = setting;
  else addEntity(w, 'law', { law: 'dead', setting, line: w.begunEvent });
}

describe('the necromancer', () => {
  it('opens on a Gifted of life or mind who buried one close, never under Burn', () => {
    const { w, p, d, grave } = valley();
    expect(bar(w, p, 0).pass).toBe(true);
    expect(bar(w, p, 1).pass).toBe(false); // no grief yet
    const m = { memory: 'lost-friend', line: grave['buried'] as number, about: d.id };
    addEntity(w, 'memory', {
      ...{ person: p.id, ...m, until: w.tick + 20 * DAY, weight: 2, since: w.tick },
      ...{ first: 0, last: 0, days: 1, mask: 1, fresh: 1 },
    });
    expect(bar(w, p, 1)).toMatchObject({ pass: true, about: d.id });
    expect(bar(w, p, 1).word).toContain(d['name'] as string);
    expect(bar(w, p, 2).pass).toBe(true);
    // A child's grave never opens it.
    grave['young'] = 1;
    expect(bar(w, p, 1).pass).toBe(false);
    grave['young'] = 0;
    setDeadLaw(w, 'burn');
    expect(bar(w, p, 2).pass).toBe(false);
    const g = w.entities['gift']!.find((r) => r['person'] === p.id)!;
    g['school'] = 'fire';
    expect(bar(w, p, 0).pass).toBe(false);
  });

  it("opens on the grief of one who shared their home, not the band's passing grief", () => {
    // In play only spouses, parents and children carry kin grief, and the household's `grief`
    // (health `mourn.close`); `lost-friend` and `lost-sibling` are never written (P7 balance).
    const { w, p, d, grave } = valley();
    const mourn = (memory: string) =>
      addEntity(w, 'memory', {
        ...{ person: p.id, memory, line: grave['buried'] as number, about: d.id },
        ...{ until: w.tick + 20 * DAY, weight: 2, since: w.tick },
        ...{ first: 0, last: 0, days: 1, mask: 1, fresh: 1 },
      });
    mourn(content.health.mourn.band);
    expect(bar(w, p, 1).pass).toBe(false);
    mourn(content.health.mourn.close);
    expect(bar(w, p, 1)).toMatchObject({ pass: true, about: d.id });
  });

  it('sits at the grave, then speaks: the robber named, the grief eased', () => {
    const { w, ctx, p, d, grave, others } = valley(1);
    const robber = others[0]!;
    const robbed = ctx.emit('defy.robbed', {
      actors: [robber.id, d.id],
      data: { name: robber['name'] as string, dead: d['name'] as string, goods: 'bread' },
    });
    grave['robbed'] = robbed;
    addEntity(w, 'memory', {
      ...{ person: p.id, memory: 'lost-friend', line: 1, about: d.id, until: w.tick + 20 * DAY },
      ...{ weight: 2, since: w.tick, first: 0, last: 0, days: 1, mask: 1, fresh: 1 },
    });
    deadDay(ctx);
    const [spoke] = lines(w, 'rite.spoke');
    expect(said(spoke)).toContain(`that ${robber['name'] as string} opened the grave`);
    expect(spoke?.causes).toContain(robbed);
    const mem = (id: string) =>
      w.entities['memory']!.find((m) => m['person'] === p.id && m['memory'] === id);
    expect(mem('grave-robbed')?.['about']).toBe(robber.id);
    expect(mem('lost-friend')?.['until']).toBe(w.tick + (20 - dead.ease) * DAY);
    expect(mem(dead.spoke)?.['about']).toBe(d.id);
    // Not again for a fortnight; a sit line instead a week on.
    deadDay(ctx);
    expect(lines(w, 'rite.spoke').length).toBe(1);
    // Nothing is spoken with at a child's grave.
    grave['young'] = 1;
    w.tick += 14 * DAY;
    deadDay(ctx);
    expect(lines(w, 'rite.spoke').length).toBe(1);
  });

  it('raises a beast to guard home a season; under Burn or with a child at home, nothing', () => {
    const { w, ctx, p, others } = valley(2);
    const killed = ctx.emit('wild.killed', {
      actors: [p.id],
      data: { who: 'x', a: 'a', species: 'deer', where: 'here' },
    });
    deadLines(ctx);
    setDeadLaw(w, 'burn');
    deadDay(ctx);
    expect(lines(w, 'rite.raised').length).toBe(0);
    setDeadLaw(w, 'bury');
    const kid = others.at(-1)!;
    const was = { born: kid['born'], household: kid['household'], partner: kid['partner'] };
    Object.assign(kid, { born: w.tick, household: p.id, partner: 0 });
    expect(grown(w, content, kid)).toBe(false);
    deadDay(ctx);
    expect(lines(w, 'rite.raised').length).toBe(0);
    // A child at play by the door stops it too.
    const W = w.map.width;
    const door = w.entities['house']!.find((h) => h.id === homeHouse(w, content, p))![
      'door'
    ] as number;
    Object.assign(kid, { ...was, born: w.tick, x: door % W, y: Math.floor(door / W) });
    deadDay(ctx);
    expect(lines(w, 'rite.raised').length).toBe(0);
    Object.assign(kid, was);
    deadDay(ctx);
    const [raised] = lines(w, 'rite.raised');
    expect(raised?.causes).toContain(killed);
    expect(said(raised)).toContain('deer');
    const row = w.entities['raised']!.at(-1)!;
    expect(row).toMatchObject({ kind: 'beast', by: p.id, home: homeHouse(w, content, p) });
    expect(row['until']).toBe(w.tick + dead.guard * DAY);
    // One raising a season.
    w.tick += 7 * DAY;
    deadDay(ctx);
    expect(lines(w, 'rite.raised').length).toBe(1);
  });

  it('raises a worker from a fresh grave: a night of labour by the door', () => {
    const { w, ctx, p, d } = valley(2);
    const logs = () =>
      (w.entities['item'] ?? [])
        .filter((i) => i['kind'] === dead.labour.kind)
        .reduce((n, i) => n + (i['count'] as number), 0);
    const had = logs();
    p['trade'] = '';
    deadDay(ctx);
    const [raised] = lines(w, 'rite.raised');
    expect(raised?.actors).toEqual([p.id, d.id]);
    expect(said(raised)).toContain('lay down at dawn');
    expect(logs() - had).toBe(dead.labour.hours);
    // The goods cite the raising, not the tick: a tick made the save unreadable.
    const laid = w.entities['item']!.at(-1)!;
    expect(laid['made']).toBe(lines(w, 'rite.raised')[0]!.id);
  });

  it('a raising seen is heard at the moot: warned, then cast out; the kin hold it', () => {
    const { w, ctx, p, d, others } = valley(2);
    const kin = others[0]!;
    kin['partner'] = d.id;
    d['partner'] = kin.id;
    const near = others[1]!;
    const door = (w.entities['house'] ?? []).find((h) => h.id === homeHouse(w, content, p))!;
    const W = w.map.width;
    Object.assign(near, {
      ...{ x: (door['door'] as number) % W, y: Math.floor((door['door'] as number) / W), z: 0 },
      doing: 'idle',
    });
    deadDay(ctx);
    expect(lines(w, 'dark.sign').at(-1)?.actors).toContain(near.id);
    expect(w.entities['raised']!.at(-1)!['seen']).toBeGreaterThan(0);
    ctx.emit('colony.moot', { data: { where: 'in the hall', words: 'all came' } });
    deadLines(ctx);
    expect(said(lines(w, 'rite.deadWarned')[0])).toContain('warned');
    const held = w.entities['memory']!.find(
      (m) => m['person'] === kin.id && m['memory'] === dead.kin,
    );
    expect(held?.['about']).toBe(p.id);
    expect(said(lines(w, 'rite.deadWarned')[0])).toContain(`${d['name'] as string}'s grave`);
    // The grave gave up its dead once; a beast raised and seen again: cast out.
    w.tick += 84 * DAY;
    deadDay(ctx);
    expect(lines(w, 'rite.raised').length).toBe(1);
    ctx.emit('wild.killed', {
      actors: [p.id],
      data: { who: 'x', a: 'a', species: 'deer', where: 'here' },
    });
    deadLines(ctx);
    deadDay(ctx);
    expect(lines(w, 'rite.raised').length).toBe(2);
    ctx.emit('colony.moot', { data: { where: 'in the hall', words: 'all came' } });
    deadLines(ctx);
    expect(lines(w, 'rite.deadCast').length).toBe(1);
    expect(w.entities['leaving']?.some((r) => r['person'] === p.id)).toBe(true);
  });

  it('a Gifted of life’s grave robbed gives the robber a book of the dead', () => {
    const { w, ctx, d, others } = valley();
    addEntity(w, 'gift', { person: d.id, tier: 'gifted', school: 'mind', power: 3, taught: 0 });
    const robber = others[0]!;
    ctx.emit('defy.robbed', {
      actors: [robber.id, d.id],
      data: { name: robber['name'] as string, dead: d['name'] as string, goods: 'bread' },
    });
    deadLines(ctx);
    expect(lines(w, 'rite.deadBook').length).toBe(1);
    const book = w.entities['item']!.find((i) => i['kind'] === dead.book);
    expect(book).toMatchObject({ owner: robber.id, state: 'hid' });
  });

  it('ends three ways in content, and Burn ends it', () => {
    expect(Object.keys(def.ends ?? {})).toEqual(
      expect.arrayContaining(['dry', 'cast', 'worn', 'burned']),
    );
    const burn = def.turns!.find((t) => t.end === 'burned')!;
    const { w, p } = valley(2);
    const s = { world: w, content, state: {}, trust: byTrust(w, content) };
    expect(measure(s, p, burn).pass).toBe(false);
    setDeadLaw(w, 'burn');
    expect(measure(s, p, burn).pass).toBe(true);
  });
});
