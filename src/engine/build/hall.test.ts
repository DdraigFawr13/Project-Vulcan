// 6D Slice 3 part B done-when (V-248): moots running too full for the hall bring it a room, with a
// line citing them; from the Village stage a moot's crowd outside brings a new hall that cites it,
// and once built it is the hall; a slack week puts a common work first for the season.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  allLines,
  clockAt,
  createSim,
  createWorld,
  emit,
  hallOf,
  housesOf,
  newHallOf,
  planRank,
  plansOf,
  step,
  TICKS_PER_DAY,
  type EntityRow,
} from '../index.ts';

const sim = createSim(content);
type World = ReturnType<typeof createWorld>;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const HOUR = 60;
const { moot } = content.colony;

/** Gwerin's first week (the cottage and one room, none still going up), run once; each test works
 * on its own copy. Smoke/1 had a second room planned by day 7 once walking was 70% of full speed
 * (V-270), which holds the hall's own room back; of 12 seeds tallow, gwerin and anvil hold the
 * tests (searched 2026-11-30). Since pastimes (6U Slice 2) tallow, anvil, kiln and quarry have a room
 * still going up by day 7; gwerin holds (searched 2026-12-02). */
let base: World | undefined;
function early(): World {
  if (!base) {
    base = createWorld(sim, 'gwerin');
    base.map.known.fill(1);
    step(base, sim, 7 * TICKS_PER_DAY);
  }
  return structuredClone(base);
}

/** A copy whose first built house is the hall, as if the band had all moved out. */
function withHall(): { w: World; hall: EntityRow } {
  const w = early();
  const hall = housesOf(w).find((h) => !h['of'] && h['state'] === 'built' && !h['inn'])!;
  expect(hall).toBeDefined();
  // Made the hall now: the founders' rooms are older, not rooms it added.
  hall['hall'] = newLine(w);
  return { w, hall };
}

/** A held moot row, as colony leaves one, with `outside` standing outside and line `line`. */
function heldMoot(w: World, outside: number[], line: number): number {
  return addEntity(w, 'moot', {
    ...{ kind: 'moot', day: 0, state: 'held', called: outside, there: [1, 2], outside },
    ...{ grudged: [], protest: '', room: 8, line, law: '', talk: 0, lean: 0, heard: [] },
    ...{ said: [], at: w.tick },
  });
}

/** `n` people standing outside: ids 11 on. */
const outsideOf = (n: number) => Array.from({ length: n }, (_, k) => 11 + k);
const { outside, running } = content.town.hall;

/** A fresh line, standing for a room's or a moot's. */
const newLine = (w: World): number =>
  emit(w, sim.templates, 'market.day', { causes: [], data: { carts: '1 cart', places: 'here' } });

/** A built room the hall added, as growHall leaves one (V-268: the room comes before a new hall). */
function addRoom(w: World, hall: EntityRow): EntityRow {
  const room = housesOf(w).find((h) => h.id !== hall.id && h['state'] === 'built')!;
  const line = newLine(w);
  Object.assign(room, { of: hall.id, line, built: line });
  return room;
}

