// P8 Slice 5 done-when (V-381): a raid arrives with a reason from the neighbour's record; a valley
// at peace with every neighbour is never raided; no raider strikes a child. And the Tribute law:
// Pay hands over about a fifth, Refuse brings them in at the deadline; the card's two answers.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  alive,
  allLines,
  createSim,
  createWorld,
  grown,
  hostileOf,
  TICKS_PER_DAY,
  type EngineContent,
  type EntityRow,
} from '../index.ts';
import { bellRung, inMilitia } from '../defence/index.ts';
import { fightRaiders } from '../herding/index.ts';
import { contextFor } from '../sim/system.ts';
import { storySystem, threatsDue } from '../story/index.ts';
import { lawRow } from '../law/index.ts';
import { roadHeld } from '../band/index.ts';
import { cardOf, cardSystem, openCards } from '../card/index.ts';
import { layItem, storeCounts, storeOf } from '../goods/index.ts';
import { favourAt } from '../lord/index.ts';
import { plead } from './plea.ts';
import { peopleSystem } from '../people/index.ts';
import { raidSystem } from './system.ts';
import { barred, raidersOf, raidsOf } from './tables.ts';

type World = ReturnType<typeof createWorld>;
type Sim = ReturnType<typeof createSim>;
const DAY = TICKS_PER_DAY;
const HOSTILE = 'tallow/1';

/** A due raid threat from `neighbour`'s record, as the storyteller draws one. */
function threat(w: World, neighbour?: string, kind?: string) {
  const all = hostileOf(HOSTILE, content);
  const h = all.find(
    (x) =>
      (!neighbour || x.neighbour === neighbour) &&
      (!kind || x.kind === kind) &&
      (kind !== 'hunger' || all.every((y) => y.neighbour !== x.neighbour || y.kind === kind)),
  )!;
  const settled = allLines(w).find((e) => e.type === 'region.settled')!;
  addEntity(w, 'threat', {
    ...{ kind: 'raid', neighbour: h.neighbour, reason: h.kind, record: h.line },
    ...{ line: settled.id, at: w.tick, state: 'due' },
  });
  return { h, settled };
}

/** Runs the raid system minute by minute for `minutes`. */
function run(w: World, sim: Sim, minutes: number): void {
  for (let i = 0; i < minutes; i += 1) {
    raidSystem.run!(contextFor(w, sim, raidSystem));
    w.tick += 1;
  }
}

const setTribute = (w: World, setting: string) => {
  const row = lawRow(w, 'tribute');
  if (row) row['setting'] = setting;
  else addEntity(w, 'law', { law: 'tribute', setting, line: 0, changed: w.tick });
};

/** The game's content, with everyone willing to keep any Tribute law, so the law decides. */
const willing: EngineContent = {
  ...content,
  laws: {
    ...content.laws,
    laws: content.laws.laws.map((l) =>
      l.id === 'tribute' ? { ...l, settings: l.settings.map((s) => ({ ...s, ask: -1000 })) } : l,
    ),
  },
};

/** A hostile valley a while on, with `goods` in its store and a due threat of `kind`. */
function valley(kind: string, goods: Readonly<Record<string, number>>, tribute = 'pay') {
  const sim = createSim(willing);
  const w = createWorld(sim, HOSTILE);
  w.tick = 400 * DAY + 6 * 60;
  const [store] = storeOf(w);
  const at = { x: store!['x'] as number, y: store!['y'] as number, z: 0 };
  for (const [k, count] of Object.entries(goods))
    layItem(w, { kind: k, count, ...at, made: w.begunEvent });
  setTribute(w, tribute);
  const { h, settled } = threat(w, undefined, kind);
  run(w, sim, 1);
  return { sim, w, h, settled, raid: raidsOf(w)[0]! };
}

const told = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const siege = content.raids.siege;
const heldOf = (w: World, kind: string) => storeCounts(w, [kind]).get(kind) ?? 0;

