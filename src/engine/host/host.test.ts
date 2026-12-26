// P8 Slice 7 part 2 done-when (V-434 q5): the dead rise only when woken (a necromancer who raised
// someone cast out or worn out, or the deepest level's old dark), every grown one from a filled
// grave, three nights from dusk to first light; each makes for its robber, its killer, its own kin
// or the green, past any house with a child in it; it strikes only a grown-up in its way, never its
// kin; one who stands and wins lays it for good; Burn and cairns settle them at the day's end.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import {
  addEntity,
  alive,
  allLines,
  createSim,
  createWorld,
  grown,
  withoutAccidents,
  type EntityRow,
} from '../index.ts';
import { greenOf } from '../build/index.ts';
import { wordsOf } from '../card/plates.ts';
import { layItem, storeCounts, storeOf } from '../goods/index.ts';
import { foesIn, strikersIn } from '../herding/index.ts';
import { bodyOf } from '../health/index.ts';
import { renderEvent } from '../log/index.ts';
import { contextFor } from '../sim/system.ts';
import { hostSystem } from './system.ts';
import { hostNow, walkersOfHost } from './tables.ts';

const HOUR = 60;
const DAY = 1440;
type World = ReturnType<typeof createWorld>;

/** Ledger on the evening of day 400, everyone out of the way. `stand` times the courage it takes. */
function valley(stand = 1) {
  const base = withoutAccidents(game);
  const courage = { ...base.fight.courage, stand: base.fight.courage.stand * stand };
  const sim = createSim({ ...base, fight: { ...base.fight, courage } });
  const w = createWorld(sim, 'ledger');
  w.tick = 400 * DAY + 20 * HOUR + 1;
  const ctx = () => contextFor(w, sim, hostSystem);
  const folk = alive(w).filter((q) => grown(w, sim.content, q));
  for (const p of alive(w)) Object.assign(p, { x: 1, y: 1, z: 0, path: [], doing: '' });
  const green = greenOf(w);
  const run = (minutes: number, each?: () => void) => {
    for (let i = 0; i < minutes; i += 1) {
      each?.();
      hostSystem.run!(ctx());
      w.tick += 1;
    }
  };
  /** Runs to the next `hour` o'clock and through its first minute. */
  const to = (hour: number, each?: () => void) =>
    run(((hour * HOUR - (w.tick % DAY) + DAY) % DAY) + 1, each);
  /** One long dead, in a grave `off` tiles east of the green. */
  const bury = (name: string, off: number, more: Record<string, number | string> = {}) => {
    const { id: _, ...like } = structuredClone(folk[0]!);
    const person = addEntity(w, 'person', {
      ...like,
      ...{ name, status: 'buried', partner: 0, mother: 0, father: 0, household: 0 },
    } as Parameters<typeof addEntity>[2]);
    const line = w.begunEvent;
    addEntity(w, 'grave', {
      ...{ person, x: green.x + off, y: green.y + 6, by: 0, line, marker: 1, state: 'filled' },
      ...{ buried: line, rite: 'bury', goods: '', worth: 0, young: 0 },
      ...{ robbed: 0, robber: 0, found: 0, ...more },
    });
    return w.entities['grave']!.at(-1)!;
  };
  return { sim, w, ctx, folk, green, run, to, bury };
}
type Valley = ReturnType<typeof valley>;

const told = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const said = (v: Valley, type: string) =>
  told(v.w, type).map((e) => renderEvent(e, v.sim.templates));

/** The deepest level's old dark, opened. */
const woke = (v: Valley) => v.ctx().emit('below.woke', { data: { level: 4, tiles: 200 } });

/** A cottage with its door `off` tiles east of the green, `owner`'s bed in it. */
function home(v: Valley, owner: EntityRow, off: number): void {
  const { w, green } = v;
  const [x, y] = [green.x + off - 1, green.y - 4];
  const door = (y + 3) * w.map.width + x + 1;
  addEntity(w, 'house', {
    ...{ size: 'cottage', x, y, w: 4, h: 4, door, of: 0, state: 'built' },
    ...{ line: w.begunEvent, why: '' },
  });
  const bed = { kind: 'bed', state: 'built', x: x + 1, y: y + 1, z: 0 };
  addEntity(w, 'furniture', { ...bed, owner: owner.id });
}

const burnLaw = (w: World) =>
  addEntity(w, 'law', { law: 'dead', setting: 'burn', line: w.begunEvent });

const lay = (w: World, kinds: string, count: number) => {
  const [s] = storeOf(w);
  const at = { x: s!['x'] as number, y: s!['y'] as number, z: 0 };
  layItem(w, { kind: kinds, count, ...at, made: w.begunEvent });
};

