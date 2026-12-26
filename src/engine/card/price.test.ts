// Harder choices (V-429, V-430): every kind of card has two acts or states a price; an act costs what
// the valley's numbers say today; half may be given of a countable good only; a law says who would go
// along with it by name up to three; and a dark path, a trouble and an asker each get their own act.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  cardSystem,
  createSim,
  createWorld,
  itemsOf,
  layItem,
  restOf,
  type EntityRow,
} from '../index.ts';
import { addAsk, type NewAsk } from '../asks/index.ts';
import { fitForArms } from '../defence/index.ts';
import { foodDays } from '../goods/index.ts';
import { decree, settingOf, weigh } from '../law/index.ts';
import { contextFor } from '../sim/system.ts';
import { wordsOf } from './plates.ts';
import { whoWould } from './price.ts';

type World = ReturnType<typeof createWorld>;
const people = (w: World) => w.entities['person']!.filter((p) => p['status'] === 'alive');

function valley() {
  const sim = createSim(content);
  const w = createWorld(sim, 'anvil');
  return { w, ctx: contextFor(w, sim, cardSystem) };
}
type Valley = ReturnType<typeof valley>;

/** The card of `kind` for `type`'s line, whatever the limits: its plates by id. */
function card({ w }: Valley, kind: string, line: number) {
  const def = content.cards.kinds.find((k) => k.id === kind)!;
  const words = wordsOf(
    w,
    content,
    def,
    w.log.find((e) => e.id === line)!,
  );
  const plates = Object.fromEntries(words.plates.map((p) => [p.id, p]));
  for (const p of words.plates)
    expect(`${p.name} ${p.cost}`).not.toMatch(/[{}]|undefined|NaN| {2}/);
  return { ...words, ids: words.plates.map((p) => p.id), by: plates };
}

const law = ({ w, ctx }: Valley, id: string, to: string) => decree(ctx, id, to, w.begunEvent);

/** An ask of `source`, and the card its line raises. */
function asks(v: Valley, type: string, ask: Partial<NewAsk>, data = {}) {
  const words = {
    ...{ name: 'Ann', place: 'Dunholt', words: 'x', what: 'x', days: '84' },
    ...{
      reeve: 'x',
      lord: 'x',
      noun: 'x',
      due: 'x',
      count: '1',
      priest: 'x',
      title: 'x',
      faith: 'x',
    },
    ...data,
  };
  const line = v.ctx.emit(type, { actors: [people(v.w)[0]!.id], data: words });
  addAsk(v.ctx, {
    ...{ source: 'neighbour', asker: 'Dunholt', what: 'x', count: 1, cite: line, line, due: 0 },
    ...ask,
  });
  return line;
}

const only = (v: Valley, kind: string, count: number) => {
  v.w.entities['item'] = itemsOf(v.w).filter((i) => i['kind'] !== kind);
  if (count) layItem(v.w, { kind, count, ...restOf(v.w, content), made: v.w.begunEvent });
};

