// P8 Slice 1 (PHASE_8.md, V-375): the four everyday spells answer their need and cite it; rain
// wets what lies out and two dry days dry it; wet wood burns shorter; a mind turned is feared by
// all who see it; a child casts only their first spell.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { addEntity, allLines, createSim, createWorld, step, withoutAccidents } from '../index.ts';
import { itemsOf, layItem, storeOf } from '../goods/index.ts';
import { keepSystem, wetMinutes } from '../keep/index.ts';
import { addMemory, heldMemoriesOf } from '../needs/index.ts';
import { contextFor } from '../sim/system.ts';
import { castHour } from './cast.ts';
import { overcast } from './overcast.ts';
import { giftSystem } from './system.ts';
import { giftOf } from './tables.ts';

const content = withoutAccidents(game);
const sim = createSim(content);
const DAY = 1440;
type World = ReturnType<typeof createWorld>;
const casts = (w: World) => allLines(w).filter((e) => e.type === 'gift.cast');
const FIRST = { water: 'read_rain', air: 'read_sky', life: 'soothe', mind: 'calm' };
const DAILY = {
  water: 'keep_fresh',
  air: 'drying_wind',
  life: 'green_hand',
  mind: 'settle_quarrel',
};

/** Ledger an hour in, at noon of day 2; founder `k` made a taught Gifted of `school`, awake at
 * the home store's first tile. */
function at(school: keyof typeof FIRST, k = 0) {
  const w = createWorld(sim, 'ledger');
  step(w, sim, DAY + 12 * 60);
  const ctx = contextFor(w, sim, giftSystem);
  const p = (w.entities['person'] ?? [])[k]!;
  const s = storeOf(w)[0]!;
  Object.assign(p, { x: s['x'], y: s['y'], z: 0, doing: 'idle', path: [] });
  const g = giftOf(w, p.id)!;
  Object.assign(g, { tier: 'gifted', school, power: 4, taught: w.begunEvent });
  Object.assign(g, { spells: `${FIRST[school]}|${DAILY[school]}`, castDay: -1, uses: '' });
  w.systems['weather']!['wet'] = 0;
  return { w, ctx, p, g, s };
}

const keepDay = (w: World, wet: number) => {
  w.systems['weather']!['wet'] = wet;
  w.tick = (Math.floor(w.tick / DAY) + 1) * DAY;
  keepSystem.run!(contextFor(w, sim, keepSystem));
};

describe('everyday spells', () => {
  it('keeps the store fresh till dawn, once a day, naming the store', () => {
    const { w, ctx, g } = at('water');
    castHour(ctx, overcast);
    const [line] = casts(w);
    expect(line!.data['spell']).toBe('keep it fresh');
    expect(String(line!.data['what'])).toContain('the store');
    expect(line!.causes.length).toBeGreaterThan(0);
    expect(w.systems['keep']!['fresh:0']).toBeGreaterThan(w.tick);
    w.tick += 60;
    castHour(ctx, overcast);
    expect(g['casts']).toBe(1);
  });

  it('wets wool and logs lying out on a rain day, dries them in two dry days; drying wind at once', () => {
    const { w, ctx, s } = at('air');
    const wool = layItem(w, {
      kind: 'wool',
      count: 20,
      x: s['x'] as number,
      y: s['y'] as number,
      z: 0,
      made: 0,
    });
    const row = () => itemsOf(w).find((i) => i.id === wool)!;
    keepDay(w, 1);
    expect(row()['wet']).toBe(content.work.keep.wet.days);
    const wetted = allLines(w).find((e) => e.type === 'keep.wetted')!;
    expect(String(wetted.data['what'])).toContain('wool');
    keepDay(w, 0);
    expect(row()['wet']).toBe(1);
    // One more dry day of a pile drying by itself: no wind cast on it.
    for (const i of itemsOf(w)) if (i.id !== wool) i['wet'] = 0;
    w.tick += 12 * 60;
    castHour(ctx, overcast);
    expect(casts(w)).toHaveLength(0);
    keepDay(w, 0);
    expect(row()['wet']).toBe(0);
    // Wet again, then a dry noon: drying wind dries it, citing the rain.
    keepDay(w, 1);
    const wetAgain = allLines(w)
      .filter((e) => e.type === 'keep.wetted')
      .at(-1)!;
    for (const i of itemsOf(w)) if (i.id !== wool) i['wet'] = 0;
    w.systems['weather']!['wet'] = 0;
    w.tick += 12 * 60;
    castHour(ctx, overcast);
    const [line] = casts(w);
    expect(line!.data['spell']).toBe('drying wind');
    expect(line!.causes).toContain(wetAgain.id);
    expect(row()['wet']).toBe(0);
    // Wet wood gives burn per cent of its minutes.
    expect(wetMinutes(content, 60, 1)).toBe((60 * content.work.keep.wet.burn) / 100);
    expect(wetMinutes(content, 60, 0)).toBe(60);
  });

  it('greens a sown field near the caster a day ahead', () => {
    const { w, ctx, p } = at('life');
    const i = (p['y'] as number) * w.map.width + (p['x'] as number) + 2;
    const crop = content.buildings.field.crops[0]!.id;
    const sown = w.tick - DAY;
    const id = addEntity(w, 'field', {
      crop,
      state: 'sown',
      tiles: [i],
      done: [],
      sown,
      at: i,
      last: 0,
    });
    castHour(ctx, overcast);
    const f = (w.entities['field'] ?? []).find((x) => x.id === id)!;
    expect(f['sown']).toBe(sown - DAY);
    expect(casts(w)[0]!.data['spell']).toBe('green hand');
  });

  it('settles a grudge against the living, and all who see it fear meddling', () => {
    const { w, ctx, p } = at('mind');
    const [q, r] = (w.entities['person'] ?? []).filter((x) => x.id !== p.id);
    Object.assign(q!, { x: p['x'], y: p['y'], z: 0, doing: 'idle' });
    addMemory(ctx, q!.id, 'insulted', w.begunEvent, r!.id);
    const m = heldMemoriesOf(w, q!.id).find((x) => x['memory'] === 'insulted')!;
    const left = (m['until'] as number) - w.tick;
    castHour(ctx, overcast);
    const [line] = casts(w);
    expect(line!.data['spell']).toBe('settle a quarrel');
    expect(String(line!.data['what'])).toContain(r!['name'] as string);
    expect((m['until'] as number) - w.tick).toBe(Math.floor(left / 2));
    const feared = heldMemoriesOf(w, q!.id).find(
      (x) => x['memory'] === content.gift.cast.daily.meddle,
    );
    expect(feared?.['about']).toBe(p.id);
  });

  it("never casts a child's everyday spell (only their first)", () => {
    const { ctx, p, g } = at('water');
    // Born years later than they were: a child (cast.test.ts does the same).
    p['born'] = (p['born'] as number) + 40;
    castHour(ctx, overcast);
    expect(g['casts']).toBe(0);
  });
});