describe('what wakes the dead', () => {
  it('is a necromancer who raised someone, cast out or worn out, and nobody else', () => {
    for (const [end, raisedOne, path, wakes] of [
      ['cast', true, 'necromancer', true],
      ['worn', true, 'necromancer', true],
      ['laid', true, 'necromancer', false],
      ['cast', false, 'necromancer', false],
      ['cast', true, 'outlaw', false],
    ] as const) {
      const v = valley();
      const { w, folk } = v;
      const g = v.bury('Osric', 4);
      const p = folk[0]!;
      const line = v.ctx().emit('dark.ended', {
        actors: [p.id],
        data: { name: p['name'] as string, path, end: 'z', what: 'x', why: 'y' },
      });
      const at = allLines(w).find((e) => e.id === line)!.tick;
      addEntity(w, 'path', {
        ...{ person: p.id, path, stage: 2, since: 0, line, opened: line, how: '', fed: 0 },
        ...{ feedLine: 0, known: 0, seen: 0, rich: 0, ended: at, end, about: 0 },
      });
      if (raisedOne)
        addEntity(w, 'raised', {
          ...{ kind: 'worker', of: g['person']!, what: '', by: p.id, home: 0 },
          ...{ until: 10, line, seen: 0, heard: 0 },
        });
      v.to(21);
      expect(told(w, 'host.rose')).toHaveLength(wakes ? 1 : 0);
      if (!wakes) continue;
      expect(told(w, 'host.rose')[0]!.causes).toContain(line);
      expect(said(v, 'host.rose')[0]).toContain(end === 'cast' ? 'cast out' : 'worn out');
    }
  });

  it('opens every grown grave, no child’s, no cairn, and none of those out at work', () => {
    const v = valley();
    v.bury('Osric', 3);
    v.bury('Maelin', 5);
    v.bury('Pip', 7, { young: 1 });
    v.bury('Tarn', 9, { rite: 'cairn' });
    v.bury('Wen', 11, { state: 'dug' });
    const out = v.bury('Hale', 13);
    addEntity(v.w, 'raised', {
      ...{ kind: 'worker', of: out['person']!, what: '', by: 0, home: 0 },
      ...{ until: v.w.tick + DAY, line: v.w.begunEvent, seen: 0, heard: 0 },
    });
    const line = woke(v);
    v.to(21);
    const [rose] = told(v.w, 'host.rose');
    expect(rose!.causes).toContain(line);
    expect(rose!.data['count']).toBe('2 of our dead walk');
    expect(rose!.data['goes']).toBe('Osric and Maelin make for the green');
    expect(walkersOfHost(v.w, hostNow(v.w)!).map((x) => x['name'])).toEqual([
      'the dead Osric',
      'the dead Maelin',
    ]);
  });

  it('says once why nobody rose, and rises under Burn never', () => {
    for (const [make, why] of [
      [() => {}, 'no grave'],
      [(v: Valley) => v.bury('Tarn', 4, { rite: 'cairn' }), 'stones hold them'],
      [(v: Valley) => (v.bury('Osric', 4), burnLaw(v.w)), 'burned'],
    ] as const) {
      const v = valley();
      make(v);
      woke(v);
      v.run(3 * DAY);
      expect(told(v.w, 'host.rose')).toEqual([]);
      expect(said(v, 'host.still')).toHaveLength(1);
      expect(said(v, 'host.still')[0]).toContain(why);
    }
  });
});

