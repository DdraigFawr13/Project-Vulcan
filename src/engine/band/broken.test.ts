// V-391/V-393: a broken tool is a ledger line, not an alert; Stock tells what broke this season,
// and the valley's last tool of a needed kind breaking still alerts, as a danger.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import {
  allLines,
  brokenThisSeason,
  createSim,
  createWorld,
  itemsOf,
  step,
  submitCommand,
  withoutAccidents,
} from '../index.ts';
import { freeTools, HELD, layTool, restOf } from '../goods/index.ts';
import { moveItem } from '../entity/index.ts';

const content = withoutAccidents(game);
const sim = createSim(content);
const DAY = 1440;

describe('broken tools', () => {
  it('tells what broke this season on Stock, alerting only for the last of a kind', () => {
    const w = createWorld(sim, 'ledger');
    const lines = (type: string) => allLines(w).filter((e) => e.type === type);
    // Every axe gone but one worn stone axe in a feller's hand.
    for (const t of freeTools(w, content, 'axe'))
      w.entities['item'] = itemsOf(w).filter((i) => i.id !== t.id);
    const a = w.entities['person']![0]!;
    const axe = layTool(w, content, restOf(w, content), {
      ...{ kind: 'axe', material: 'stone', quality: 'plain', made: lines('goods.unloaded')[0]!.id },
    });
    moveItem(axe, { owner: a.id, state: 'held', wear: 5, ...HELD });
    expect(brokenThisSeason(w, content)).toEqual([]);
    submitCommand(w, {
      tick: w.tick + 1,
      kind: 'setStock',
      data: { good: 'logs', level: 'plenty' },
    });
    step(w, sim, 2 * DAY, (e) => e.type === 'tool.broke');
    const broke = lines('tool.broke');
    expect(broke).toHaveLength(1);
    expect(sim.notable(broke[0]!)).toBe(false);
    expect(brokenThisSeason(w, content)).toEqual([{ item: axe['kind'], count: 1 }]);
    const last = lines('tool.lastBroke');
    expect(last).toHaveLength(1);
    expect(sim.notable(last[0]!)).toBe(true);
    // A tally from another season is not this season's.
    w.systems['people']!['brokeIn'] = -1;
    expect(brokenThisSeason(w, content)).toEqual([]);
  });
});
