// 6E Slice 8 (V-329): the marks on the land for the map and their tile pages. The test tool's row
// of marks gives one of each frame (the hanged only as a shroud); a mark that falls leaves the map;
// a tap on the gibbet says who hangs there, since when and how long it stands, with its line; the
// camp's page stays the dark marks'.
import { describe, expect, it } from 'vitest';
import { createSim, createWorld, emit, templatesOf } from '../engine/index.ts';
import { contextFor } from '../engine/sim/system.ts';
import { marksSystem } from '../engine/marks/index.ts';
import { content } from '../content/index.ts';
import { landMarks, tileLandMark } from './landmarks.ts';

const lineOf = (e: { id: number }) => ({ id: e.id, text: `line ${e.id}` }) as never;

function valley() {
  const sim = createSim(content);
  const w = createWorld(sim, 'anvil');
  const cause = emit(w, templatesOf(sim.content.events), 'calendar.day', {
    actors: [],
    data: { day: 1, month: 'x' },
  });
  marksSystem.commands!['raiseMarks']!(
    contextFor(w, sim, marksSystem),
    { kind: 'raiseMarks', tick: 0, seq: 0, data: { x: 10, y: 20 } } as never,
    cause,
  );
  return { w, cause };
}

describe('the marks on the land', () => {
  it('draws nothing in a valley with none', () => {
    expect(landMarks(createWorld(createSim(content), 'anvil'))).toEqual([]);
  });

  it('draws one of each mark, and a fallen one leaves the map', () => {
    const { w } = valley();
    expect(landMarks(w).map((m) => m.frame)).toEqual([
      'mark.gibbet.hung',
      'mark.stocks',
      'mark.cairn',
      'mark.carved',
      'mark.camp',
      'mark.cell',
    ]);
    expect(landMarks(w)[0]).toMatchObject({ x: 10, y: 20 });
    w.entities['gibbet']![0]!['down'] = 1;
    expect(landMarks(w)[0]!.frame).toBe('mark.gibbet');
    w.entities['stocks']![0]!['fell'] = 1;
    expect(landMarks(w).map((m) => m.frame)).not.toContain('mark.stocks');
  });

  it("opens a mark's page with its words and line; the camp's is the dark marks'", () => {
    const { w, cause } = valley();
    const gibbet = tileLandMark(w, 10, 20, lineOf).landMark!;
    expect(gibbet.title).toBe('The gibbet');
    expect(gibbet.text).toMatch(
      /^Someone hangs on the gibbet by the green, a warning to all, since Day/,
    );
    expect(gibbet.does).toMatch(/feel dread/);
    expect(gibbet.line).toMatchObject({ id: cause });
    expect(tileLandMark(w, 11, 20, lineOf).landMark!.title).toBe('The stocks');
    expect(tileLandMark(w, 15, 20, lineOf).landMark!.title).toBe('An empty cell');
    expect(tileLandMark(w, 14, 20, lineOf)).toEqual({});
    expect(tileLandMark(w, 16, 20, lineOf)).toEqual({});
  });
});
