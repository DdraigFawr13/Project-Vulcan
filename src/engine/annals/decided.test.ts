// Phase 8P Slice 3 (V-395 q3 and defaults): a season's recap opens with What you decided, each
// choice with its weightiest result so far or "Nothing has come of it yet", Say nothing listed
// too; the next season tells only what is new under "Still coming of earlier choices", then stops;
// the year's recap opens with every choice of the year. Each sentence cites the choice.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  annalsSystem,
  cardSystem,
  createSim,
  createWorld,
  step,
  submitCommand,
  TICKS_PER_DAY,
  type EntityRow,
} from '../index.ts';
import { allLines } from '../log/index.ts';
import { contextFor } from '../sim/system.ts';
import { followCame } from '../card/came.ts';
import { cardOf, openCards } from '../card/view.ts';
import { decidedSeason, decidedYear } from './decided.ts';

const SEASON = 84 * TICKS_PER_DAY;

function answeredWinter(plate: string) {
  const sim = createSim(content);
  const w = createWorld(sim, 'anvil');
  step(w, sim, 60);
  const cards = contextFor(w, sim, cardSystem);
  cards.emit('card.winter', { data: { food: 1, mouths: 5, days: 0, harvest: 90 } });
  step(w, sim, 1);
  const [row] = openCards(w) as [EntityRow];
  const p = cardOf(w, content, row)!.plates.find((x) => x.id === plate)!;
  submitCommand(w, { tick: w.tick + 1, kind: 'chooseCard', data: { card: row.id, plate } });
  if (p.command)
    submitCommand(w, {
      tick: w.tick + 1,
      kind: p.command.kind,
      data: { ...p.command.data, card: row.id },
    });
  step(w, sim, 1);
  const people = (w.entities['person'] ?? []).filter((x) => x['status'] === 'alive');
  const [a, b] = people as [EntityRow, EntityRow];
  /** A result of `cause` (a dry tavern), followed at once. */
  const result = (cause: number) => {
    const id = cards.emit('card.feudDry', {
      causes: [cause],
      actors: [a.id],
      data: { a: a['name'] as string, b: b['name'] as string, dry: 'it is dry' },
    });
    followCame(cards);
    return id;
  };
  return { w, cards, annals: contextFor(w, sim, annalsSystem), result };
}

describe('what you decided', () => {
  it('opens the season with each choice and what came of it, then what is new, then stops', () => {
    const v = answeredWinter('short');
    const chosen = allLines(v.w).filter((e) => e.type === 'card.chosen')[0]!;
    const set = allLines(v.w)
      .filter((e) => e.type === 'law.set')
      .at(-1)!;
    v.w.tick = SEASON;
    const [first] = decidedSeason(v.annals).filter((s) => s.section === 'decided');
    expect(first!.text).toContain('you chose "Short rations"');
    expect(first!.lines[0]).toBe(chosen.id);
    const dry = v.result(set.id);
    v.w.tick = 2 * SEASON - TICKS_PER_DAY;
    v.result(set.id);
    v.w.tick = 2 * SEASON;
    const next = decidedSeason(v.annals);
    expect(next.map((s) => s.section)).toEqual(['coming']);
    expect(next[0]!.text).toContain('two more came of it');
    expect(next[0]!.lines).toEqual([chosen.id, dry]);
    v.w.tick = 3 * SEASON;
    expect(decidedSeason(v.annals)).toEqual([]);
    expect(decidedYear(v.w, content, 1).map((s) => s.section)).toEqual(['decided']);
  });

  it('counts what came in words, and past them says much came of it', () => {
    const v = answeredWinter('short');
    const set = allLines(v.w).findLast((e) => e.type === 'law.set')!;
    const told = () => decidedYear(v.w, content, 1)[0]!.text;
    for (let k = 0; k < 2; k += 1) v.result(set.id);
    expect(told()).toMatch(/\. (Two|Three) things came of it, the weightiest: /);
    for (let k = 0; k < content.annals.counts.length; k += 1) v.result(set.id);
    expect(told()).toContain('. Much came of it, the weightiest: ');
    expect(told()).not.toMatch(/\d+ things/);
  });

  it('lists Say nothing, with nothing come of it yet', () => {
    const v = answeredWinter('none');
    v.w.tick = SEASON;
    const [s] = decidedSeason(v.annals);
    expect(s!.text).toContain('you said nothing');
    expect(s!.text).toContain(content.annals.decided.none);
  });
});
