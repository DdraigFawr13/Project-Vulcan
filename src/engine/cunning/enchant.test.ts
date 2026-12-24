// P7 Slice 6 part 2 (V-343 q2 and defaults): enchanting. A taught Gifted and the smith enchant a
// free tool of the kind the valley works most at the forge, from a beast part and a rare thing,
// once a season; with no rare thing they dig a stone at an aura spot first. A held enchanted
// tool's cost fires on a grown holder with a line, never on a child; an earth charm never wears.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import {
  addEntity,
  allLines,
  createSim,
  createWorld,
  step,
  submitCommand,
  withoutAccidents,
} from '../index.ts';
import { itemsAt, itemsOf, layItem, layTool, storeOf } from '../goods/index.ts';
import { giftSystem } from '../gift/index.ts';
import { contextFor } from '../sim/system.ts';
import { worked } from '../band/index.ts';
import { charmCosts } from './cost.ts';
import { canEnchant } from './enchant.ts';
import { cunningSystem } from './system.ts';
import { moveItem } from '../entity/index.ts';

const content = withoutAccidents(game);
const sim = createSim(content);
const DAY = 1440;
type World = ReturnType<typeof createWorld>;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);

function stock(w: World, kind: string, count: number) {
  const tile = storeOf(w).find((s) => !itemsAt(w, s['x'] as number, s['y'] as number, 0).length)!;
  return layItem(w, {
    ...{ kind, count, x: tile['x'] as number, y: tile['y'] as number, z: 0 },
    made: w.begunEvent,
  });
}

/** Ledger a day in: founder 0 a taught Gifted of `school`, founder 1 a smith, a forge, a free
 * axe and a week of felling on record. */
function valley(school: string) {
  const w = createWorld(sim, 'ledger');
  step(w, sim, DAY);
  giftSystem.run!(contextFor(w, sim, giftSystem));
  const [p, q] = (w.entities['person'] ?? []).filter((x) => x['status'] === 'alive');
  const g = (w.entities['gift'] ?? []).find((r) => r['person'] === p!.id)!;
  Object.assign(g, { tier: 'gifted', school, power: 5, taught: w.begunEvent });
  for (const r of w.entities['skill'] ?? [])
    if (r['skill'] === 'smithing') r['level'] = r['person'] === q!.id ? 4 : 0;
  const near = storeOf(w)[0]!;
  addEntity(w, 'furniture', {
    ...{ kind: 'forge', x: (near['x'] as number) + 3, y: near['y'] as number, z: 0 },
    ...{ facing: 's', quality: 5, maker: 0, owner: 0, made: w.begunEvent, line: 0 },
    ...{ state: 'built', have: 0, work: 0, waited: 0 },
  });
  const at = { x: near['x'] as number, y: near['y'] as number, z: 0 };
  const axe = layTool(w, content, at, {
    kind: 'axe',
    material: 'bronze',
    quality: 'plain',
    made: 0,
  });
  addEntity(w, 'usage', { person: q!.id, kind: 'axe', minutes: 9000 });
  submitCommand(w, {
    tick: w.tick + 1,
    kind: 'setPriority',
    data: { person: p!.id, job: 'gift', level: 1 },
  });
  return { w, p: p!, q: q!, axe };
}

const runTill = (w: World, type: string, days: number) => {
  for (let t = 0; t < days * DAY && !lines(w, type).length; t += 30) step(w, sim, 30);
  return lines(w, type)[0];
};

describe('enchanting', () => {
  it('enchants the best tool of the most-worked kind from a beast part and silver, once a season', () => {
    const { w, p, q, axe } = valley('earth');
    stock(w, 'bone', 3);
    stock(w, 'silver-ore', 2);
    const made = runTill(w, 'enchant.made', 2)!;
    expect(made.actors).toEqual([p.id, q.id]);
    expect(String(made.data['rare'])).toBe('silver ore');
    expect(String(made.data['part'])).toBe('bone');
    const charm = (w.entities['charm'] ?? [])[0]!;
    expect(charm).toMatchObject({ item: axe.id, caster: p.id, smith: q.id, school: 'earth' });
    expect(charm['line']).toBe(made.id);
    expect(canEnchant(contextFor(w, sim, cunningSystem), p)).toBe(false);
  });

  it('digs a stone at an aura spot when the store has no rare thing', () => {
    const { w, p } = valley('fire');
    stock(w, 'bone', 3);
    expect(w.map.auraSpots.some((s) => s.z === 0)).toBe(true);
    const dug = runTill(w, 'enchant.dug', 2)!;
    expect(dug.actors[0]).toBe(p.id);
    expect(itemsOf(w).some((i) => i['kind'] === 'aura-stone' && i['made'] === dug.id)).toBe(true);
  });

  it("fires a cost on a grown holder with a line, never on a child; earth's never wears", () => {
    const { w, q, axe } = valley('life');
    const line = w.begunEvent;
    addEntity(w, 'charm', {
      ...{ item: axe.id, caster: 0, smith: 0, school: 'life', rare: 'gems', part: 'fat' },
      ...{ line, season: 0, costs: 0, costLine: 0 },
    });
    moveItem(axe, { owner: q.id, state: 'held', x: -1, y: -1 });
    const schools = Object.fromEntries(
      Object.entries(content.cunning.enchant.schools).map(([k, d]) => [k, { ...d, odds: 1 }]),
    );
    const sure = {
      ...content,
      cunning: { ...content.cunning, enchant: { ...content.cunning.enchant, schools } },
    };
    const ctx = { ...contextFor(w, sim, cunningSystem), content: sure };
    q['doing'] = 'work';
    const born = q['born'] as number;
    q['born'] = 1_000_000;
    charmCosts(ctx);
    expect((w.entities['charm'] ?? [])[0]!['costs']).toBe(0);
    q['born'] = born;
    charmCosts(ctx);
    const c = (w.entities['charm'] ?? [])[0]!;
    expect(c['costs']).toBe(1);
    const hurt = allLines(w).find((e) => e.id === c['costLine'])!;
    expect(hurt.type).toBe('health.hurt');
    expect(hurt.causes).toContain(line);
    // An earth charm: work wears it not at all.
    c['school'] = 'earth';
    const wear = axe['wear'];
    q['job'] = 'fell';
    worked(contextFor(w, sim, cunningSystem), q, 'fell');
    expect(axe['wear']).toBe(wear);
  });
});
