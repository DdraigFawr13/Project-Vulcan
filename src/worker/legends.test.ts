// P8 Slice 11 done-when (V-446, docs/LEGENDS.md): a tale's page holds what most tell beside what
// happened, how it grew with a whole line behind every "why?", and where it stands; a tale that
// names a child has no page and no link; the hall's wall and the Legends tab list what hangs, what
// was lost and how, and the dead; every tale has a name, and every one big enough for the wall a
// picture for each of its versions.
import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import { house } from '../engine/build/testhouse.ts';
import {
  addEntity,
  alive,
  createSim,
  createWorld,
  recordOf,
  step,
  taleDef,
  taleText,
  taleTitle,
  TICKS_PER_DAY,
  type EntityRow,
  type WorldState,
} from '../engine/index.ts';
import { sayOf } from '../engine/annals/say.ts';
import { writeAnnal } from '../engine/annals/season.ts';
import { marksSystem } from '../engine/marks/index.ts';
import { contextFor } from '../engine/sim/system.ts';
import { BOARD_KINDS, BOARD_LEVELS } from '../ui/boardkinds.ts';
import { landMarks, tileLandMark } from './landmarks.ts';
import { legendsView, wallView } from './legendsview.ts';
import { lineOf } from './lines.ts';
import { recapView } from './recaps.ts';
import { artOf, talePage } from './talepage.ts';

const sim = createSim(content);
const beast = taleDef(content, 'beast')!;

/** A valley whose hall has two boards of one wolf's tale: the first covered, the newer a whole pack.
 * Everyone but the last tells the pack; the last tells it as it was. */
function valley() {
  const w = createWorld(sim, 'anvil');
  const hall = house(w, content, 6, 0, 'wall-wood');
  hall['hall'] = w.begunEvent;
  const ctx = contextFor(w, sim, marksSystem);
  const folk = alive(w);
  const [a, b] = folk as [EntityRow, EntityRow];
  const [name, other] = [a['name'] as string, b['name'] as string];
  const event = ctx.emit('calendar.day', { actors: [a.id], data: { day: 1, month: 'x' } });
  const told = ctx.emit('tale.told', {
    actors: [a.id, b.id],
    causes: [event],
    data: { teller: name, listener: other, where: ' at work', tale: 'A pack.', bent: '' },
  });
  const words = JSON.stringify({ name, species: 'wolf' });
  const id = addEntity(w, 'story', {
    ...{ tale: 'beast', event, words, about: a.id, told: 9, first: [0, event, 0, told], young: 0 },
  });
  folk.forEach((p, i) =>
    addEntity(w, 'tale', {
      ...{ person: p.id, story: id, level: i === folk.length - 1 ? 1 : 3, teller: 0 },
      ...{ line: told, heard: 0, day: 0 },
    }),
  );
  const story = w.entities['story']!.find((s) => s.id === id)!;
  const board = (level: number, lost: string) => {
    const line = ctx.emit('mark.wallCarved', {
      ...{ causes: [told], actors: [b.id], data: { name: other, tale: 'x', over: '' } },
    });
    addEntity(w, 'board', {
      ...{ story: id, by: b.id, home: hall.id, level, text: taleText(content, story, level) },
      ...{ evenings: 3, last: 0, line, lost, lostLine: lost ? line : 0 },
    });
  };
  board(2, 'covered');
  board(3, '');
  return { w, hall, folk, story, ctx, name, other };
}

const line = (w: WorldState) => (e: Parameters<typeof lineOf>[2]) => lineOf(w, sim, e);
const page = (w: WorldState, id: number) => talePage(w, id, line(w));

