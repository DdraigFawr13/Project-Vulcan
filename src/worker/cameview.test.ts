// Phase 8P Slice 3 (V-395 q1, q4): the first result of its kind from a choice names it on its ledger
// line ("Because you chose …"), a later one of the same kind does not; the Laws sheet's opened law
// shows what it caused this year, with the first line of each kind.
import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import {
  cardOf,
  cardSystem,
  createSim,
  createWorld,
  openCards,
  recordOf,
  step,
  submitCommand,
  type EntityRow,
} from '../engine/index.ts';
import { contextFor } from '../engine/sim/system.ts';
import { cameView } from './cameview.ts';
import { lineOf } from './lines.ts';

describe('what came of it on screen', () => {
  it('names the choice on its first result of a kind, and counts it on the Laws sheet', () => {
    const sim = createSim(content);
    const w = createWorld(sim, 'anvil');
    step(w, sim, 60);
    const ctx = contextFor(w, sim, cardSystem);
    ctx.emit('card.winter', { data: { food: 1, mouths: 5, days: 0, harvest: 90 } });
    step(w, sim, 1);
    const [row] = openCards(w) as [EntityRow];
    const plate = cardOf(w, content, row)!.plates.find((p) => p.id === 'short')!;
    submitCommand(w, {
      tick: w.tick + 1,
      kind: 'chooseCard',
      data: { card: row.id, plate: 'short' },
    });
    submitCommand(w, {
      tick: w.tick + 1,
      kind: plate.command!.kind,
      data: { ...plate.command!.data, card: row.id },
    });
    step(w, sim, 1);
    const set = w.log.findLast((e) => e.type === 'law.set')!;
    const [a, b] = (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive');
    const data = { a: a!['name'] as string, b: b!['name'] as string, dry: 'it is dry' };
    const dry = () => ctx.emit('card.feudDry', { causes: [set.id], actors: [a!.id], data });
    const [one, two] = [dry(), dry()];
    step(w, sim, 1);
    const line = (id: number) => lineOf(w, sim, recordOf(w, id)!);
    expect(line(one).chose).toMatch(/^Because you chose Short rations on \d+ \w+\.$/);
    expect(line(two).chose).toBeUndefined();
    const rations = cameView(w, (e) => lineOf(w, sim, e))['rations']!;
    expect(rations.tally).toMatch(/^What it caused this year: \d+\./);
    expect(rations.lines.map((l) => l.id)).toContain(one);
  });
});
