// P8 Slice 6 (V-383, docs/FIRE_AND_FAMINE.md): a famine begins only with nothing to eat after a
// hunger trouble, weakens the grown-ups, may take the weakest, never a child, and ends with food.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  alive,
  allLines,
  createSim,
  createWorld,
  needOf,
  removeEntity,
  TICKS_PER_DAY,
  whyOf,
  type EntityRow,
} from '../index.ts';
import { decide } from '../band/verdict.ts';
import { cardOf, cardSystem, openCards } from '../card/index.ts';
import { famineNow, layItem } from '../goods/index.ts';
import { ensureBody, markPercent } from '../health/wounds.ts';
import { contextFor } from '../sim/system.ts';
import { eatsSeed, yieldsFood } from './share.ts';
import { famineSystem } from './system.ts';

type World = ReturnType<typeof createWorld>;
const sim = createSim(content);
const def = content.famine;
const DAY = TICKS_PER_DAY;
const full = content.life.scale;
const told = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const ctxOf = (w: World) => contextFor(w, sim, famineSystem);
const daysOf = (w: World, p: EntityRow) =>
  (w.entities['hungry']!.find((r) => r['person'] === p.id)?.['days'] as number) ?? 0;

/** A valley past its first year with nothing to eat but its seed, and a hunger trouble said. */
function bare(trouble = true): World {
  const w = createWorld(sim, 'anvil/1');
  // Just past the hour the day is reckoned, so a day's run ends with its own reckoning.
  w.tick = 400 * DAY + (def.hour + 1) * 60;
  const { eat, lastResort } = content.life;
  for (const i of [...w.entities['item']!])
    if (eat[i['kind'] as string] !== undefined && !lastResort.includes(i['kind'] as string))
      removeEntity(w, 'item', i.id);
  if (trouble)
    ctxOf(w).emit('colony.trouble', {
      causes: [w.begunEvent],
      data: { share: '3 of 5', trouble: 'hunger', names: 'all', answer: '', kind: 'hunger' },
    });
  return w;
}

/** Hour by hour for `days`, the food of all but `fed` at 0. */
function starveFor(w: World, days: number, fed: readonly number[] = []): void {
  for (let h = 0; h < days * 24; h += 1) {
    for (const p of alive(w)) needOf(w, p.id, 'food')!['value'] = fed.includes(p.id) ? full : 0;
    famineSystem.run!(ctxOf(w));
    w.tick += 60;
  }
}

