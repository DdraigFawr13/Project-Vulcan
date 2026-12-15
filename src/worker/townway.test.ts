// 6E Slice 8 (V-329): the town's way and the dead law on screen. While a town path holds its two
// words take the stage word's place and the town page opens with it, why and what would end it;
// once it ends it is a way walked before, and only recaps written while it held carry its epithet.
// The dead law's row counts this year's dead by how they were laid to rest, by night and robbed,
// and says how each faith held in the valley takes the law.
import { describe, expect, it } from 'vitest';
import {
  addEntity,
  createSim,
  createWorld,
  emit,
  templatesOf,
  TICKS_PER_DAY,
} from '../engine/index.ts';
import { content } from '../content/index.ts';
import { townWayView, wayAt, wayWord } from './townway.ts';
import { deadView } from './deadlaw.ts';

function valley() {
  const sim = createSim(content);
  const w = createWorld(sim, 'anvil');
  // Every slot these lines' templates ask, filled.
  const slots = ['town', 'epithet', 'why', 'share', 'lean', 'name', 'dead', 'their', 'law', 'by'];
  const all = Object.fromEntries([...slots, 'mourners', 'them', 'goods'].map((k) => [k, k]));
  const say = (type: string, data: Record<string, string> = {}) =>
    emit(w, templatesOf(sim.content.events), type, { actors: [], data: { ...all, ...data } });
  return { w, say };
}

const lineOf = (e: { id: number }) => ({ id: e.id, text: `line ${e.id}` }) as never;
const DAY = TICKS_PER_DAY;

describe("the town's way", () => {
  it('shows nothing until a way is walked, then holds, then is a way walked before', () => {
    const { w, say } = valley();
    expect(townWayView(w, lineOf)).toBeUndefined();
    expect(wayWord(w)).toBeUndefined();
    w.tick = 10 * DAY;
    const began = say('town.path', { town: 'Anvil', epithet: 'the hard town' });
    const row = addEntity(w, 'townPath', {
      ...{ path: 'hard', line: began, at: w.tick, ended: 0 },
      ...{
        why: 'the Punishment law has stood at the stocks a year',
        share: '3 of 5 grown-ups keep the law',
      },
    });
    w.systems['townpath'] = { path: 1, line: began, since: w.tick };
    expect(wayWord(w)).toBe('Hard town');
    const view = townWayView(w, lineOf)!;
    expect(view).toMatchObject({
      word: 'Hard town',
      epithet: 'The hard town',
      since: 'since Day 11 of Thawmonth, Year 1',
      why: 'the Punishment law has stood at the stocks a year (3 of 5 grown-ups keep the law)',
      line: { id: began },
      before: [],
      none: 'No other way before this one.',
    });
    expect(view.ends).toMatch(/^Ends if the Punishment law is eased below the stocks/);
    expect(view.lean).toMatch(/^Nobody will bring a petition against it now\. A child/);
    expect(wayAt(w, 5 * DAY)).toBeUndefined();
    expect(wayAt(w, 20 * DAY)).toBe('the hard town');
    w.tick = 100 * DAY;
    const ended = say('town.pathEnded', { town: 'Anvil', epithet: 'the hard town' });
    w.entities['townPath']!.find((r) => r.id === row)!['ended'] = ended;
    w.systems['townpath'] = { path: 0, line: 0 };
    expect(wayWord(w)).toBeUndefined();
    const after = townWayView(w, lineOf)!;
    expect(after.now).toBe('No way holds the town now.');
    expect(after.before).toEqual([
      'The hard town, from Day 11 of Thawmonth, Year 1 to Day 17 of Highsun, Year 1.',
    ]);
    expect(wayAt(w, 50 * DAY)).toBe('the hard town');
    expect(wayAt(w, 101 * DAY)).toBeUndefined();
  });
});

describe('the dead law row', () => {
  it("counts this year's dead by rite, by night and robbed, newest lines first", () => {
    const { w, say } = valley();
    const p = (w.entities['person'] ?? [])[0]!;
    const grave = (f: Record<string, string | number>) =>
      addEntity(w, 'grave', {
        ...{ person: p.id, x: 1, y: 1, by: 0, line: 0, marker: 0, state: 'filled', buried: 0 },
        ...{ rite: 'bury', goods: '', worth: 0, young: 0, robbed: 0, robber: 0, found: 0 },
        ...f,
      });
    expect(deadView(w).tally).toBe(
      'Buried 0 · Burned 0 · Under a cairn 0 · Laid by night 0 · Graves robbed 0',
    );
    const own = say('work.tookUpBurialOwn');
    grave({ rite: 'bury', buried: say('health.buried'), line: own });
    grave({ rite: 'burn', buried: say('health.burned'), x: -1, y: -1 });
    grave({ rite: 'cairn', buried: say('health.cairn') });
    const robbed = say('defy.robbed');
    grave({ rite: 'bury', buried: say('health.buried'), robbed });
    const view = deadView(w, lineOf);
    expect(view.tally).toBe(
      'Buried 2 · Burned 1 · Under a cairn 1 · Laid by night 1 · Graves robbed 1',
    );
    expect(view.lines.map((l) => l.id)).toHaveLength(3);
    expect(view.lines[0]!.id).toBeGreaterThan(robbed);
    expect(view.each).toMatch(/^Bury: .* Burn: .* Raise a cairn: /);
    // A year on, none of it is this year's.
    w.tick += 336 * DAY;
    expect(deadView(w).tally).toBe(
      'Buried 0 · Burned 0 · Under a cairn 0 · Laid by night 0 · Graves robbed 0',
    );
  });

  it('says how each faith held in the valley takes the law', () => {
    const { w } = valley();
    const view = deadView(w);
    expect(view.faiths.length + (view.noFaith ? 1 : 0)).toBeGreaterThan(0);
    for (const f of view.faiths) {
      expect(f.n).toBeGreaterThan(0);
      expect(f.text).toMatch(/^(for |against |has no word on it)/);
    }
  });
});