describe('raids', () => {
  it('arrive with a reason from the neighbour record: a feud camps, asks, and has a day to wait', () => {
    const { sim, w, h, settled, raid } = valley('feud', { wool: 50 });
    expect(threatsDue(w, 'raid')).toEqual([]);
    const [camped] = told(w, 'raid.camped');
    expect(camped!.causes).toContain(settled.id);
    expect(String(camped!.data['record'])).toBe(h.line.replace(/\.$/, ''));
    expect(String(camped!.data['neighbour'])).toBe(h.neighbour);
    const grownUps = alive(w).filter((p) => grown(w, content, p)).length;
    expect(raid['count']).toBeGreaterThanOrEqual(content.raids.party.least);
    expect(raid['count']).toBeLessThanOrEqual(Math.max(content.raids.party.least, grownUps));
    expect(raidersOf(w, raid)).toHaveLength(raid['count'] as number);
    // While they camp nobody comes in by their road.
    expect(roadHeld(w, raid['dir'] as string)).toBe(true);
    run(w, sim, siege.askAfter * 60);
    expect(told(w, 'raid.asked')).toHaveLength(1);
    // The card offers the two settings not in force, each a real answer.
    const cards = contextFor(w, sim, cardSystem);
    cardSystem.run!(cards);
    const card = openCards(w).find((c) => c['kind'] === 'tribute')!;
    const plates = cardOf(w, willing, card)!.plates;
    expect(plates.map((p) => p.id)).toEqual(['haggle', 'refuse', 'none']);
    for (const p of plates) expect(p.cost).not.toMatch(/\{\w+\}/);
    run(w, sim, siege.answerAfter * 60 - 60);
    expect(told(w, 'raid.answered')).toHaveLength(0);
    run(w, sim, 61);
    expect(told(w, 'raid.answered')).toHaveLength(1);
  });

  it('paid, take about a fifth and go home by their road', () => {
    const { sim, w, raid } = valley('feud', { wool: 50 });
    const before = heldOf(w, 'wool');
    run(w, sim, (siege.askAfter + siege.answerAfter) * 60 + 1);
    expect(told(w, 'raid.paid')).toHaveLength(1);
    expect(before - heldOf(w, 'wool')).toBeLessThanOrEqual(Math.floor(before / 5));
    expect(heldOf(w, 'wool')).toBeLessThan(before);
    run(w, sim, siege.leave * 60 + 600);
    expect(raid).toMatchObject({ state: 'gone', ended: 'paid' });
    expect(raidersOf(w, raid).every((r) => r['state'] === 'gone')).toBe(true);
    expect(roadHeld(w, raid['dir'] as string)).toBe(false);
  });

  it('refused, wait out the week and walk in for the store; the law changed meanwhile is heard', () => {
    const { sim, w, raid } = valley('feud', { wool: 50 }, 'refuse');
    run(w, sim, (siege.askAfter + siege.answerAfter) * 60 + 1);
    const answers = told(w, 'raid.answered').length;
    setTribute(w, 'haggle');
    run(w, sim, 1);
    expect(told(w, 'raid.answered')).toHaveLength(answers + 1);
    Object.assign(raid, { state: 'camp', answer: 'refuse', ended: '', paid: 0 });
    w.tick = (raid['due'] as number) - 1;
    run(w, sim, 2);
    expect(told(w, 'raid.stormed')).toHaveLength(1);
    const [first] = raidersOf(w, raid);
    expect(first!['state']).toBe('in');
    expect((first!['path'] as number[]).length).toBeGreaterThan(0);
    run(w, sim, siege.stay + content.raids.fight.reach + 1);
    expect(raid['state']).toBe('gone');
    expect(told(w, 'raid.took').length + told(w, 'raid.fought').length).toBeGreaterThan(0);
  });

  it("of the lord are pleaded over at the reeve's count: high favour bars them, low does nothing", () => {
    for (const by of [50, -20]) {
      const { sim, w, raid } = valley('feud', { wool: 50 });
      addEntity(w, 'lord', { title: 'Jarl', name: 'Gunnil', byname: '', reeve: 'Orm' });
      addEntity(w, 'reeve', { name: 'Orm' });
      addEntity(w, 'favour', { by, until: w.tick + DAY });
      raid['own'] = 1;
      const [counted] = told(w, 'region.settled');
      plead(contextFor(w, sim, raidSystem), counted!.id);
      plead(contextFor(w, sim, raidSystem), counted!.id); // once a raid, however often he counts
      const lines = told(w, 'raid.pleaded');
      expect(lines).toHaveLength(1);
      expect(lines[0]!.causes).toContain(raid['line']);
      const heard = favourAt(w, content) >= content.raids.plea.favour;
      expect(heard).toBe(by > 0);
      expect(barred(w, raid['neighbour'] as string)).toBe(heard);
    }
  });

  it('hungry, slip in by night for food and never ask', () => {
    const { sim, w, raid } = valley('hunger', { grain: 200 });
    expect(raid).toMatchObject({ temper: 'hungry', state: 'coming' });
    run(w, sim, DAY + 600);
    expect(told(w, 'raid.came')).toHaveLength(1);
    expect(told(w, 'raid.asked')).toHaveLength(0);
    expect(raid['state']).toBe('gone');
  });

  it('coming in by night, get those who keep arms out of bed at the bell; else they sleep on', () => {
    const { sim, w, raid } = valley('hunger', { grain: 200 });
    const names = [...alive(w), ...raidersOf(w, raid)].map((p) => p['name']);
    expect(new Set(names).size).toBe(names.length);
    // One of the grown-ups keeps arms; the bell is ringing.
    const [armed, other] = alive(w).filter((p) => grown(w, content, p));
    addEntity(w, 'law', { law: 'militia', setting: 'able', line: 0, changed: w.tick });
    addEntity(w, 'answer', {
      ...{ person: armed!.id, law: 'militia', answer: 'obeys', will: 50, pro: '', con: '' },
      ...{ cites: [], mems: [], line: 0, told: 0, at: w.tick, left: 0, flouted: -1 },
    });
    expect(inMilitia(w, content, armed!)).toBe(true);
    w.systems['defence']!['ring'] = 1;
    const wakes = (p: EntityRow) => {
      Object.assign(p, { doing: 'sleep', path: [], z: 0 });
      bellRung(contextFor(w, sim, peopleSystem), p);
      return p['doing'] !== 'sleep';
    };
    expect(wakes(armed!)).toBe(false);
    while (raid['state'] !== 'in') run(w, sim, 10);
    expect(wakes(armed!)).toBe(true);
    expect(wakes(other!)).toBe(false);
  });

  it('never come from a valley at peace with every neighbour, nor from one barred', () => {
    const sure: EngineContent = {
      ...content,
      storyteller: {
        ...content.storyteller,
        pace: { base: 1000, person: 0, wealth: 0, most: 1000 },
      },
    };
    const sim = createSim(sure);
    // A plain seed has no neighbours at all: nothing is ever drawn, so no raid comes.
    const plain = createWorld(sim, 'anvil');
    for (let d = 340; d < 400; d += 1) {
      plain.tick = d * DAY + content.storyteller.hour * 60;
      storySystem.run!(contextFor(plain, sim, storySystem));
    }
    expect(threatsDue(plain)).toEqual([]);
    // A hostile valley whose every hostile neighbour is barred draws nothing either.
    const w = createWorld(sim, HOSTILE);
    for (const h of hostileOf(HOSTILE, content))
      addEntity(w, 'raidBar', { neighbour: h.neighbour, until: 10_000 * DAY, why: 'x', line: 0 });
    for (let d = 340; d < 400; d += 1) {
      w.tick = d * DAY + content.storyteller.hour * 60;
      storySystem.run!(contextFor(w, sim, storySystem));
    }
    expect(w.entities['threat'] ?? []).toEqual([]);
  });

  it('never strike a child, nor anyone who did not stand', () => {
    // Everyone grown is brave enough to stand here, so the raiders have someone to strike.
    const brave: EngineContent = {
      ...content,
      fight: { ...content.fight, courage: { ...content.fight.courage, stand: -1000 } },
    };
    const sim = createSim(brave);
    const w = createWorld(sim, HOSTILE);
    w.tick = 400 * DAY + 12 * 60;
    const ctx = contextFor(w, sim, raidSystem);
    const folk = alive(w);
    const child = folk.find((p) => !grown(w, content, p)) ?? folk[0]!;
    child['born'] = 9999; // a child now, whoever they were
    const at = { x: child['x'] as number, y: child['y'] as number };
    const raid = addEntity(w, 'raid', {
      ...{ neighbour: 'x', temper: 'warlike', reason: 'feud', record: 'r', threat: 0 },
      ...{ cause: 0, line: 0, count: 6, x: at.x, y: at.y, where: '', state: 'in', ask: '' },
      ...{ beasts: 0, due: 0, at: w.tick, answer: '', asked: 0, answered: 0, paid: 0 },
      ...{ fought: 0, own: 0, plea: 0, ended: '', came: w.tick },
    });
    const struck = new Set<number>();
    for (let n = 0; n < 40; n += 1) {
      const raiders: EntityRow[] = [];
      for (let i = 0; i < 6; i += 1) {
        const id = addEntity(w, 'raider', {
          ...{
            raid,
            name: `R${i}`,
            home: 'x',
            x: at.x,
            y: at.y,
            z: 0,
            state: 'in',
            hurt: '',
            until: 0,
          },
        });
        raiders.push(w.entities['raider']!.find((r) => r.id === id)!);
      }
      const before = (w.entities['wound'] ?? []).length;
      const side = { neighbour: 'x', raiders, weapon: 'spear', strike: 100, at, cause: 0 };
      let fought = fightRaiders(ctx, ctx.rng(), side, folk);
      while (fought.ended === 'on') fought = fightRaiders(ctx, ctx.rng(), side, folk);
      if (fought.ended === 'none') break; // all who stood are down
      const stood = String(allLines(w).find((e) => e.id === fought.line)!.data['told']);
      for (const wd of (w.entities['wound'] ?? []).slice(before)) {
        struck.add(wd['person'] as number);
        expect(stood).toContain(folk.find((p) => p.id === wd['person'])!['name'] as string);
      }
    }
    expect(struck.size).toBeGreaterThan(0);
    expect(struck.has(child.id)).toBe(false);
  });
});
