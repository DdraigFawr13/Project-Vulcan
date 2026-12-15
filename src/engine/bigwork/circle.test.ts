// P7 Slice 7 done-when (V-354): a stone circle stands only by an aura spot. Also: it is offered
// only once a taught Gifted lives in the valley and never under Drive out; the Gifted speak for
// it; finished, a Gifted beside it casts at `circle.rest` per cent of the rest.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import { allLines, createSim, createWorld, grown, TICKS_PER_DAY } from '../index.ts';
import { addEntity, circleNear } from '../entity/index.ts';
import { giftSystem } from '../gift/system.ts';
import { giftOf } from '../gift/tables.ts';
import { spend } from '../gift/cast.ts';
import { needOf } from '../needs/index.ts';
import { contextFor } from '../sim/system.ts';
import { bigworkSystem } from './system.ts';

const sim = createSim(content);
type World = ReturnType<typeof createWorld>;
const C = content.works.circle;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const circleOf = (w: World) => (w.entities['bigwork'] ?? []).find((x) => x['kind'] === 'circle');

/** Anvil after a fed winter, a moot held with every grown-up; the first made a taught Gifted of
 * water, and the Strange ways law at `ways`. */
function valley(ways = 'welcome') {
  const w = createWorld(sim, 'anvil');
  giftSystem.run!(contextFor(w, sim, giftSystem));
  const ctx = contextFor(w, sim, bigworkSystem);
  const line = w.begunEvent;
  addEntity(w, 'cause', { cause: 'fedWinter', by: 8, text: 'fed', line, until: 1e9 });
  addEntity(w, 'law', { law: 'strange-ways', setting: ways, line, changed: w.tick });
  const there = (w.entities['person'] ?? []).filter((p) => grown(w, content, p)).map((p) => p.id);
  addEntity(w, 'moot', { kind: 'moot', state: 'held', there, outside: [], line });
  // The land round every surface aura spot scouted.
  for (const s of w.map.auraSpots.filter((a) => a.z === 0))
    for (let dy = -15; dy <= 15; dy++)
      for (let dx = -15; dx <= 15; dx++) {
        const [x, y] = [s.x + dx, s.y + dy];
        if (x >= 0 && y >= 0 && x < w.map.width && y < w.map.height)
          w.map.known[y * w.map.width + x] = 1;
      }
  const p = (w.entities['person'] ?? []).find((q) => q.id === there[0])!;
  const g = giftOf(w, p.id)!;
  Object.assign(g, {
    tier: 'gifted',
    school: 'water',
    power: 5,
    taught: line,
    spells: 'read_rain',
  });
  return { w, ctx, p, g };
}

describe('the stone circle', () => {
  it('is chosen for the Gifted, and sited only beside an aura spot on dry ground', () => {
    const { w, ctx, p } = valley();
    bigworkSystem.run!(ctx);
    const [chosen] = lines(w, 'bigwork.chosen');
    expect(circleOf(w)).toBeDefined();
    expect(chosen!.data['voices']).toContain(p['name'] as string);
    expect(chosen!.data['cause']).toContain(`Gifted ${p['name'] as string}`);
    bigworkSystem.run!(ctx);
    const c = circleOf(w)!;
    expect(c['state']).toBe('building');
    expect(lines(w, 'bigwork.sited')[0]!.data['by']).toMatch(/aura spot/);
    // Every tile of it within `near` of a surface aura spot, none of it water.
    const map = w.map;
    const [cx, cy, cw, ch] = (['x', 'y', 'w', 'h'] as const).map((k) => c[k] as number);
    const spot = map.auraSpots.find((s) => {
      if (s.z !== 0) return false;
      const dx = Math.max(cx! - s.x, 0, s.x - (cx! + cw! - 1));
      const dy = Math.max(cy! - s.y, 0, s.y - (cy! + ch! - 1));
      return Math.max(dx, dy) <= C.near;
    });
    expect(spot).toBeDefined();
    for (let y = c['y'] as number; y < (c['y'] as number) + (c['h'] as number); y++)
      for (let x = c['x'] as number; x < (c['x'] as number) + (c['w'] as number); x++)
        expect(map.water[y * map.width + x]).toBe(0);
  });

  it('is never offered under Drive out, nor with no taught Gifted', () => {
    const drive = valley('drive');
    bigworkSystem.run!(drive.ctx);
    expect(circleOf(drive.w)).toBeUndefined();
    const none = valley();
    none.g['taught'] = 0;
    for (let d = 0; d < 3; d++) {
      none.w.tick += TICKS_PER_DAY;
      bigworkSystem.run!(none.ctx);
    }
    expect(circleOf(none.w)).toBeUndefined();
  });

  it('finished, a cast beside it costs less rest; away from it the full rest', () => {
    const { w, ctx, p, g } = valley();
    bigworkSystem.run!(ctx);
    bigworkSystem.run!(ctx);
    const c = circleOf(w)!;
    c['state'] = 'done';
    const rest = needOf(w, p.id, 'rest')!;
    const gctx = contextFor(w, sim, giftSystem);
    Object.assign(p, { x: c['x'] as number, y: c['y'] as number, z: 0 });
    expect(circleNear(w, content, { x: c['x'] as number, y: c['y'] as number, z: 0 })).toBe(c);
    rest['value'] = 8000;
    spend(gctx, g, p, 'read_rain', 1);
    const near = 8000 - (rest['value'] as number);
    Object.assign(p, { x: (c['x'] as number) + C.near + 20, y: c['y'] });
    rest['value'] = 8000;
    spend(gctx, g, p, 'read_rain', 1);
    const away = 8000 - (rest['value'] as number);
    expect(away).toBe(content.gift.cast.rest);
    expect(near).toBe(Math.floor((content.gift.cast.rest * C.rest) / 100));
  });
});