describe("a tale's page", () => {
  it('sets what most tell beside what happened, and says who still tells it true', () => {
    const { w, story, folk, name } = valley();
    const p = page(w, story.id)!;
    expect(p.told).toBe(`“A whole pack set on ${name}, who by rights should be dead.”`);
    const last = folk.at(-1)!['name'];
    const n = folk.length;
    expect(p.knows).toBe(
      `${n - 1} of the ${n} who know it tell it so. Only ${last} tells it as it was.`,
    );
    expect(p.art).toEqual({ kind: 'beast-wolf', level: 3 });
    expect(p.truth.map((t) => t.text)).toEqual([
      line(w)(recordOf(w, story['event'] as number)!).text,
    ]);
    expect(p.when).toBe('Spring, year 1');
  });

  it('tells how it grew in order, a whole line behind each step, and where it stands', () => {
    const { w, story, name, other } = valley();
    const p = page(w, story.id)!;
    expect(p.grew.map((g) => g.text)).toEqual([
      `${name} told ${other} at work: “A whole pack set on ${name}, who by rights should be dead.”`,
      `${other} cut it on the hall wall, as “A wolf went for ${name}, who only just got away”.`,
      'A newer board went up over it.',
      `${other} cut it on the hall wall, as “A whole pack set on ${name}, who by rights should be dead”.`,
    ]);
    for (const g of p.grew) expect(recordOf(w, g.why)).toMatchObject({ data: expect.anything() });
    expect(p.stands).toBe('On the hall wall, as most tell it.');
  });

  it('takes the more bent of two versions told as much', () => {
    const { w, story, name } = valley();
    const [first, second] = w.entities['tale']!;
    w.entities['tale'] = [
      { ...first!, level: 0 },
      { ...second!, level: 3 },
    ];
    expect(page(w, story.id)!.told).toContain(`set on ${name}`);
  });

  it('is linked from what the chronicle says people tell, unless it names a child', () => {
    const { w, story } = valley();
    const said = sayOf(w, content, 0, new Map());
    const other = { section: 'numbers', text: 'One.', lines: [], weight: 0 };
    const at = { year: 1, season: 0, line: w.begunEvent };
    const annal = writeAnnal(w, { kind: 'season', title: 'x', head: 'x', ...at }, [...said, other]);
    const row = w.entities['annal']!.find((r) => r.id === annal)!;
    const links = () =>
      recapView(w, row, line(w)).sections.flatMap((s) => s.sentences.map((t) => t.tale));
    expect(links()).toEqual([story.id, undefined]);
    story['young'] = 1;
    expect(links()).toEqual([undefined, undefined]);
  });

  it('says so when nobody tells it any more, and how a board or a song leaves it', () => {
    const { w, story } = valley();
    w.entities['tale'] = [];
    const p = page(w, story.id)!;
    expect(p.knows).toBe('Nobody tells it any more.');
    expect(p.stands).toBe('On the hall wall, not as it was.');
  });

  it('gives a tale that names a child no page, no card, no board and no link from a stone', () => {
    const { w, story, hall, ctx } = valley();
    addEntity(w, 'stone', { story: story.id, x: 3, y: 3, line: ctx.world.begunEvent, year: 1 });
    const tale = () => tileLandMark(w, 3, 3, line(w)).landMark!.tale;
    expect(tale()).toBe(story.id);
    story['young'] = 1;
    expect(page(w, story.id)).toBeUndefined();
    expect(tale()).toBeUndefined();
    expect(legendsView(w, line(w)).tales).toEqual([]);
    expect(wallView(w, hall).boards).toEqual([]);
  });
});