describe('the hall', () => {
  it(`adds a room after ${running} moot(s) with ${outside} or more outside, citing them, once`, () => {
    const { w, hall } = withHall();
    const said = allLines(w)
      .slice(-running)
      .map((e) => e.id);
    for (const line of said) heldMoot(w, outsideOf(outside), line);
    step(w, sim, HOUR);
    const room = lines(w, 'build.hallRoom').at(-1)!;
    expect(room.causes).toEqual(expect.arrayContaining(said));
    expect(housesOf(w).some((h) => h['of'] === hall.id && h['line'] === room.id)).toBe(true);
    step(w, sim, 2 * HOUR);
    expect(lines(w, 'build.hallRoom')).toHaveLength(1);
  });

  it('has no room while fewer stand outside', () => {
    const { w } = withHall();
    heldMoot(w, outsideOf(outside - 1), allLines(w).at(-1)!.id);
    step(w, sim, HOUR);
    expect(lines(w, 'build.hallRoom')).toHaveLength(0);
  });

  it('sites a new hall at Village once its room is full too, which becomes the hall', () => {
    const { w, hall } = withHall();
    const village = content.town.stages.findIndex((s) => s.id === content.town.hall.stage);
    w.systems['town'] = { ...w.systems['town'], stage: village };
    // A crowd with no room added yet brings the room, not a new hall.
    heldMoot(w, outsideOf(outside), allLines(w).at(-1)!.id);
    step(w, sim, HOUR);
    expect(newHallOf(w)).toBeUndefined();
    addRoom(w, hall);
    const said = newLine(w);
    heldMoot(w, outsideOf(outside), said);
    step(w, sim, HOUR);
    const sited = lines(w, 'build.newHall').at(-1)!;
    expect(sited.causes).toContain(said);
    expect(sited.data['why']).toMatch(new RegExp(`${outside} of ${outside + 2} standing outside`));
    // On the green's edge (6D review q2).
    expect(sited.data['where']).toMatch(/on the green's edge/);
    const next = newHallOf(w)!;
    expect(next['size']).toBe(content.town.hall.size);
    Object.assign(next, { state: 'built', built: sited.id });
    step(w, sim, HOUR);
    expect(hallOf(w)!.id).toBe(next.id);
    expect(hall['hall']).toBe(0);
    expect(lines(w, 'build.hallMoved').at(-1)!.causes).toContain(sited.id);
  });
});

/** A copy at Village whose new hall was just planned on the moot's evening. */
function hallPlanned(): World {
  const { w, hall } = withHall();
  addRoom(w, hall);
  // On to the moot's evening.
  for (;;) {
    const c = clockAt(w.tick, content.calendar);
    const day = Math.floor(w.tick / TICKS_PER_DAY);
    if (day % moot.every === moot.on && c.hour === moot.hour - 1) break;
    step(w, sim, HOUR - (w.tick % HOUR) || HOUR);
  }
  // Last week's moot overflowed and the town is a village: the new hall is planned tonight.
  heldMoot(w, outsideOf(outside), newLine(w));
  const village = content.town.stages.findIndex((s) => s.id === content.town.hall.stage);
  w.systems['town'] = { ...w.systems['town'], stage: village };
  step(w, sim, HOUR);
  expect(newHallOf(w)?.['state']).toBe('plan');
  return w;
}

describe('slack-season work', () => {
  it('puts the waiting new hall first for the season after an idle week, then back', () => {
    const w = hallPlanned();
    // A road already laid is no work waiting (6D review q1: roads end `built`, never `laid`).
    addEntity(w, 'road', {
      ...{ from: 'a', to: 'b', tiles: [1, 2], walks: 9, state: 'built', line: 0, laid: 0 },
      kind: '',
    });
    // An idle week before the moot is held.
    Object.assign(w.systems['people']!, { idleMin: 500, workMin: 1000 });
    step(w, sim, (moot.hours + moot.wait + 1) * HOUR);
    const said = lines(w, 'colony.slackWork').at(-1)!;
    expect(said.causes).toContain(w.entities['moot']!.at(-1)!['line']);
    expect(said.data['kind']).toBe(content.town.hall.name);
    const row = (w.entities['want'] ?? []).find((r) => r['kind'] === 'hall')!;
    expect(row['level']).toBe(1);
    expect(row['line']).toBe(said.id);
    row['until'] = w.tick + 1;
    step(w, sim, HOUR);
    expect(row['level']).toBe(content.town.hall.start);
    expect(lines(w, 'build.slackOver').at(-1)!.causes).toContain(said.id);
  });
});

describe('the Hall row', () => {
  it("ranks the new hall's plans by the Hall row, not the Houses row", () => {
    const w = hallPlanned();
    const next = newHallOf(w)!;
    const plan = plansOf(w).find((p) => p['house'] === next.id)!;
    expect(plan).toBeDefined();
    for (const [kind, level] of [
      ['hall', 1],
      ['house', 4],
    ] as const)
      addEntity(w, 'want', { kind, level, line: 0 });
    expect(planRank(w, content)(plan)).toBe(1);
  });
});
