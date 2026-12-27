// V-402 (the blind playtest's note F8, docs/playtest/): a "why?" chain ends in the player's own
// order, in plain words, never the command's name.
import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import { allLines, createSim, createWorld, step, submitCommand } from '../engine/index.ts';
import { lineOf } from './lines.ts';

const sim = createSim(content);
// The kinds the page sends; the rest are the test tools'.
const PLAYER = [
  ...['setLaw', 'setStock', 'setBuild', 'setPriority', 'ringBell', 'setSafe', 'letStand'],
  ...[
    'sendBack',
    'sendBackShaft',
    'sendBackWork',
    'takeAsk',
    'passAsk',
    'chooseCard',
    'hearSecret',
    'setCaves',
    'layPrice',
    'setPrice',
  ],
];

/** The words of the order `kind` gives with `data`, on a fresh world. */
function words(kind: string, data: Record<string, string | number> = {}): string[] {
  const w = createWorld(sim, 'anvil');
  submitCommand(w, { tick: w.tick + 1, kind, data });
  step(w, sim, 1);
  return allLines(w)
    .filter((e) => e.type.startsWith('command.'))
    .map((e) => lineOf(w, sim, e).text);
}

describe('an order in the ledger', () => {
  it('says what the player set', () => {
    const w = createWorld(sim, 'anvil');
    const { id, name } = w.entities['person']![0]! as unknown as { id: number; name: string };
    expect(words('setLaw', { law: 'work-hours', setting: 'long' })).toEqual([
      'You set the work-hours law to Long days.',
    ]);
    expect(words('setStock', { good: 'logs', level: 'plenty' })).toEqual([
      'You asked for plenty of wood in the store.',
    ]);
    expect(words('setPriority', { person: id, job: 'mine', level: 1 })).toEqual([
      `You put mining first for ${name}.`,
    ]);
    expect(words('setBuild', { kind: 'cottage', level: 4 })[0]).toMatch(/^You put .+ last\.$/);
  });

  it('never shows a command by name, even one refused or with nothing to say', () => {
    for (const kind of PLAYER) {
      const said = words(kind);
      expect(said[0], kind).toMatch(/^You /);
      expect(said[0], kind).not.toBe('You gave an order.');
      for (const text of said) expect(text).not.toMatch(/[a-z][A-Z]|undefined/);
    }
  });
});
