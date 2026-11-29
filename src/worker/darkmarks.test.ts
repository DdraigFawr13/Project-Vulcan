// 6E Slice 5 part 2 (V-263 q5 A): the player's map marks. Camp smoke over the camp, dashed until
// the valley finds it; night lights at a cult's stone only while its prophet walks on; a sack
// where taken food is hidden, known once its keeper's path is; each tile's page gives the words
// and the line behind the mark. Nothing marks a valley with none of these.
import { describe, expect, it } from 'vitest';
import {
  addEntity,
  createSim,
  createWorld,
  layItem,
  stoneKey,
  type EntityRow,
} from '../engine/index.ts';
import { content } from '../content/index.ts';
import { darkMarks, tileDark } from './darkmarks.ts';

function valley() {
  const w = createWorld(createSim(content), 'anvil');
  const p = (w.entities['person'] ?? []).find((x) => x['status'] === 'alive') as EntityRow;
  return { w, p, line: w.begunEvent };
}

const lineOf = (e: { id: number }) => ({ id: e.id, text: `line ${e.id}` }) as never;

describe('the dark marks on the map', () => {
  it('marks nothing in a valley with no camp, cult or stash', () => {
    expect(darkMarks(valley().w)).toEqual([]);
  });

  it('marks the camp, dashed while secret and plain once found, with its line on the tile', () => {
    const { w, line } = valley();
    const camp = addEntity(w, 'camp', {
      ...{ x: 40, y: 12, where: 'wood north of the green', line, since: 0, food: 0, known: 0 },
      ...{ hungry: 0, raided: 0, poached: 0, helped: 0, joined: 0, tell: [], tellLines: [] },
      ...{ told: 0, toldBy: 0, deeds: '', ended: 0 },
    });
    expect(darkMarks(w)).toEqual([
      expect.objectContaining({ kind: 'camp', x: 40, y: 12, known: false, why: line }),
    ]);
    const page = tileDark(w, 40, 12, lineOf).dark!;
    expect(page.text).toBe(
      'Camp smoke: outlaws live here, in the wood north of the green. Secret: nobody knows yet.',
    );
    expect(page.line).toMatchObject({ id: line });
    expect(tileDark(w, 41, 12, lineOf)).toEqual({});
    w.entities['camp']!.find((c) => c.id === camp)!['known'] = line;
    expect(darkMarks(w)[0]!.known).toBe(true);
    expect(tileDark(w, 40, 12, lineOf).dark!.text).toMatch(/The valley knows\.$/);
  });

  it('lights a cult stone only while its path is walked, and marks a stash by its keeper', () => {
    const { w, p, line } = valley();
    const path = addEntity(w, 'path', {
      ...{ person: p.id, path: 'prophet', stage: 2, since: 0, line, opened: line, how: 'luck' },
      ...{ fed: 0, feedLine: line, known: 0, seen: 0, rich: 0, ended: 0, end: '', about: 0 },
    });
    const creed = addEntity(w, 'creed', {
      ...{ faith: 'cult', name: 'the Watchers', title: '', kind: '', shrine: 0, line },
      ...{ priest: p.id, named: line, cult: path },
    });
    (w.systems['dark'] ??= {})[stoneKey(creed)] = 12 * w.map.width + 30 + 1;
    layItem(
      w,
      { kind: 'bread', count: 3, x: 5, y: 6, z: 0, made: line },
      { owner: p.id, state: 'hid' },
    );
    const marks = darkMarks(w);
    expect(marks.map((m) => [m.kind, m.x, m.y, m.known])).toEqual([
      ['lights', 30, 12, false],
      ['stash', 5, 6, false],
    ]);
    expect(marks[1]!.text).toBe(
      `A stash: 3 loaves of bread, taken and hidden here by ${p['name'] as string}.`,
    );
    const row = w.entities['path']!.find((r) => r.id === path)!;
    row['known'] = line;
    expect(darkMarks(w).every((m) => m.known)).toBe(true);
    row['ended'] = 1;
    expect(darkMarks(w).map((m) => [m.kind, m.known])).toEqual([['stash', true]]);
  });
});
