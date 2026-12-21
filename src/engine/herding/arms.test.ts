// The fight, part 2 (P8 Slice 2, V-376): arms made by want (q4), armour put on to stand, a bow that
// reaches and uses its arrows, and an outlaw caught raiding (q3): kin never strike, outnumbered
// they drop the goods and run.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { deriveStreamState, RngStream, type EntityRow } from '../core/index.ts';
import { addEntity, removeEntity } from '../entity/index.ts';
import { arrowsHeld, armsHeld, HELD, itemsOf, layItem } from '../goods/index.ts';
import { greenOf } from '../build/index.ts';
import { addMemory } from '../needs/index.ts';
import { castOut } from '../defy/hear.ts';
import { raid } from '../outlaw/live.ts';
import { lookAtLeavers } from '../outlaw/stay.ts';
import { liveCamp } from '../outlaw/tables.ts';
import { outlawSystem } from '../outlaw/system.ts';
import { contextFor } from '../sim/system.ts';
import {
  allLines,
  createSim,
  createWorld,
  defySystem,
  step,
  submitCommand,
  withoutAccidents,
  type WorldState,
} from '../index.ts';
import { armourOf, blowOn } from './index.ts';
import { armedWith } from './courage.ts';

const content = withoutAccidents(game);
const sim = createSim(content);
const DAY = 1440;
const lines = (w: WorldState, type: string) => allLines(w).filter((e) => e.type === type);
const living = (w: WorldState) =>
  (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive');

/** Gives `p` `count` of `kind`, held. */
const hand = (w: WorldState, p: EntityRow, kind: string, count = 1): void => {
  layItem(w, { kind, count, ...HELD, made: 0 }, { owner: p.id, state: 'held' });
};

/** `p` bold (steady) with an axe in hand, and nothing else. */
function boldArmed(w: WorldState, p: EntityRow): void {
  for (const t of (w.entities['trait'] ?? []).filter((r) => r['person'] === p.id))
    removeEntity(w, 'trait', t.id);
  addEntity(w, 'trait', { person: p.id, trait: 'steady' });
  hand(w, p, content.items.find((i) => i.tool?.kind === 'axe')!.id);
}

describe('arms and armour (V-376 q4)', () => {
  /** Deep or grave wounds, and blows turned, in 1,000 blows of `weapon` on `armour`. */
  const blows = (weapon: string, armour: string[]) => {
    const rng = new RngStream({ t: deriveStreamState('fight', 't') }, 't');
    let [deep, turned] = [0, 0];
    for (let i = 0; i < 1000; i += 1) {
      const b = blowOn({ content }, rng, weapon, armour);
      if (!b) turned += 1;
      else if (b.severity !== 'light') deep += 1;
    }
    return { deep, turned };
  };

  it('mail stops a point a leather coat does not, and a shield turns about one blow in three', () => {
    expect(blows('iron-arrows', ['mail-shirt']).deep).toBeLessThan(
      blows('iron-arrows', ['leather-coat']).deep,
    );
    const { turned } = blows('blade', ['round-shield']);
    expect(turned).toBeGreaterThan(250);
    expect(turned).toBeLessThan(420);
  });

  it('puts held armour on only for one who chose to stand', () => {
    const w = createWorld(sim, 'anvil/1');
    const ctx = contextFor(w, sim, outlawSystem);
    const [p] = living(w) as [EntityRow];
    hand(w, p, 'war-helm');
    expect(armourOf(ctx, p.id)).toEqual([]);
    expect(armourOf(ctx, p.id, true)).toEqual(['war-helm']);
  });

  it('fights with a bow only while arrows last', () => {
    const w = createWorld(sim, 'anvil/1');
    const ctx = contextFor(w, sim, outlawSystem);
    const [p] = living(w) as [EntityRow];
    for (const i of itemsOf(w).filter((i) => i['owner'] === p.id)) removeEntity(w, 'item', i.id);
    hand(w, p, 'hunting-bow');
    expect(armedWith(ctx, p)).toBeUndefined();
    hand(w, p, 'bone-arrows', 2);
    expect(armedWith(ctx, p)).toBe('bone-arrows');
  });

  it('a bowyer-fletcher makes a bow for one who stood against the pack, unordered', () => {
    const w = createWorld(sim, 'ledger');
    const [a, b] = living(w) as [EntityRow, EntityRow];
    const ctx = contextFor(w, sim, outlawSystem);
    const green = greenOf(w);
    addEntity(w, 'furniture', {
      ...{ kind: 'bench', x: green.x + 2, y: green.y + 2, z: 0 },
      ...{ facing: 's', quality: 4, maker: 0, owner: 0, made: w.begunEvent, line: 0 },
      ...{ state: 'built', have: 0, work: 0, waited: 0 },
    });
    const stood = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
    addMemory(ctx, a.id, 'stood-together', stood);
    submitCommand(w, {
      tick: w.tick + 1,
      kind: 'setPriority',
      data: { person: b.id, job: 'fletch', level: 1 },
    });
    for (let t = 0; t < 2 * DAY && !armsHeld(w, a.id, 'hunting-bow').length; t += 60)
      step(w, sim, 60);
    const made = lines(w, 'arms.made')[0]!;
    expect(made.causes).toContain(stood);
    expect(String(made.data['made'])).toContain(`a bow for ${a['name'] as string}`);
    expect(armsHeld(w, a.id, 'hunting-bow')).toHaveLength(1);
    // Nobody without a reason is made anything.
    expect(lines(w, 'arms.made').every((e) => e.actors.includes(a.id))).toBe(true);
    expect(arrowsHeld(w, content, a.id)).toBe(0);
  });
});

describe('an outlaw caught raiding (V-376 q3)', () => {
  /** anvil with `a` cast out to the woods (`b` their spouse), the camp hungry, and `seers` bold
   * and armed by the store's food. */
  function raidSeen(seers: (b: EntityRow, c: EntityRow, d: EntityRow) => EntityRow[]) {
    const w = createWorld(sim, 'anvil');
    submitCommand(w, {
      tick: w.tick + 1,
      kind: 'setLaw',
      data: { law: 'punishment', setting: 'away' },
    });
    step(w, sim, 2);
    const ctx = contextFor(w, sim, outlawSystem);
    const defy = contextFor(w, sim, defySystem);
    const [a, b, c, d] = living(w) as [EntityRow, EntityRow, EntityRow, EntityRow];
    for (const p of living(w)) Object.assign(p, { mother: 0, father: 0, partner: 0 });
    Object.assign(a, { partner: b.id });
    b['partner'] = a.id;
    const deed = defy.emit('calendar.day', { data: { day: 1, month: 'x' } });
    castOut(defy, a, [undefined, c], deed, 'took');
    lookAtLeavers(ctx);
    for (let k = 0; k < 24 && a['status'] !== 'outlaw'; k++) step(w, sim, 60);
    const camp = liveCamp(w)!;
    camp['food'] = 0;
    const food = itemsOf(w).find(
      (i) => !i['holder'] && !i['state'] && content.life.eat[i['kind'] as string],
    )!;
    for (const q of living(w)) Object.assign(q, { doing: 'sleep' });
    for (const q of seers(b, c, d)) {
      boldArmed(w, q);
      Object.assign(q, { x: food['x'], y: food['y'], z: food['z'], doing: '' });
    }
    const kind = food['kind'] as string;
    const free = () => itemsOf(w).filter((i) => i['kind'] === kind && !i['holder'] && i['z'] === 0);
    const before = free().reduce((n, i) => n + (i['count'] as number), 0);
    raid(ctx, camp);
    return { w, a, b, c, d, camp, free, before };
  }

  it('outnumbered, the outlaw drops what they took and runs, and the raid is still charged', () => {
    const { w, a, c, d, camp, free, before } = raidSeen((_, c, d) => [c, d]);
    const [fought] = lines(w, 'outlaw.fought');
    expect(fought?.data['told']).toContain(`${c['name'] as string} stood`);
    expect(fought?.data['fight']).toContain('dropped');
    expect(fought?.actors).toEqual(expect.arrayContaining([a.id, c.id, d.id]));
    expect(fought?.causes).toContain(lines(w, 'outlaw.raided')[0]!.id);
    expect(camp['food']).toBe(0);
    // The goods go back on the stacks they came from: all there, one stack of a kind a tile.
    expect(free().reduce((n, i) => n + (i['count'] as number), 0)).toBe(before);
    const tiles = free().map((i) => `${i['x'] as number},${i['y'] as number}`);
    expect(new Set(tiles).size).toBe(tiles.length);
    expect((w.entities['crime'] ?? []).some((r) => r['person'] === a.id)).toBe(true);
  });

  it('kin never strike the outlaw', () => {
    const { w, a, b } = raidSeen((b, c, d) => [b, c, d]);
    const [fought] = lines(w, 'outlaw.fought');
    expect(fought?.data['told']).toContain(
      `${b['name'] as string} would not strike ${a['name'] as string}`,
    );
    expect(fought?.data['told']).not.toContain(`${b['name'] as string} stood`);
  });
});
