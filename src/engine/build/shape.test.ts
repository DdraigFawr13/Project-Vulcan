// 6F Slice 5 (V-292 q3, q4): a wet run washes soil off a sloping field, citing the spell; a washed
// field wants terraces, citing the washing; terraced, it never washes; no stone, a line says so.
// When no ground fits a house, a rough plot inside the ring is levelled instead of widening it,
// citing the no-ground line, once; under Leave it be, a line names the law.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import { allLines, buildSystem, createSim, createWorld, step, type WorldState } from '../index.ts';
import { contextFor } from '../sim/system.ts';
import { fieldsOf } from './fields.ts';
import { levelInstead, levelsOf, tendLevels } from './level.ts';
import { plansOf } from './plans.ts';
import { crowded, groundOf, tileFit } from './site.ts';
import { riseOf, shapeFields, terracesOf } from './terrace.ts';

const DAY = 1440;
const sim = createSim(content);
const lines = (w: WorldState, type: string) => allLines(w).filter((e) => e.type === type);
const setLaw = (w: WorldState, setting: string) =>
  ((w.entities['law'] ?? []).find((r) => r['law'] === 'land')!['setting'] = setting);

/** A day-old world whose first field rises 8 m a step, on the third day of a wet run. */
function steep(seed = 'ledger') {
  const w = createWorld(sim, seed);
  step(w, sim, DAY);
  const f = fieldsOf(w)[0]!;
  for (const i of f['tiles'] as number[])
    w.map.elevation[i] = 500 + 8 * ((i % w.map.width) + Math.floor(i / w.map.width));
  const weather = w.systems['weather']!;
  weather['wetRun'] = content.seasons.shape.wash.days;
  return { w, f, spell: weather['spell']!, ctx: contextFor(w, sim, buildSystem) };
}

describe('washed fields and terraces', () => {
  it('washes a sloping field in a wet run, citing the spell, and wants terraces', () => {
    const { w, f, spell, ctx } = steep();
    expect(riseOf(w, f)).toBeGreaterThanOrEqual(content.seasons.shape.wash.rise);
    setLaw(w, 'gentle');
    const before = (f['tiles'] as number[]).map((i) => w.map.fertility[i]!);
    shapeFields(ctx);
    const [washed] = lines(w, 'field.washed');
    expect(washed!.causes).toContain(spell);
    const soil = content.seasons.shape.wash.soil;
    (f['tiles'] as number[]).forEach((i, k) =>
      expect(w.map.fertility[i]).toBe(Math.max(0, before[k]! - soil)),
    );
    const [want] = lines(w, 'build.terraceWanted');
    expect(want!.causes).toContain(washed!.id);
    const parts = plansOf(w).filter((p) => p['line'] === want!.id);
    expect(parts).toHaveLength((f['tiles'] as number[]).length);
    // Built, the field is terraced and never washes again.
    for (const p of parts) Object.assign(p, { state: 'built', done: want!.id });
    w.systems['weather']!['wetRun'] = 0;
    w.tick += DAY;
    shapeFields(ctx);
    expect(f['terraced']).toBe(lines(w, 'build.terraced')[0]!.id);
    w.systems['weather']!['wetRun'] = content.seasons.shape.wash.days;
    w.tick += DAY;
    shapeFields(ctx);
    expect(lines(w, 'field.washed')).toHaveLength(1);
  });

  it('washes no flat field', () => {
    const { w, f, ctx } = steep();
    for (const i of f['tiles'] as number[]) w.map.elevation[i] = 500;
    shapeFields(ctx);
    expect(lines(w, 'field.washed')).toHaveLength(0);
  });

  it('builds no terraces under Leave it be, with a line naming the law', () => {
    const { w, ctx } = steep();
    setLaw(w, 'leave');
    shapeFields(ctx);
    expect(terracesOf(w)).toEqual([]);
    expect(lines(w, 'build.terraceLeft')[0]!.data['days']).toBe('to leave the land be');
  });

  it('says the terraces wait when no stone is held', () => {
    const { w, ctx } = steep();
    setLaw(w, 'gentle');
    w.entities['item'] = (w.entities['item'] ?? []).filter((i) => i['kind'] !== 'stone');
    shapeFields(ctx);
    const [waits] = lines(w, 'build.terraceWaits');
    expect(waits!.data['held']).toBe(0);
    expect(waits!.causes).toContain(lines(w, 'build.terraceWanted')[0]!.id);
  });
});

