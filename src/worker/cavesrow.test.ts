// P8 Slice 7 (V-434 q3): the Caves row shows once a cave with something in it is open, never says
// what lives there before anyone has found out, and tells what walling takes; the beasts that come
// up are drawn and have a page.
import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import { createSim, createWorld, densOf, step, submitCommand } from '../engine/index.ts';
import { cavesRow } from './cavesrow.ts';
import { lineOf } from './lines.ts';
import { animalPage, animalsView } from './wild.ts';

const sim = createSim(content);
type World = ReturnType<typeof createWorld>;
const order = (w: World, kind: string, data = {}) => {
  submitCommand(w, { tick: w.tick + 1, kind, data });
  step(w, sim, 2);
};

describe('caves on screen', () => {
  it('shows the row, then what came up', () => {
    const w = createWorld(sim, 'smoke');
    expect(cavesRow(w)).toEqual({});
    // Ten days off: the cave is open and nobody knows yet what lives there.
    order(w, 'showBreach', { days: 10 });
    const row = cavesRow(w).caves!;
    expect(row).toMatchObject({ order: 'open', now: '1 open' });
    expect(row.dens[0]!.state).toBe('Open; something lives in it');
    expect(row.need).toMatch(/^Walling it up takes \d+ stone for \d+ gaps?; we hold \d+\.$/);

    order(w, 'setCaves', { order: 'wall' });
    expect(cavesRow(w).caves!.order).toBe('wall');
    order(w, 'setCaves', { order: 'open' });

    order(w, 'showBreach');
    const up = cavesRow(w).caves!;
    expect(up.look).toBe(true);
    expect(up.now).toMatch(/giant spiders? lives? below$/);
    for (let i = 0; i < 30 && !beasts(w).length; i += 1) step(w, sim, 1);
    expect(beasts(w)).toHaveLength(densOf(w)[0]!['left'] as number);
    const page = animalPage(w, beasts(w)[0]!.id, (e) => lineOf(w, sim, e))!;
    expect(page.title).toBe('Giant spider');
    expect(Object.fromEntries(page.rows)['Doing now']).toMatch(/^Hungry, and making for the /);
    expect(page.lines[0]!.text).toContain('giant spider');
  });
});

const beasts = (w: World) => animalsView(w).filter((a) => a.kind === 'giant-spider');