describe('what each makes for', () => {
  it('is its robber, then its killer, then its own kin, and stands at the door till light', () => {
    const v = valley();
    const { w, folk } = v;
    const [robber, killer, kin] = [folk[0]!, folk[1]!, folk[2]!];
    home(v, robber, -14);
    home(v, killer, -7);
    home(v, kin, 8);
    const g = v.bury('Osric', 3);
    const dead = w.entities['person']!.find((p) => p.id === g['person'])!;
    kin['mother'] = dead.id;
    const data = {
      name: 'x',
      by: 'y',
      how: 'z',
      goods: 'bread',
      killer: 'k',
      where: 'w',
      other: 'o',
      dead: 'd',
    };
    const kill = v.ctx().emit('dark.killed', { actors: [killer.id, dead.id], data });
    addEntity(w, 'life', { person: dead.id, lines: [kill] });
    const rob = v.ctx().emit('defy.robbed', { actors: [robber.id], data });
    woke(v);
    const goals: string[] = [];
    // First night: robbed and killed. Then the grave as if never robbed, then never killed either.
    g['robbed'] = rob;
    for (const undo of [
      () => (g['robbed'] = 0),
      () => (w.entities['life'] = w.entities['life']!.filter((l) => l['person'] !== dead.id)),
      () => {},
    ]) {
      v.to(21);
      const [x] = walkersOfHost(w, hostNow(w)!);
      goals.push(`${x!['goal'] as string} ${x!['to'] as number}`);
      v.to(4);
      expect([x!['x'], x!['y']]).toEqual([x!['gx'], x!['gy']]);
      v.to(12);
      expect([x!['x'], x!['y'], x!['state']]).toEqual([g['x'], g['y'], 'rest']);
      undo();
    }
    expect(goals).toEqual([`robber ${robber.id}`, `killer ${killer.id}`, `kin ${kin.id}`]);
    const [stood] = told(w, 'host.stood');
    expect(stood!.actors).toEqual([dead.id, robber.id]);
    expect(said(v, 'host.stood')[0]).toContain(`at the door of ${robber['name'] as string}`);
    // Three nights, then over; the householder dreads them once.
    expect(told(w, 'host.over')).toHaveLength(1);
    expect(told(w, 'host.again')).toHaveLength(2);
    expect(hostNow(w)).toBeUndefined();
    const dread = (w.entities['memory'] ?? []).filter((m) => m['memory'] === game.host.dread);
    const [own] = dread.filter((m) => m['person'] === robber.id);
    expect([own!['days'], own!['line']]).toEqual([1, stood!.id]);
  });

  it('is never a house a child lives in', () => {
    const v = valley();
    const [kin, other] = [v.folk[0]!, v.folk[1]!];
    home(v, kin, 8);
    const g = v.bury('Osric', 3);
    kin['mother'] = g['person']!;
    Object.assign(other, { born: 399, household: kin.id });
    expect(grown(v.w, v.sim.content, other)).toBe(false);
    woke(v);
    v.to(21);
    const [x] = walkersOfHost(v.w, hostNow(v.w)!);
    expect(x!['goal']).toBe('green');
  });
});

describe('meeting them', () => {
  /** `who` stands on the green all night, with what `make` changes. */
  function meeting(stand: number, make?: (v: Valley, g: EntityRow, who: EntityRow[]) => void) {
    const v = valley(stand);
    const g = v.bury('Osric', 3);
    const who = v.folk.slice(0, 3);
    make?.(v, g, who);
    woke(v);
    const hold = () => {
      for (const p of who) Object.assign(p, { x: v.green.x, y: v.green.y, z: 0, path: [] });
    };
    v.to(5, hold);
    return { v, g, who };
  }

  it('may stand and lay it for good, and only grown-ups who are not its kin', () => {
    const { v, who } = meeting(-100);
    const [fought] = told(v.w, 'host.fought');
    expect(fought!.causes).toContain(told(v.w, 'host.rose')[0]!.id);
    const [laid] = told(v.w, 'host.laid');
    expect(laid!.causes).toEqual([fought!.id]);
    expect(told(v.w, 'host.over')[0]!.data['why']).toBe(game.host.words['over.laid']);
    expect(hostNow(v.w)).toBeUndefined();
    const dread = (v.w.entities['memory'] ?? []).filter((m) => m['memory'] === game.host.dread);
    expect(dread.map((m) => m['person']).sort()).toEqual(who.map((p) => p.id).sort());
  });

  it('is left alone by it when kin or a child', () => {
    for (const make of [
      (_: Valley, g: EntityRow, who: EntityRow[]) => {
        for (const p of who) p['mother'] = g['person']!;
      },
      (_: Valley, __: EntityRow, who: EntityRow[]) => {
        for (const p of who) p['born'] = 399;
      },
    ]) {
      const { v, who } = meeting(-100, make);
      expect(told(v.w, 'host.rose')).toHaveLength(1);
      expect(told(v.w, 'host.fought')).toEqual([]);
      // Kin dread the sight; a child is told nothing of it.
      const dread = (v.w.entities['memory'] ?? []).filter((m) => m['memory'] === game.host.dread);
      expect(dread).toHaveLength(who.some((p) => p['born'] === 399) ? 0 : who.length);
      // Once, at the first sight, though it is near all night.
      const lasts = game.memories.find((m) => m.id === game.host.dread)!.decayDays * DAY;
      for (const m of dread) expect(Number(m['until']) - Number(m['since'])).toBe(lasts);
      for (const p of who) expect(bodyOf(v.w, p.id)?.['bed'] ?? 0).toBe(0);
    }
  });

  it('is not struck when nobody will stand; it is a foe on the map, but no raider of the stores', () => {
    const { v, who } = meeting(100);
    expect(told(v.w, 'host.fought')).toEqual([]);
    for (const p of who) expect(p['status']).toBe('alive');
    // Only those who keep arms are said to have come and not stood; nobody does here.
    expect(told(v.w, 'host.unmet')).toEqual([]);
    v.to(22);
    expect(foesIn(v.w)).toHaveLength(1);
    expect(strikersIn(v.w)).toEqual([]);
  });

  it('waits, woken twice, for the first to be over, and one laid for good does not rise in it', () => {
    const v = valley(-100);
    v.bury('Osric', 3);
    woke(v);
    v.to(21);
    woke(v);
    v.to(5, () => {
      for (const p of v.folk) Object.assign(p, { x: v.green.x, y: v.green.y, z: 0, path: [] });
    });
    expect(told(v.w, 'host.laid')).toHaveLength(1);
    v.bury('Maelin', 5);
    v.to(21);
    const rose = told(v.w, 'host.rose');
    expect(rose.map((e) => e.data['count'])).toEqual([
      '1 of our dead walks',
      '1 of our dead walks',
    ]);
    expect(walkersOfHost(v.w, hostNow(v.w)!).map((x) => x['name'])).toEqual(['the dead Maelin']);
  });

  it('are met by whoever they seek only once it is at the door, on every night', () => {
    const v = valley(-100);
    const kin = v.folk[0]!;
    home(v, kin, 8);
    const g = v.bury('Osric', 4);
    g['robber'] = kin.id;
    woke(v);
    v.to(21);
    const [x] = walkersOfHost(v.w, hostNow(v.w)!);
    // Asleep within reach of the grave and the door; not in anyone's way.
    const sleep = () => Object.assign(kin, { x: g['x'], y: g['y'], z: 0, doing: 'sleep' });
    Object.assign(x!, { stood: 1, state: 'rest', path: [] });
    Object.assign(hostNow(v.w)!, { state: 'day', nights: 1 });
    v.to(21, sleep);
    v.run(1, sleep);
    expect(x!['state']).toBe('in');
    expect(told(v.w, 'host.fought')).toEqual([]);
    v.to(5, sleep);
    expect(told(v.w, 'host.fought')).toHaveLength(1);
  });
});