describe('a famine', () => {
  it('begins after two bare days in a hunger trouble, says why, and asks the player', () => {
    const calm = bare(false);
    starveFor(calm, 4);
    expect(famineNow(calm)).toBeUndefined();
    const w = bare();
    starveFor(w, 1);
    expect(famineNow(w)).toBeUndefined();
    starveFor(w, 1);
    expect(famineNow(w)).toBeDefined();
    const [line] = told(w, 'famine.began');
    expect(whyOf(w, line!.id).map((c) => c.event.type)).toContain('colony.trouble');
    cardSystem.run!(contextFor(w, sim, cardSystem));
    const card = openCards(w).find((c) => c['kind'] === 'famine')!;
    expect(cardOf(w, content, card)!.plates.map((p) => p.id)).toEqual(['hours', 'hunger', 'none']);
  });

  it('weakens the grown-ups a day at a time, eases when they eat, and never counts a child', () => {
    const w = bare();
    const [a, b, , , child] = alive(w);
    child!['born'] = (child!['born'] as number) + 500;
    starveFor(w, 2);
    starveFor(w, 6, [b!.id]);
    expect(daysOf(w, a!)).toBe(6);
    expect(daysOf(w, b!)).toBe(0);
    expect(daysOf(w, child!)).toBe(0);
    expect(markPercent(w, content, a!.id, 'work')).toBe(100 - 6 * def.weak.work);
    starveFor(w, 1, [a!.id, b!.id]);
    expect(daysOf(w, a!)).toBe(6 - def.eases);
  });

  it('takes the sick first, then the oldest, only after weeks, at most one a day, never a child', () => {
    const w = bare();
    const folk = alive(w);
    const child = folk[4]!;
    child['born'] = (child['born'] as number) + 500;
    ensureBody(w, content, folk[2]!)['down'] = 1;
    // Nobody here leaves: this is about who dies.
    for (const p of folk) p['home'] = '';
    starveFor(w, def.dies.from);
    expect(told(w, 'health.died')).toEqual([]);
    for (let d = 0; d < 80 && alive(w).length > 1; d += 1) {
      const before = alive(w).length;
      starveFor(w, 1);
      expect(before - alive(w).length).toBeLessThanOrEqual(1);
    }
    expect(alive(w).map((p) => p.id)).toEqual([child.id]);
    const deaths = told(w, 'health.died');
    expect(deaths[0]!.actors[0]).toBe(folk[2]!.id);
    expect(whyOf(w, deaths[0]!.id).map((c) => c.event.type)).toContain('famine.began');
    expect(famineNow(w)!['dead']).toHaveLength(4);
  });

  it('leaves scarce food to a hungry child, and only the careful keep off the seed corn', () => {
    const w = bare();
    const [a, b, , , child] = alive(w);
    child!['born'] = (child!['born'] as number) + 500;
    starveFor(w, 2);
    layItem(w, { kind: 'turnips', count: 1, x: 5, y: 5, z: 0, made: 0 });
    expect(yieldsFood(ctxOf(w), a!)).toBe(true);
    expect(yieldsFood(ctxOf(w), child!)).toBe(false);
    needOf(w, child!.id, 'food')!['value'] = full;
    expect(yieldsFood(ctxOf(w), a!)).toBe(false);
    w.entities['trait'] = [];
    addEntity(w, 'trait', { person: b!.id, trait: def.careful[0]! });
    expect(eatsSeed(ctxOf(w), a!)).toBe(true);
    expect(eatsSeed(ctxOf(w), b!)).toBe(false);
    // A child eats it whatever their nature, and with nothing but seed nobody holds back for them.
    addEntity(w, 'trait', { person: child!.id, trait: def.careful[0]! });
    expect(eatsSeed(ctxOf(w), child!)).toBe(true);
    needOf(w, child!.id, 'food')!['value'] = 0;
    for (const i of [...w.entities['item']!])
      if (i['kind'] === 'turnips') removeEntity(w, 'item', i.id);
    expect(yieldsFood(ctxOf(w), a!)).toBe(false);
  });

  it('lets no stranger stay, however the band would have it, and says why', () => {
    const w = bare();
    starveFor(w, 2);
    const guest = alive(w)[4]!;
    const line = famineNow(w)!['line'] as number;
    Object.assign(guest, { status: 'stranger', stranger: line, reason: 'war', home: 'Ashulug' });
    decide(ctxOf(w), guest, [guest]);
    const [away] = told(w, 'people.strangerTurnedAway');
    expect(away!.data['why']).toBe(def.words['gate']);
    expect(away!.causes).toContain(line);
    expect(told(w, 'people.strangerStays')).toEqual([]);
  });

  it('sends one with kin elsewhere and none here back to them', () => {
    const w = bare();
    const [a, ...rest] = alive(w);
    for (const p of rest) p['home'] = '';
    a!['home'] = 'Ashulug';
    w.entities['kin'] = [];
    // Even odds a week: gone within the famine's first weeks.
    starveFor(w, 60);
    const [gone] = told(w, 'defy.left');
    expect(gone!.actors).toEqual([a!.id]);
    expect(gone!.data['why']).toContain('Ashulug is where they came from');
  });

  it('ends after its days with food, and all who lived keep the hungry year', () => {
    const w = bare();
    starveFor(w, 3);
    // Scraps for a week do not end it.
    const scraps = layItem(w, { kind: 'turnips', count: 9, x: 5, y: 5, z: 0, made: 0 });
    starveFor(w, def.ends + 1);
    expect(famineNow(w)).toBeDefined();
    removeEntity(w, 'item', scraps);
    layItem(w, { kind: 'turnips', count: 90, x: 5, y: 5, z: 0, made: 0 });
    starveFor(w, def.ends - 1);
    expect(famineNow(w)).toBeDefined();
    starveFor(w, 1);
    expect(famineNow(w)).toBeUndefined();
    expect(told(w, 'famine.over')[0]!.data['died']).toBe('nobody died of it');
    expect(w.entities['hungry']).toEqual([]);
    const kept = w.entities['memory']!.filter((m) => m['memory'] === def.memory);
    expect(kept).toHaveLength(alive(w).length);
  });
});
