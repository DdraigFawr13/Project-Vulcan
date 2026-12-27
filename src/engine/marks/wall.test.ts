// P8 Slice 11 done-when (V-446, V-449, docs/LEGENDS.md): a board says its carver's version and
// teaches it, a stone still teaches the truth; no child's tale; one a season; a new hall takes the
// three most told; a fire takes timber walls' boards only; what the wall tells is never let go.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  alive,
  allLines,
  createSim,
  createWorld,
  TICKS_PER_DAY,
  type EntityRow,
} from '../index.ts';
import { house } from '../build/testhouse.ts';
import { mark } from '../lives/keep.ts';
import { memoriesOf } from '../needs/index.ts';
import { contextFor } from '../sim/system.ts';
import { taleDef, talesSystem, taleText } from '../tales/index.ts';
import { forget } from '../tales/tell.ts';
import { noteFirst } from '../tales/tables.ts';
import { namesChild, newStory } from '../tales/young.ts';
import { marksSystem } from './system.ts';
import { beginBoard } from './wall.ts';

type World = ReturnType<typeof createWorld>;
const sim = createSim(content);
const W = content.tales.marks.wall;
const DAY = TICKS_PER_DAY;
const SEASON =
  (content.calendar.daysPerMonth * content.calendar.monthsPerYear) /
  content.calendar.seasons.length;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const boards = (w: World): EntityRow[] => w.entities['board'] ?? [];

/** Runs the marks at hour `h` of day `day`. */
function runAt(w: World, day: number, h: number): void {
  w.tick = day * DAY + h * 60;
  marksSystem.run!(contextFor(w, sim, marksSystem));
}

/** A valley with a hall of `wall`, everyone out of it, on the last day of its first season. */
function valley(wall = 'wall-stone') {
  const w = createWorld(sim, 'anvil');
  const hall = house(w, content, 6, 0, wall);
  hall['hall'] = w.begunEvent;
  const folk = alive(w);
  for (const p of folk) Object.assign(p, { x: 1, y: 1, z: 0, doing: 'idle' });
  w.tick = (SEASON - 1) * DAY;
  return { w, hall, folk, ctx: contextFor(w, sim, marksSystem) };
}
type Valley = ReturnType<typeof valley>;

/** A tale `id` told by `folk` at `level`, about the first of them. */
function tell(v: Valley, id: string, folk: EntityRow[], level: number, told = 5): EntityRow {
  const { w, ctx } = v;
  const [a, b] = v.folk;
  const line = ctx.emit('calendar.day', { actors: [a!.id], data: { day: 1, month: 'x' } });
  const words = JSON.stringify({ name: a!['name'], other: b!['name'], species: 'wolf', where: '' });
  const row = addEntity(w, 'story', {
    ...{ tale: id, event: line, words, about: a!.id, told, first: [], young: 0 },
  });
  const story = w.entities['story']!.find((s) => s.id === row)!;
  const day = Math.floor(w.tick / DAY);
  for (const p of folk)
    addEntity(w, 'tale', {
      ...{ person: p.id, story: row, level, teller: 0, line, heard: day, day },
    });
  return story;
}

const heldBy = (w: World, p: EntityRow, s: EntityRow) =>
  w.entities['tale']!.find((t) => t['person'] === p.id && t['story'] === s.id);
const skill = (w: World, p: EntityRow) =>
  w.entities['skill']!.find((s) => s['person'] === p.id && s['skill'] === W.skill)!;

/** Begins the season's board and gives its carver the free evenings it takes, from `day`. */
function carve(v: Valley, day = SEASON - 1): EntityRow {
  const { w } = v;
  runAt(w, day, W.hour);
  const by = w.entities['person']!.find((p) => p.id === boards(w).at(-1)!['by'])!;
  by['doing'] = 'relax';
  for (let k = 0; k < W.evenings; k += 1) runAt(w, day + k + 1, 20);
  by['doing'] = 'idle';
  return boards(w).at(-1)!;
}

/** A board already hung in `home` of a tale told `told` times. */
function hung(v: Valley, home: EntityRow, told: number, lost = ''): EntityRow {
  const story = tell(v, 'beast', [], 1, told);
  const id = addEntity(v.w, 'board', {
    ...{ story: story.id, by: v.folk[0]!.id, home: home.id, level: 1, text: `Board ${told}.` },
    ...{ evenings: 3, last: 0, line: story['event'] as number, lost, lostLine: 0 },
  });
  return boards(v.w).find((b) => b.id === id)!;
}

/** `p` stands inside `h`, awake. */
const inside = (p: EntityRow, h: EntityRow) =>
  Object.assign(p, { x: (h['x'] as number) + 1, y: (h['y'] as number) + 1, z: 0, doing: 'idle' });

