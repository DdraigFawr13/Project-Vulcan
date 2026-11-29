// 6E Slice 5 (V-263): a dark path on the person sheet: Now, Began, Secret (who saw its signs, how
// near the valley is to knowing) and Ends if, never the stages ahead; known once the valley knows;
// the paths walked before; nothing for one who never set foot on one. The Strange ways law's page
// lists who keeps strange ways, and says so when nobody does.
import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import { addEntity, createSim, createWorld, type EntityRow } from '../engine/index.ts';
import { strangeView } from './darklaws.ts';
import { darkView } from './darkview.ts';

function valley() {
  const w = createWorld(createSim(content), 'anvil');
  const [p, q, ...rest] = (w.entities['person'] ?? []).filter((x) => x['status'] === 'alive') as [
    EntityRow,
    EntityRow,
    ...EntityRow[],
  ];
  const line = w.begunEvent;
  const walk = (path: string, stage: number, more: Record<string, number | string> = {}) =>
    addEntity(w, 'path', {
      ...{ person: p.id, path, stage, since: 0, line, opened: line, how: 'luck' },
      ...{ fed: 0, feedLine: line, known: 0, seen: 0, rich: 0, ended: 0, end: '', about: 0 },
      ...more,
    });
  return { w, p, q, rest, line, walk };
}

describe('a dark path on the person sheet', () => {
  it('shows where they are on it, never the stages ahead, and how near the valley is to knowing', () => {
    const { w, p, q, line, walk } = valley();
    expect(darkView(w, p)).toEqual({});
    walk('zealot', 1);
    // q saw a sign of it, of the two seen.
    for (const k of [0, 1]) {
      const story = addEntity(w, 'story', {
        tale: 'zealot-seen',
        event: line,
        words: '',
        about: p.id,
        told: 0,
      });
      // The holder is in their own sign's line too, but is not one who saw it.
      for (const by of k === 0 ? [q, p] : [p])
        addEntity(w, 'tale', { person: by.id, story, level: 2, teller: 0, line, heard: 0, day: 0 });
    }
    const now = darkView(w, p).dark!.now!;
    expect(now.known).toBe(false);
    expect(now.line.text).toBe('The zealot: blames someone for the misfortune. Secret.');
    expect(now.rows.map((r) => r.band)).toEqual(['Now', 'Began', 'Secret', 'Ends if']);
    const all = JSON.stringify(now);
    expect(all).not.toContain('means to accuse them at the moot'); // the stage ahead
    expect(now.rows[1]!.text).toBe('Mutters that the misfortune was no accident.');
    expect(now.rows[1]!.note).toContain(content.callings.dark.began.luck);
    const secret = now.rows[2]!;
    expect(secret.text).toMatch(
      new RegExp(`^Nobody knows yet\\. Seen twice, by ${q['name'] as string}\\.$`),
    );
    expect(secret.note).toMatch(
      /^The valley knows once \d+ of the other \d+ grown-ups believe it; 1 does now\.$/,
    );
  });

  it('turns known with the line that made it so, and lists the paths walked before', () => {
    const { w, p, line, walk } = valley();
    const began = w.log.find((e) => e.id === line)!.tick;
    walk('drunkard', 0, { ended: began + 7 * 1440, end: 'dry' });
    walk('coward', 0, { known: line });
    const d = darkView(w, p).dark!;
    expect(d.now!.known).toBe(true);
    expect(d.now!.rows.find((r) => r.band === 'Known')).toMatchObject({
      text: 'The valley knows: a coward.',
      why: line,
    });
    expect(d.now!.rows.some((r) => r.band === 'Began')).toBe(false); // the first stage is Now
    expect(d.past.map((r) => r.text)).toEqual([
      'The drunkard, for 7 days: has dried out, and means to stay dry.',
    ]);
  });
});

describe('the Strange ways law page', () => {
  it('lists those on its paths and says when nobody keeps strange ways', () => {
    const { w, walk, p } = valley();
    expect(strangeView(w)).toEqual({
      rows: [],
      none: 'Nobody keeps strange ways in the valley now.',
    });
    walk('prophet', 0);
    const [row] = strangeView(w).rows;
    expect(row!.text).toBe(
      `${p['name'] as string}, the prophet: has visions, and speaks of them. Secret.`,
    );
  });
});