describe('what a card offers', () => {
  it('is two acts, or one with its price, for every kind', () => {
    for (const k of content.cards.kinds) {
      const acts = k.plates.filter((p) => p.lever);
      const costs = acts.flatMap((p) => [p.cost, ...Object.values(p.for ?? {})]);
      if (acts.length < 2)
        for (const c of costs) expect(c, k.id).toMatch(/\{(price|who|have|level|others)\}/);
      expect(k.plates.at(-1), k.id).toMatchObject({ id: 'none' });
      // No more than two acts on any one card.
      const cases = new Set(acts.flatMap((p) => p.cases ?? []));
      for (const c of [...cases, '']) {
        const shown = acts.filter((p) => !p.cases || p.cases.includes(c));
        // A card with a plate for every setting of its law never shows the one in force.
        const settings = content.laws.laws.find((l) => l.id === shown[0]?.law)?.settings ?? [];
        const all = settings.length && settings.every((s) => shown.some((p) => p.to === s.id));
        expect(shown.length - (all ? 1 : 0), k.id + c).toBeLessThanOrEqual(2);
      }
    }
  });

  it('of a village is all or half of what it asks, each at its price', () => {
    const v = valley();
    only(v, 'firewood', 22);
    const want = { what: '15 firewood', good: 'firewood', count: 15, kind: 'firewood' };
    const { ids, by } = card(v, 'village', asks(v, 'neighbour.asked', want));
    expect(ids).toEqual(['take', 'half', 'none']);
    expect(by['take']!.cost).toContain('15 of the 22 we hold');
    expect(by['half']!.cost).toContain('8 of the 22 we hold');
    expect(by['half']!.command).toMatchObject({ kind: 'takeAsk', data: { half: 1 } });
    expect(by['none']!.cost).toMatch(/^We keep all 22\. .*ask nothing for a year\.$/);
    only(v, 'firewood', 0);
    const line = asks(v, 'neighbour.asked', { ...want, kind: 'herbs' });
    const bare = card(v, 'village', line);
    expect(bare.by['take']!.cost).toContain('we hold none');
    expect(bare.by['none']!.cost).toMatch(/come to our gate/);
  });

  it('of a village that wants one thing or a made one is no half', () => {
    const v = valley();
    const axe = { what: 'an axe', tool: 'axe', kind: 'axe' };
    expect(card(v, 'village', asks(v, 'neighbour.asked', axe)).ids).toEqual(['take', 'none']);
    const cask = { what: 'a cask', good: 'barrel', kind: 'cask' };
    expect(card(v, 'village', asks(v, 'neighbour.asked', cask)).ids).toEqual(['take', 'none']);
  });

  it('tells food in the days of eating it leaves, a guest too', () => {
    const v = valley();
    const { food, days } = foodDays(v.w, content, people(v.w).length);
    const give = Math.ceil(food / 5);
    const want = { what: 'a fifth of your food', good: 'food', count: give, kind: 'food' };
    const { by } = card(v, 'village', asks(v, 'neighbour.asked', want));
    const left = Math.floor((days * (food - give)) / food);
    expect(by['take']!.cost).toContain(`days of eating go from ${days} to ${left}`);
    const bed = asks(
      v,
      'guest.asked',
      { source: 'guest', good: 'guest' },
      { names: 'Wyn', s: 's' },
    );
    const with1 = foodDays(v.w, content, people(v.w).length + 1).days;
    expect(card(v, 'turned', bed).by['take']!.cost).toContain(
      `days of eating go from ${days} to ${with1}`,
    );
  });

  it('of the lord is to defy him, of the shrine half, of a master neither', () => {
    const v = valley();
    law(v, 'lord', 'grudging');
    const candles = { what: 'twenty candles', good: 'candles', count: 20 };
    const from = (source: string, type: string, ask = {}) =>
      card(v, 'ask', asks(v, type, { ...candles, source, ...ask })).ids;
    expect(from('lord', 'lord.asked')).toEqual(['take', 'defy', 'none']);
    expect(from('faith', 'faith.asked')).toEqual(['take', 'half', 'none']);
    const bed = { good: 'guest', count: 1 };
    expect(from('wanderer', 'master.asked', bed)).toEqual(['take', 'none']);
    law(v, 'lord', 'defiant');
    expect(from('lord', 'lord.asked')).toEqual(['take', 'none']);
  });

  it('says who would keep arms, by name up to three, then by count, and only of those fit to', () => {
    const v = valley();
    const willing = content.laws.laws.find((l) => l.id === 'militia')!.settings[1]!;
    // Only the willing keep arms under The willing: a grumbler does not.
    const yes = () =>
      people(v.w)
        .filter((p) => fitForArms(v.w, content, p))
        .filter((p) => weigh(v.w, content, p.id, willing).answer === 'obeys')
        .map((p) => p['name'] as string);
    const said = () => whoWould(v.w, content, 'militia', 'willing');
    /** The first `n` of the grown are for it by nature, the rest against. */
    const all = people(v.w).filter((p) => fitForArms(v.w, content, p));
    const lean = (n: number) => {
      v.w.entities['trait'] = [];
      all.forEach((p, k) => {
        for (const trait of k < n ? ['hot-tempered', 'hardy', 'steady'] : ['melancholic'])
          addEntity(v.w, 'trait', { person: p.id, trait });
      });
    };
    lean(4);
    expect([all.length > 4, yes().length]).toEqual([true, 4]);
    expect(said()).toMatch(/^By our guess four would keep arms; /);
    lean(3);
    expect(yes()).toEqual(all.slice(0, 3).map((p) => p['name'] as string));
    for (const name of yes()) expect(said().split(';')[0]).toContain(name);
    const hurt = all[0]!;
    expect(said()).toContain(hurt['name'] as string);
    addEntity(v.w, 'ill', {
      ...{ person: hurt.id, ill: 'flux', state: 'sick', line: v.w.begunEvent, how: 'test' },
      ...{ caught: 0, shows: 0, ends: 1e9, crisis: 0, grave: 0, cause: v.w.begunEvent },
    });
    expect(said()).not.toContain(hurt['name'] as string);
  });

  it('names nobody for a law that is answered only when a case splits the valley, or its start', () => {
    const { w } = valley();
    expect(whoWould(w, content, 'strangers', 'closed')).toBe('');
    expect(whoWould(w, content, 'feasts', 'customary')).toBe('');
    expect(whoWould(w, content, 'feasts', 'few')).toMatch(/^By our guess /);
  });

  it('counts the cups in the casks for ale', () => {
    const v = valley();
    const at = { x: 1, y: 1, z: 0, line: v.w.begunEvent };
    const piece = addEntity(v.w, 'furniture', { ...at, kind: 'ale-cask', state: 'built' });
    addEntity(v.w, 'keg', { piece, drink: 'ale', cups: 14, ready: 0, line: v.w.begunEvent });
    const line = v.ctx.emit('turning.point', {
      data: { kind: 'hard', what: 'x', season: 'winter', trouble: 'theft and blows' },
    });
    expect(card(v, 'hard', line).by['ale']!.cost).toContain('Cups left in the casks: 14.');
  });

  it('of an attack is the willing or everyone, and only everyone once the willing keep arms', () => {
    const v = valley();
    const name = people(v.w)[0]!['name'] as string;
    const data = { species: 'wolf', name, why: 'x', fight: '', bitten: '' };
    const line = v.ctx.emit('wild.attacked', { actors: [people(v.w)[0]!.id], data });
    expect(card(v, 'attack', line).ids).toEqual(['arms', 'able', 'none']);
    expect(card(v, 'attack', line).body).toBe('Nobody in the valley keeps arms.');
    law(v, 'militia', 'willing');
    expect(card(v, 'attack', line).ids).toEqual(['able', 'none']);
  });

  it('of a hard season answers its own trouble, grief and fear among them', () => {
    const v = valley();
    const hard = (trouble: string) =>
      card(
        v,
        'hard',
        v.ctx.emit('turning.point', {
          data: { kind: 'hard', what: 'x', season: 'winter', trouble },
        }),
      );
    expect(hard('hunger').ids).toEqual(['few', 'gate', 'none']);
    expect(hard('the cold').ids).toEqual(['roaring', 'firewood', 'none']);
    expect(hard('grief').ids).toEqual(['many', 'rest', 'none']);
    expect(hard('fear of the wild').ids).toEqual(['arms', 'able', 'none']);
    expect(hard('floods').ids).toEqual(['none']);
    expect(hard('the uncanny out in the wild').ids).toEqual(['none']);
    // Theft: one step harder each time, never straight to casting out.
    const step = () => hard('theft and blows').by['punish']!.command!.data['setting'];
    expect([settingOf(v.w, content, 'punishment').id, step()]).toEqual(['none', 'work']);
    law(v, 'punishment', 'work');
    expect(step()).toBe('fine');
  });

  it('of a dark path is a law or stock that bears on it, or none', () => {
    const second = (path: string, v = valley()) => {
      const [p] = people(v.w) as [EntityRow];
      const line = v.ctx.emit('dark.opened', {
        actors: [p.id],
        data: { name: p['name'] as string, path, sign: 'x', how: '', why: 'y', secret: '' },
      });
      addEntity(v.w, 'path', {
        ...{ person: p.id, path, stage: 0, since: v.w.tick, line, opened: line, how: 'history' },
        ...{ fed: 0, feedLine: 0, known: 0, seen: 0, rich: 0, ended: 0, end: '', about: 0 },
      });
      const { ids, by } = card(v, 'path', line);
      expect([ids[0], ids.at(-1)]).toEqual(['moot', 'none']);
      return ids.length > 2 ? by[ids[1]!]! : undefined;
    };
    const does = (path: string) => second(path)?.command?.data;
    expect(does('drunkard')).toEqual({ good: 'ale', level: 'none' });
    expect(does('gambler')).toEqual({ good: 'ale', level: 'none' });
    expect(does('light-fingered')).toEqual({ law: 'punishment', setting: 'fine' });
    expect(does('necromancer')).toEqual({ law: 'dead', setting: 'burn' });
    expect(does('prophet')).toEqual({ law: 'strange-ways', setting: 'watch' });
    const watched = valley();
    law(watched, 'strange-ways', 'watch');
    const drive = second('prophet', watched)!;
    expect(drive.command!.data['setting']).toBe('drive');
    expect(drive.cost).toMatch(/driven out/);
    for (const path of ['schemer', 'slanderer', 'miser', 'coward', 'zealot', 'fey-touched'])
      expect(second(path), path).toBeUndefined();
  });
});