describe('the hall wall', () => {
  it("is carved by the best hand who tells it, in that hand's own version, and teaches it", () => {
    const v = valley();
    const { w, hall, folk } = v;
    const newcomer = folk.at(-1)!;
    const tellers = folk.slice(0, -1);
    // The best hand of all never heard it, so the best of those who tell it carves.
    for (const [k, p] of folk.entries()) skill(w, p)['level'] = k;
    const story = tell(v, 'beast', tellers, 1);
    const carver = tellers.at(-1)!;
    heldBy(w, carver, story)!['level'] = 3;
    const board = carve(v);
    const def = taleDef(content, 'beast')!;
    expect(board).toMatchObject({ by: carver.id, home: hall.id, level: 3 });
    expect(board['text']).toBe(taleText(content, story, 3));
    expect(board['text']).not.toBe(taleText(content, story, def.truth));
    const [line] = lines(w, 'mark.wallCarved');
    expect(line!.causes).toContain(story['event']);
    // Whoever it shows is told of for good (engine lives).
    w.entities['life'] = [];
    addEntity(w, 'life', { person: folk[0]!.id, came: 0, lines: [], defs: [], known: 0 });
    mark(w, line!);
    expect(w.entities['life'][0]!['known']).toBe(line!.id);
    // The board keeps its words when its carver's telling changes.
    heldBy(w, carver, story)!['level'] = 0;
    // Inside the hall, one who never heard it learns it as carved; one who holds it keeps theirs.
    inside(newcomer, hall);
    inside(tellers[0]!, hall);
    runAt(w, SEASON + 5, 10);
    expect(heldBy(w, newcomer, story)!['level']).toBe(3);
    expect(heldBy(w, tellers[0]!, story)!['level']).toBe(1);
    const read = lines(w, 'mark.wallRead');
    expect(read.map((e) => e.actors)).toEqual([[newcomer.id]]);
    expect(read[0]!.data['tale']).toBe(board['text']);
    // A stone of the same tale still teaches what happened.
    w.entities['tale'] = w.entities['tale']!.filter((t) => t['person'] !== newcomer.id);
    addEntity(w, 'stone', { story: story.id, x: 3, y: 3, line: line!.id, year: 1 });
    Object.assign(newcomer, { x: 3, y: 3 });
    runAt(w, SEASON + 5, 11);
    expect(heldBy(w, newcomer, story)!['level']).toBe(def.truth);
  });

  it('takes the weightiest, one a season, another kind than the last, and no tale of a child', () => {
    const v = valley();
    const { w, folk } = v;
    const child = folk.at(-1)!;
    const beast = tell(v, 'beast', folk, 1, 90);
    const deaths = [tell(v, 'death', folk, 1, 9), tell(v, 'death', folk, 1, 2)];
    // Told by half at most, or of a child: never.
    tell(v, 'dragon-killed', folk.slice(0, Math.floor(folk.length / 2)), 1);
    tell(v, 'dragon-killed', folk, 1)['young'] = 1;
    expect(carve(v)['story']).toBe(deaths[0]!.id);
    beginBoard(v.ctx);
    expect(boards(w).filter((b) => !b['line'])).toHaveLength(1);
    w.entities['board'] = boards(w).filter((b) => b['line']);
    // The other death is weightier, but the last board was a death.
    expect(carve(v, 2 * SEASON - 1)['story']).toBe(beast.id);
    expect(carve(v, 3 * SEASON - 1)['story']).toBe(deaths[1]!.id);
    runAt(w, 4 * SEASON - 1, W.hour);
    expect(boards(w)).toHaveLength(3);
    // Only the last board's kind left: it will do.
    const third = tell(v, 'death', folk, 1);
    expect(carve(v, 5 * SEASON - 1)['story']).toBe(third.id);
    // A name in the words counts as theirs only as a whole word.
    const words = (name: string) => JSON.stringify({ died: `Bran and ${name} died` });
    expect(namesChild(v.ctx, words(child['name'] as string))).toBe(false);
    child['born'] = 1;
    expect(namesChild(v.ctx, words(child['name'] as string))).toBe(true);
    expect(namesChild(v.ctx, words(`${child['name'] as string}wick`))).toBe(false);
    // A feast's song may be called after whom it is about: "{one} at the Long Table".
    const feast = taleDef(content, 'feast')!;
    const begun = (about: EntityRow) =>
      newStory(v.ctx, feast, [v.w.begunEvent, 1], '{}', about.id)['young'];
    expect([begun(child), begun(v.folk[1]!)]).toEqual([1, 0]);
  });

  it('a full wall loses its least-told board under the new one', () => {
    const v = valley();
    const old = Array.from({ length: 11 }, (_, k) => hung(v, v.hall, k === 4 ? 1 : 10 + k));
    // Another kind than the boards', so it is picked.
    tell(v, 'death', v.folk, 1);
    const board = carve(v);
    expect(old.filter((b) => b['lost']).map((b) => b.id)).toEqual([old[4]!.id]);
    expect(old[4]).toMatchObject({ lost: 'covered', lostLine: board['line'] });
    expect(lines(v.w, 'mark.wallCarved')[0]!.data['over']).toContain('Board 1.');
  });

  it('a new hall takes the three most told; the rest stay on the old house', () => {
    const v = valley();
    const { w, hall } = v;
    const all = [4, 9, 2, 7, 5].map((told) => hung(v, hall, told));
    runAt(w, SEASON, 9);
    const next = house(w, content, 14, 0);
    Object.assign(hall, { hall: 0 });
    next['hall'] = w.begunEvent;
    runAt(w, SEASON, 10);
    expect(all.map((b) => b['home'] === next.id)).toEqual([false, true, false, true, true]);
    expect(lines(w, 'mark.wallMoved')[0]!.data).toMatchObject({ more: ' And 2 more.' });
    // Who lives in the old house still reads the two there.
    const p = inside(v.folk[0]!, hall);
    runAt(w, SEASON, 11);
    expect(heldBy(w, p, { id: all[0]!['story'] } as EntityRow)).toBeDefined();
    expect(heldBy(w, p, { id: all[1]!['story'] } as EntityRow)).toBeUndefined();
  });

  it.each([
    ['wall-wood', 'burned'],
    ['wall-stone', ''],
  ])('a burnt hall of %s: its boards are "%s"', (wall, lost) => {
    const v = valley(wall);
    const { w, hall } = v;
    const board = hung(v, hall, 3);
    addEntity(w, 'burnt', { house: hall.id, line: w.begunEvent, at: w.tick });
    // What the fire does to a house (engine blaze): timber walls fall, stone ones stand.
    for (const p of w.entities['plan']!)
      if (p['part'] === 'wall-wood' || p['part'] === 'floor-wood') p['state'] = 'plan';
    runAt(w, SEASON, 9);
    expect(board['lost']).toBe(lost);
    expect(lines(w, 'mark.wallBurned')).toHaveLength(lost ? 1 : 0);
  });

  it('is gone over at the first moot of a season, and stings or pleases whom it shows', () => {
    const v = valley();
    const { w, hall, folk } = v;
    const board = hung(v, hall, 3);
    Object.assign(board, { level: 3, text: `A whole pack set on ${folk[0]!['name'] as string}.` });
    const there = folk.slice(0, 2).map((p) => p.id);
    const held = (day: number) => {
      const line = v.ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
      addEntity(w, 'moot', {
        ...{ kind: 'moot', day, state: 'held', called: there, there, outside: [], grudged: [] },
        ...{ protest: '', room: 9, line, law: '', talk: 0, lean: 0, heard: [], said: [] },
        at: day * DAY + 18 * 60,
      });
      runAt(w, day, 18);
    };
    held(SEASON + 1);
    const felt = (p: EntityRow) =>
      memoriesOf(w, p.id).some((m) => m['memory'] === W.stung || m['memory'] === W.proud);
    expect(memoriesOf(w, folk[0]!.id).some((m) => m['memory'] === W.stung)).toBe(true);
    expect(folk.slice(1).some(felt)).toBe(false);
    expect(heldBy(w, folk[1]!, { id: board['story'] } as EntityRow)!['level']).toBe(3);
    held(SEASON + 8);
    expect(lines(w, 'mark.wallTold')).toHaveLength(1);
    held(2 * SEASON + 1);
    expect(lines(w, 'mark.wallTold')).toHaveLength(2);
  });

  it('is gone over at a feast in the hall, and stings both of a feud', () => {
    const v = valley();
    const { w, hall, folk } = v;
    const [a, b, c] = folk;
    const board = hung(v, hall, 3);
    const story = w.entities['story']!.find((s) => s.id === board['story'])!;
    const actors = [a!.id, b!.id];
    const event = v.ctx.emit('calendar.day', { actors, data: { day: 1, month: 'x' } });
    Object.assign(story, { tale: 'turning-feud', event });
    board['text'] = `${a!['name'] as string}'s house and ${b!['name'] as string}'s do not speak.`;
    w.tick = (SEASON + 1) * DAY + 18 * 60;
    addEntity(w, 'feast', {
      ...{ line: 0, year: 1, state: 'eaten', start: 1, there: [a!.id, b!.id, c!.id], couple: [] },
      ...{ on: SEASON + 1, holy: 0, lean: 0 },
      eaten: v.ctx.emit('calendar.day', { data: { day: 1, month: 'x' } }),
    });
    runAt(w, SEASON + 1, 18);
    expect(lines(w, 'mark.wallTold')[0]!.data['gathering']).toBe(W.words.feast);
    const stung = (p?: EntityRow) => memoriesOf(w, p!.id).some((m) => m['memory'] === W.stung);
    expect([a, b, c].map(stung)).toEqual([true, true, false]);
  });

  it('keeps a story the wall tells when nobody holds it, and the line each version began with', () => {
    const v = valley();
    const { w } = v;
    const { story: told } = hung(v, v.hall, 3);
    const story = w.entities['story']!.find((s) => s.id === told)!;
    tell(v, 'beast', [], 1);
    forget(contextFor(w, sim, talesSystem));
    expect(w.entities['story']!.map((s) => s.id)).toEqual([story.id]);
    noteFirst(story, 2, 7);
    noteFirst(story, 2, 9);
    noteFirst(story, 1, 5);
    expect(story['first']).toEqual([0, 5, 7]);
  });
});
