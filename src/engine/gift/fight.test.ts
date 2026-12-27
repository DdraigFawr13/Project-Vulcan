// P8 Slice 8 (V-443): the small fighting spells can be learnt and the great ones never; a valley
// that both fears and thinks well of one who fought with magic says so once, and the card that
// comes of it offers the Strange ways law's other settings.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import { raiseCards } from '../card/raise.ts';
import { cardOf, openCards } from '../card/view.ts';
import { stage } from '../herding/testbout.ts';
import { cardSystem, talesSystem } from '../index.ts';
import { contextFor } from '../sim/system.ts';
import { splitHour } from './fight.ts';
import { spellsWithin } from './tables.ts';

describe('learning them', () => {
  it('a power of four opens each small spell, and no power ever opens a great one', () => {
    for (const id of Object.keys(content.fight.magic.spells)) {
      const { school } = content.abilities.find((x) => x.id === id)! as { school: string };
      const at = (power: number) => spellsWithin(content, school, power).map((a) => a.id);
      expect(at(4)).toContain(id);
      for (const never of content.gift.learn.never) expect(at(99)).not.toContain(never);
    }
  });
});

describe('the valley split over it (q5)', () => {
  /** One fight with buffet cast from the first blow, before folk of these peoples by turns. */
  const fought = (cultures: readonly string[]) => {
    const s = stage({
      ...{ content, context: contextFor },
      ...{ stand: 3, raiders: 4, strike: 0, school: 'air', spells: 'buffet', seen: true },
    });
    s.w.entities['person']!.forEach((q, i) => (q['culture'] = cultures[i % cultures.length]!));
    s.fight();
    // Those who saw it have the tale.
    talesSystem.run!(contextFor(s.w, s.sim, talesSystem));
    splitHour(s.ctx);
    return s;
  };
  const split = (s: ReturnType<typeof fought>) => s.w.log.filter((e) => e.type === 'gift.split');

  it('is one line for each Gifted, only where some fear them and others think well', () => {
    expect(split(fought(['skarn']))).toEqual([]);
    expect(split(fought(['gwerin']))).toEqual([]);
    const s = fought(['skarn', 'gwerin']);
    splitHour(s.ctx);
    const [line, ...more] = split(s);
    expect(more).toEqual([]);
    expect(line!.causes).toEqual([s.g['fought']]);
    expect(line!.actors).toEqual([s.p.id]);
  });

  it('raises a card with the settings the law is not at now, and leaving it', () => {
    const s = fought(['skarn', 'gwerin']);
    const ctx = contextFor(s.w, s.sim, cardSystem);
    ctx.state['seen'] = split(s)[0]!.id - 1;
    raiseCards(ctx);
    const row = openCards(s.w).find((r) => r['kind'] === 'magic')!;
    const card = cardOf(s.w, s.content, row)!;
    expect(card.plates.map((x) => x.id)).toEqual(['watch', 'drive', 'none']);
    for (const x of card.plates.slice(0, 2)) expect(x.command?.kind).toBe('setLaw');
    expect(JSON.stringify(card)).not.toMatch(/\{\w+\}/);
  });
});
