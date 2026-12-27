// A fight of rounds from minute to minute (P8 Slice 10, V-440 q2): a round a call, those who stand
// held to it, someone who comes up later joining, and a save made mid-fight going on as it would.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import { tablesProblem } from '../entity/index.ts';
import { house } from '../build/testhouse.ts';
import { danger } from '../care/index.ts';
import { contextFor } from '../sim/system.ts';
import { needOf } from '../needs/index.ts';
import { sendHome } from '../raid/come.ts';
import { fightRaiders } from './raiders.ts';
import { fightScene } from './look.ts';
import { boutsOf, castsShown, inBout } from './rounds.ts';
import { stage, type Stage } from './testbout.ts';

const staged = (more: Partial<Stage> = {}) =>
  stage({ content, context: contextFor, stand: 3, raiders: 4, strike: 0, ...more });

describe('a fight of rounds', () => {
  it('takes a minute a round, holding those who stand till it is told', () => {
    const s = staged({ raiders: 9, stand: 2 });
    const [p, q] = [s.folk[0]!, s.folk[1]!];
    let rounds = 0;
    while (s.round().ended === 'on') {
      expect(boutsOf(s.w)).toHaveLength(1);
      expect(boutsOf(s.w)[0]!['round']).toBe(rounds);
      expect([inBout(s.w, p.id), inBout(s.w, q.id)]).toEqual([true, true]);
      p['doing'] = 'work';
      expect(danger(s.ctx, p)).toBe(true);
      expect(s.w.log.some((e) => e.type === 'raid.fought')).toBe(false);
      rounds += 1;
    }
    expect(rounds).toBeGreaterThan(1);
    expect(boutsOf(s.w)).toHaveLength(0);
    expect(s.w.log.filter((e) => e.type === 'raid.fought')).toHaveLength(1);
    expect(q['doing']).toBe('');
  });

  it('goes on after a save as it would have, magic and all', () => {
    // One of their kin struck down, the Gifted reaches past their strength; the harm waits for the
    // fight's line, and of thirteen an odd one may stay to be fought meanwhile.
    const losing = (skip: number) => {
      const s = staged({
        ...{ school: 'earth', spells: 'earth_grip', seen: true },
        ...{ stand: 5, raiders: 13, strike: 20 },
      });
      const h = house(s.w, s.content, 0, 0, 'wall-stone');
      Object.assign(s.p, { x: (h['x'] as number) + 1, y: (h['y'] as number) + 1 });
      for (const q of s.folk.slice(1)) q['mother'] = s.p.id;
      for (let i = 0; i < skip; i += 1) s.ctx.rng().int(100);
      return s;
    };
    let waited = 0;
    for (let skip = 0; skip < 4; skip += 1) {
      const [whole, saved] = [losing(skip), losing(skip)];
      const got = saved.fight(undefined, () => {
        const bout = [...boutsOf(saved.w)];
        expect(tablesProblem({ ...saved.w, entities: { bout } }, saved.sim.tables)).toBeUndefined();
        saved.w.entities = JSON.parse(JSON.stringify(saved.w.entities));
        if (String(boutsOf(saved.w)[0]!['data']).includes('"does":"wall"')) waited += 1;
      });
      expect(got.text).toBe(whole.fight().text);
      // Every blow of every round left its wound, and a gift let loose did its harm and was seen.
      const told = (words: RegExp) => got.text.match(words)?.length ?? 0;
      expect(saved.w.entities['wound']).toHaveLength(told(/R\d+ struck/g));
      const down = saved.w.entities['plan']!.filter((x) => x['state'] !== 'built');
      expect(down).toHaveLength(told(/a wall cracked/g));
      const g = saved.w.entities['gift']!.find((x) => x.id === saved.g.id)!;
      expect(g['castLine']).toBe(got.line);
      for (const t of ['wound', 'gift', 'plan', 'raider', 'fight'])
        expect(saved.w.entities[t]).toEqual(whole.w.entities[t]);
    }
    expect(waited).toBeGreaterThan(0);
  });

  it('leaves one struck down where they lie until it is told, though the hour turns', () => {
    const s = staged({ raiders: 9, strike: 0 });
    s.round();
    s.raiders[0]!['state'] = 'down';
    sendHome(s.ctx);
    expect(s.raiders[0]!['state']).toBe('down');
  });

  it('has nobody stand in two fights at once', () => {
    const s = staged({ raiders: 9 });
    s.round();
    const [first] = boutsOf(s.w)[0]!['sides'] as number[];
    const others = s.raiders.map((r) => ({ ...r, id: r.id + 1000 }));
    s.w.entities['raider']!.push(...others);
    const side = { neighbour: 'x', raiders: others, weapon: 'spear', strike: 0, at: s.at };
    const seers = s.folk.filter((q) => q.id === first);
    expect(fightRaiders(s.ctx, s.ctx.rng(), { ...side, cause: 0 }, seers).ended).toBe('none');
  });

  it('lets one who comes up after it began stand too, and be told of', () => {
    const s = staged({ raiders: 9 });
    const late = s.folk[2]!;
    expect(s.round(s.folk.slice(0, 2)).ended).toBe('on');
    expect(inBout(s.w, late.id)).toBe(false);
    const out = s.round();
    expect(out.ended === 'on' ? inBout(s.w, late.id) : true).toBe(true);
    s.fight();
    const line = s.w.log.find((e) => e.type === 'raid.fought')!;
    expect(line.data['told']).toContain(late['name']);
    expect(line.actors).toContain(late.id);
  });

  it('shows the map who came but will not strike, and foes nobody faces', () => {
    const s = staged({ raiders: 9, stand: 3 });
    s.round(s.folk.slice(0, 2));
    // The third saw it and would not strike; one raider is far off, loading a cart.
    const bout = boutsOf(s.w)[0]!;
    const kept = JSON.parse(bout['data'] as string) as { seers: number[] };
    bout['data'] = JSON.stringify({ ...kept, seers: [...kept.seers, s.folk[2]!.id] });
    for (const p of s.folk) p['doing'] = 'stand';
    const far = s.raiders[8]!;
    far['x'] = (far['x'] as number) + 40;
    const scene = fightScene(s.w, s.content)!;
    expect(scene.stand.map((p) => p.id)).toEqual(s.folk.slice(0, 2).map((p) => p.id));
    expect(scene.aside.map((p) => p.id)).toEqual([s.folk[2]!.id]);
    expect(scene.about.map((r) => r.id)).toEqual([far.id]);
    expect(scene.foes.map((r) => r.id)).not.toContain(far.id);
  });

  it('shows the spells of the last round only, each at the foe it was cast at', () => {
    const s = staged({ school: 'fire', spells: 'flame_lash', seen: true, raiders: 9 });
    // The first call sets them face to face.
    expect(s.round().ended).toBe('on');
    expect(castsShown(s.w)).toEqual([]);
    expect(s.round().ended).toBe('on');
    const [c] = castsShown(s.w);
    expect(c).toMatchObject({ p: s.p.id, spell: 'flame_lash' });
    expect(s.raiders.map((r) => r.id)).toContain(c!.on);
    // Out of rest they cast no more: the round after shows none.
    needOf(s.w, s.p.id, 'rest')!['value'] = 0;
    if (s.round().ended === 'on') expect(castsShown(s.w)).toEqual([]);
    else throw new Error('the fight was over before the round after');
  });
});