describe('settling them', () => {
  /** Two up from the grave last night, in their graves now. */
  function day() {
    const v = valley();
    const graves = [v.bury('Osric', 3), v.bury('Maelin', 5)];
    woke(v);
    v.to(12);
    return { v, graves };
  }

  it('burns them at the day’s end as far as the logs go, and the rest walk again', () => {
    const { v, graves } = day();
    const { item, count } = game.health.burial.pyre;
    burnLaw(v.w);
    const had = storeCounts(v.w, [item]).get(item) ?? 0;
    expect(had).toBe(0);
    v.to(20);
    expect(said(v, 'host.short')).toHaveLength(1);
    lay(v.w, item, count + 1);
    v.to(20);
    expect(graves.map((g) => g['rite'])).toEqual(['burn', 'bury']);
    expect(graves[0]!['x']).toBe(-1);
    expect(storeCounts(v.w, [item]).get(item)).toBe(1);
    expect(said(v, 'host.settled')[0]).toMatch(/Osric was burned, with \d+ .*too few/);
    v.to(22);
    expect(walkersOfHost(v.w, hostNow(v.w)!).map((x) => x['state'])).toEqual(['laid', 'in']);
  });

  it('raises cairns when the card’s order says so, and then it is over', () => {
    const { v, graves } = day();
    const rose = told(v.w, 'host.rose')[0]!;
    const kind = v.sim.content.cards.kinds.find((k) => k.id === 'host')!;
    const card = () => wordsOf(v.w, v.sim.content, kind, rose)!;
    expect(card().title).toBe('2 of our dead walk');
    const plate = card().plates.find((p) => p.id === 'cairn')!;
    expect(plate.command).toEqual({ kind: 'cairnGraves', data: {} });
    expect(plate.cost).toContain('we hold none');
    const { item, count } = game.health.burial.cairn;
    lay(v.w, item, count * 2);
    const cause = v.w.begunEvent;
    const command = { tick: v.w.tick, asked: v.w.tick, seq: 1, kind: 'cairnGraves', data: {} };
    hostSystem.commands!['cairnGraves']!(v.ctx(), command, cause);
    expect(card().plates.map((p) => p.id)).toEqual(['burn', 'none']);
    v.to(20);
    expect(graves.map((g) => g['rite'])).toEqual(['cairn', 'cairn']);
    expect(told(v.w, 'host.settled')[0]!.causes).toContain(told(v.w, 'host.cairns')[0]!.id);
    expect(told(v.w, 'host.over')).toHaveLength(1);
    // Ordered with nobody walking, it is refused.
    hostSystem.commands!['cairnGraves']!(v.ctx(), command, cause);
    expect(told(v.w, 'command.refused')).toHaveLength(1);
  });
});
