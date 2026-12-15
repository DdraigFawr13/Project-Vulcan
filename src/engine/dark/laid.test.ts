// 6E Slice 7 (V-327, the grave-robber): the path opens on graves with goods and owning little,
// and ends once the dead law burns the dead or raises cairns.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  allLines,
  createSim,
  createWorld,
  darkSystem,
  type EntityRow,
} from '../index.ts';
import { byTrust, measure } from '../calling/index.ts';
import { contextFor } from '../sim/system.ts';
import { laidOtherwise } from './laid.ts';
import { defOf } from './tables.ts';

const sim = createSim(content);
const def = content.callings.callings.find((c) => c.id === 'grave-robber')!;
const test = (id: string) => def.stages[0]!.bar.find((t) => t.test === id)!;

describe('the grave-robber’s path', () => {
  it('needs a grave with goods and few things of their own', () => {
    const w = createWorld(sim, 'anvil');
    const ctx = contextFor(w, sim, darkSystem);
    const s = { world: w, content, state: ctx.state, trust: byTrust(w, content) };
    const p = w.entities['person']!.find((r) => r['status'] === 'alive')!;
    expect(measure(s, p, test('graves')).pass).toBe(false);
    addEntity(w, 'grave', {
      ...{ person: 0, x: 5, y: 5, by: 0, line: 0, marker: 0, state: 'filled', buried: 0 },
      ...{ rite: 'bury', goods: 'an axe', worth: 1, young: 0, robbed: 0, robber: 0, found: 0 },
    });
    expect(measure(s, p, test('graves')).pass).toBe(true);
    const owns = (w.entities['item'] ?? []).filter(
      (i) => i['owner'] === p.id && i['state'] !== 'worn',
    ).length;
    expect(measure(s, p, test('owns')).pass).toBe(owns < test('owns').from!);
  });

  it('ends once the dead law burns the dead', () => {
    const w = createWorld(sim, 'anvil');
    const ctx = contextFor(w, sim, darkSystem);
    const p = w.entities['person']!.find((r) => r['status'] === 'alive')!;
    const line = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
    addEntity(w, 'path', {
      ...{ person: p.id, path: 'grave-robber', stage: 0, since: w.tick, line, opened: line },
      ...{ how: 'history', fed: 0, feedLine: 0, known: 0, seen: 0, rich: 0, ended: 0, end: '' },
      about: 0,
    });
    const row = w.entities['path']!.at(-1) as EntityRow;
    expect(laidOtherwise(ctx, row, defOf(content, row))).toBe(false);
    const law = w.entities['law']?.find((r) => r['law'] === 'dead');
    if (law) law['setting'] = 'burn';
    else addEntity(w, 'law', { law: 'dead', setting: 'burn', line });
    expect(laidOtherwise(ctx, row, defOf(content, row))).toBe(true);
    expect(row['end']).toBe('law');
    expect(
      allLines(w)
        .filter((e) => e.type === 'dark.ended')
        .at(-1)?.data['end'],
    ).toBe(def.ends!['law']!.text);
  });
});
