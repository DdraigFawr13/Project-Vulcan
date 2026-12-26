// Bigger asks, and half of one (V-429, V-430): a village asks for a third of what is held, never under
// its least; half of a countable good may be given, for less regard and with nothing owed; never half
// of one thing, of a tool, or to one who is no village or shrine.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  allLines,
  createSim,
  createWorld,
  itemsOf,
  layItem,
  restOf,
  TICKS_PER_HOUR,
  type EntityRow,
} from '../index.ts';
import type { GoodAskDef } from '../core/index.ts';
import { setApart } from '../goods/index.ts';
import { neighboursOf } from '../region/index.ts';
import { contextFor } from '../sim/system.ts';
import { addAsk, wantsOf } from './asks.ts';
import { takeAsk } from './levers.ts';
import { asksSystem } from './system.ts';
import { regardOf, villagesDue } from './villages.ts';

const { regard, village } = content.asks;
const SEED = 'tallow/1';
type World = ReturnType<typeof createWorld>;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);

function start() {
  const w = createWorld(createSim(content), SEED);
  const ctx = contextFor(w, createSim(content), asksSystem);
  return { w, ctx, place: neighboursOf(SEED, content)[0]!.name };
}

/** An ask for five bundles of herbs, or for what `fields` say, due within the hour. */
const asked = ({ w, ctx, place }: ReturnType<typeof start>, kind: string, fields = {}) =>
  Object.assign(
    addAsk(ctx, {
      ...{ source: 'neighbour', asker: place, of: place, kind, what: 'five bundles of herbs' },
      ...{ good: 'herbs', count: 5, cite: w.begunEvent, line: w.begunEvent, due: w.tick + 1 },
    }),
    fields,
  ) as EntityRow;

const stock = (w: World, kind: string, count: number) =>
  layItem(w, { kind, count, ...restOf(w, content), made: w.begunEvent });

describe('what a village asks', () => {
  const herbs = village.find((d) => d.id === 'herbs')!;

  it('grows to a third of what is held, never under its least, and says how many', () => {
    const { w, ctx } = start();
    w.entities['item'] = itemsOf(w).filter((i) => i['kind'] !== 'herbs');
    const wants = () => wantsOf(ctx, herbs as GoodAskDef);
    expect(wants()).toMatchObject({ count: 5, what: 'five bundles of herbs' });
    stock(w, 'herbs', 60);
    expect(wants()).toMatchObject({ count: 20, what: '20 bundles of herbs' });
  });

  it('given by half moves its regard between all and nothing, and leaves nothing owed', () => {
    const run = start();
    const { w, ctx, place } = run;
    const a = asked(run, 'herbs');
    takeAsk(ctx, { ask: a.id, level: 2, half: 1 }, w.begunEvent);
    expect(a).toMatchObject({ state: 'taken', count: 3, half: 1 });
    expect(a['what']).toBe('half of five bundles of herbs');
    // Taken up already, it is never halved again.
    takeAsk(ctx, { ask: a.id, level: 1, half: 1 }, w.begunEvent);
    expect([a['count'], a['level'], lines(w, 'command.refused').length]).toEqual([3, 2, 1]);
    setApart(a, 'herbs', 3);
    w.tick += TICKS_PER_HOUR;
    villagesDue(ctx);
    const row = regardOf(ctx, place);
    expect(row['regard']).toBe(regard.start + regard.half);
    expect(regard.half).toBeLessThan(regard.done);
    expect(regard.half).toBeGreaterThan(0);
    expect([row['owes'], row['refused'], row['cold']]).toEqual([0, 0, 0]);
    expect(lines(w, 'ask.regard')[0]!.causes).toEqual([lines(w, 'ask.done')[0]!.id]);
  });

  it('is never halved for one thing, a tool or one who is no village or shrine', () => {
    const run = start();
    const { w, ctx } = run;
    const no = [
      asked(run, 'cask', { good: 'barrel', count: 1 }),
      asked(run, 'spears', { tool: 'spear', good: '', count: 2 }),
      asked(run, 'herbs', { source: 'lord' }),
      asked(run, 'herbs', { source: 'dream' }),
    ];
    for (const a of no) takeAsk(ctx, { ask: a.id, level: 2, half: 1 }, w.begunEvent);
    expect(no.map((a) => a['state'])).toEqual(['open', 'open', 'open', 'open']);
    expect(lines(w, 'command.refused')).toHaveLength(4);
  });
});
