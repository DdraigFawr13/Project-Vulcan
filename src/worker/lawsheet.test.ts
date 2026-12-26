// The Laws sheet counts the answers of the living here and nobody else's, so its counts never add
// up to more people than the town has.
import { expect, it } from 'vitest';
import { content } from '../content/index.ts';
import { alive, createSim, createWorld, step, submitCommand } from '../engine/index.ts';
import { RULED, ruledView } from './lawsheet.ts';
import { lawView } from './law.ts';

const sim = createSim(content);

it('leaves out the answers of the dead, the buried, the gone, outlaws and those sent away', () => {
  const w = createWorld(sim, 'anvil');
  const set = (law: string, setting: string) =>
    submitCommand(w, { tick: w.tick + 1, kind: 'setLaw', data: { law, setting } });
  set('work-hours', 'long');
  set('feasts', 'few');
  step(w, sim, 2);
  const band = alive(w).length;
  const counts = () => [lawView(w).answers.length, ruledView(w, 'feasts').answers.length];
  expect(counts()).toEqual([band, band]);
  const p = alive(w)[0]!;
  for (const status of ['dead', 'buried', 'gone', 'outlaw', 'away']) {
    p['status'] = status;
    // The row stays in the table until the law is next set.
    expect(w.entities['answer']!.some((a) => a['person'] === p.id)).toBe(true);
    expect(counts(), status).toEqual([band - 1, band - 1]);
  }
});

it('has a page for every law of the game', () => {
  // Work hours and Strangers have their own; the Lord law joins once he is named (lordview.test.ts).
  const shown = ['work-hours', 'strangers', content.lord.tithe.law, ...RULED];
  expect(content.laws.laws.map((l) => l.id).filter((id) => !shown.includes(id))).toEqual([]);
});