/** A day-old world with a boulder set in an open plot near the green, and a no-ground line. */
function rough(setting: string) {
  const w = createWorld(sim, 'ledger');
  step(w, sim, DAY);
  setLaw(w, setting);
  const ctx = contextFor(w, sim, buildSystem);
  const boulder = content.features.findIndex((f) => f.kind === 'boulder') + 1;
  const ground = groundOf(w);
  const g = { x: w.map.startX, y: w.map.startY };
  for (let k = 0; k < 24 * 24; k += 1) {
    const r = { x: g.x - 12 + (k % 24), y: g.y - 12 + Math.floor(k / 24), w: 4, h: 4 };
    if (Math.abs(r.x - g.x) < 3 && Math.abs(r.y - g.y) < 3) continue;
    const ok = Array.from({ length: 16 }, (_, k) => [r.x + (k % 4), r.y + (k >> 2)] as const);
    if (crowded(w, ground, r, []) || ok.some(([x, y]) => tileFit(w, content, x, y) !== 'ok'))
      continue;
    w.map.features[(r.y + 1) * w.map.width + r.x + 1] = boulder;
    const cause = ctx.emit('build.noGround', { causes: [] });
    return { w, ctx, cause };
  }
  throw new Error('no open plot near the green');
}

describe('levelled plots', () => {
  it('levels a rough plot instead of widening the ring, citing the no-ground line, once', () => {
    const { w, ctx, cause } = rough('gentle');
    expect(levelInstead(ctx, cause)).toBe(true);
    const [l] = levelsOf(w);
    const [want] = lines(w, 'build.levelWanted');
    expect(want!.causes).toContain(cause);
    const parts = plansOf(w).filter((p) => p['line'] === want!.id);
    expect(parts.length).toBe((l!['w'] as number) * (l!['h'] as number));
    expect(levelInstead(ctx, cause)).toBe(true); // waits while the work stands
    for (const p of parts) {
      Object.assign(p, { state: 'built', done: want!.id });
      w.map.built[(p['y'] as number) * w.map.width + (p['x'] as number)] = 1;
      w.map.features[(p['y'] as number) * w.map.width + (p['x'] as number)] = 0;
    }
    tendLevels(ctx);
    const [done] = lines(w, 'build.plotLevelled');
    expect(done!.causes).toContain(want!.id);
    const at = parts.map((p) => (p['y'] as number) * w.map.width + (p['x'] as number));
    expect(plansOf(w).filter((p) => p['line'] === want!.id)).toEqual([]);
    expect(new Set(at.map((i) => w.map.elevation[i])).size).toBe(1);
    for (const i of at) {
      expect(w.map.built[i]).toBe(0);
      expect(w.map.tileCauses[i]).toBe(done!.id);
      expect(tileFit(w, content, i % w.map.width, Math.floor(i / w.map.width))).not.toBe('no');
    }
    // The boulders' stone lies where they stood.
    const stone = (w.entities['item'] ?? []).filter((i) => i['made'] === done!.id);
    expect(stone.length).toBe((l!['rocks'] as number[]).length);
    // Once each time: the same no-ground line widens the ring next.
    expect(levelInstead(ctx, cause)).toBe(false);
  });

  it('levels nothing under Leave it be, with a line naming the law', () => {
    const { w, ctx, cause } = rough('leave');
    expect(levelInstead(ctx, cause)).toBe(false);
    expect(levelsOf(w)).toEqual([]);
    expect(lines(w, 'build.levelLeft')[0]!.data['days']).toBe('to leave the land be');
  });
});