describe('the hall wall and the Legends tab', () => {
  it('shows what hangs, by whom and how much room is left, and marks the wall on the map', () => {
    const { w, hall, story, other } = valley();
    const wall = wallView(w, hall);
    expect(wall.boards.map((b) => [b.story, b.art])).toEqual([
      [story.id, { kind: 'beast-wolf', level: 3 }],
    ]);
    expect(wall.note).toMatch(
      new RegExp(`^Cut by ${other}, as s?he told it\\. Room for \\d+ more`),
    );
    const mark = landMarks(w).find((m) => m.frame === 'mark.board')!;
    expect(mark.y).toBe(hall['y']);
    // Never on the door.
    hall['door'] = mark.y * w.map.width + mark.x;
    expect(landMarks(w).find((m) => m.frame === 'mark.board')!.x).toBe(mark.x - 1);
    for (const b of w.entities['board']!) b['lost'] = 'burned';
    expect(landMarks(w)).toEqual([]);
  });

  it('tells a first board being cut from one more, and a bare wall from one that lost its boards', () => {
    const { w, hall } = valley();
    const note = () => wallView(w, hall).note;
    const [covered, up] = w.entities['board'] as [EntityRow, EntityRow];
    const making = { ...up, id: 9999, line: 0, evenings: 1 };
    w.entities['board'] = [covered, up, making];
    expect(note()).toMatch(/ is cutting another: 1 of 3 evenings done\.$/);
    w.entities['board'] = [making];
    expect(note()).toMatch(/^No tale is cut on its wall yet\..* is cutting one: 1 of 3/);
    w.entities['board'] = [{ ...up, lost: 'burned' }];
    expect(note()).toMatch(/^No board hangs on its wall now\./);
  });

  it('keeps a lost board in the list with how it went', () => {
    const { w } = valley();
    const card = () => legendsView(w, line(w)).tales[0]!;
    expect(card().top).toBe('Hall wall · Spring, year 1');
    expect(card().lost).toBeUndefined();
    const boards = w.entities['board']!;
    Object.assign(boards[1]!, { lost: 'burned', lostLine: boards[1]!['line'] });
    expect(card().top).toBe('Lost board · Spring, year 1');
    expect(card().lost).toBe('Its board burned with the hall: spring, year 1.');
  });

  it('lists the dead, a founder as one, with a life only while one is kept', () => {
    const { w, folk, ctx, story } = valley();
    const cause = story['event'] as number;
    expect(legendsView(w, line(w)).dead).toEqual([]);
    const p = folk[2]!;
    p['status'] = 'dead';
    const died = ctx.emit('calendar.day', {
      causes: [cause],
      actors: [p.id],
      data: { day: 2, month: 'x' },
    });
    addEntity(w, 'body', { person: p.id, died, diedAt: w.tick });
    const [dead, more] = legendsView(w, line(w)).dead;
    expect(more).toBeUndefined();
    expect(dead).toMatchObject({
      person: p.id,
      why: died,
      top: 'Founder · died in spring, year 1',
    });
    expect(dead!.life).toBeUndefined();
    addEntity(w, 'life', { person: p.id, came: died, lines: [], defs: [], known: died });
    expect(legendsView(w, line(w)).dead[0]!.life).toMatch(/^Read (his|her) life$/);
  });
});

it('keeps the words of a death after its days are sealed', () => {
  const { w, ctx } = valley();
  const at = (day: number) => ctx.emit('calendar.day', { actors: [], data: { day, month: 'x' } });
  const lines = [at(2), at(3), at(4), at(5)];
  // Bodies of nobody, so nothing else of the valley holds their lines.
  for (const died of lines.slice(0, 3)) addEntity(w, 'body', { person: 0, died, diedAt: w.tick });
  step(w, sim, 9 * TICKS_PER_DAY);
  const whole = lines.map((id) => 'data' in (recordOf(w, id) ?? {}));
  expect(whole).toEqual([true, true, true, false]);
});

describe('the tales of the content', () => {
  it('have a name each, filled from their own words', () => {
    for (const def of content.tales.tales) expect(def.title ?? def.song?.[0], def.id).toBeTruthy();
    const { story, ctx, name } = valley();
    expect(taleTitle(ctx, story)).toContain(name);
    expect(taleTitle(ctx, story)).not.toMatch(/[{}]/);
  });

  it('have a picture for every version of each one big enough for the wall', () => {
    const { story } = valley();
    for (const def of content.tales.tales) {
      if (!def.wall) continue;
      expect(def.levels.length, def.id).toBeLessThanOrEqual(BOARD_LEVELS);
      const kinds = def === beast ? content.wild.predators.map((s) => ({ species: s.name })) : [{}];
      for (const words of kinds) {
        const art = artOf({ ...story, tale: def.id, words: JSON.stringify(words) }, 1)!;
        expect(BOARD_KINDS, def.id).toContain(art.kind);
      }
    }
  });
});
