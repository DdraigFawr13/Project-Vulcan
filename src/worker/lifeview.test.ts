// 6U Slice 8 (V-290 q1, q2): the town page's Known for block, a lean a row in the order known,
// open, gone; and a grown-up's Spare time, last season's hours per pastime and what it left.
import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import { addEntity, clockAt, createSim, createWorld, grown } from '../engine/index.ts';
import { knownView } from './knownview.ts';
import { spareRows } from './lifeview.ts';

const world = () => createWorld(createSim(content), 'anvil');

describe('the valley on screen', () => {
  it('lists what the valley is known for, then what is open, then what is gone', () => {
    const w = world();
    const line = w.begunEvent;
    w.entities['lean'] = [];
    const row = { line, known: 0, fail: 0, gone: 0, once: 0, what: '', got: 0, of: 0 };
    addEntity(w, 'lean', { ...row, kind: 'wool', state: 'open', at: 12 });
    addEntity(w, 'lean', { ...row, kind: 'timber', state: 'gone', gone: line, once: 1 });
    addEntity(w, 'lean', { ...row, kind: 'fish', state: 'known', known: line, got: 301 });
    const k = knownView(w);
    expect(k.leans.map((l) => [l.word, l.state])).toEqual([
      ['fish', 'known'],
      ['wool', 'open'],
      ['timber', 'gone'],
    ]);
    expect(k.leans[0]!.note).toBe('301 fish caught, past the bar of 300 a year.');
    expect(k.leans[1]!.note).toBe('A flock of 12.');
    expect(k.leans[2]!.when).toMatch(/^once known, gone since Day \d+ of \w+, Year \d+$/);
    expect(k.aside).toMatch(/^Known for one thing down the road\. At most 2/);
    // The spring's tally is a share of the living; a lean failing before it was known counts not.
    addEntity(w, 'lean', { ...row, kind: 'spring', state: 'known', known: line, got: 50, of: 20 });
    addEntity(w, 'lean', { ...row, kind: 'salt', state: 'failing', fail: line });
    const two = knownView(w);
    expect(two.leans.find((l) => l.note.includes('spring'))!.note).toBe(
      '10 of the 20 living know the tale of the spring, past the bar of 50 in every hundred of the living.',
    );
    expect(two.aside).toMatch(/^Known for 2 things/);
  });

  it("words a grown-up's last season of pastimes, the most hours first", () => {
    const w = world();
    const p = (w.entities['person'] ?? []).find((q) => grown(w, content, q))!;
    const c = clockAt(w.tick, content.calendar);
    const last = `spare:${c.year * content.calendar.seasons.length + c.season - 1}:${p.id}:`;
    w.systems['people'] = { ...w.systems['people'] };
    Object.assign(w.systems['people'], {
      [`${last}whittle`]: 125,
      [`${last}fish`]: 600,
      [`${last}fish:got`]: 14,
      // This season's minutes wait for the next.
      [`${last.replace(/:\d+:/, `:${c.year * 4 + c.season}:`)}walk`]: 900,
    });
    expect(spareRows(w, p)).toEqual([
      { hours: 10, name: 'Fishing', left: '14 fish for the store.' },
      { hours: 2, name: 'Whittling', left: 'No carving finished.' },
    ]);
  });
});
