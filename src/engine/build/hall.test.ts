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
  hallOf,
  housesOf,
  newHallOf,
  step,
  TICKS_PER_DAY,
  type EntityRow,
} from '../index.ts';

const sim = createSim(content);
type World = ReturnType<typeof createWorld>;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const HOUR = 60;
const { moot } = content.colony;

/** Smoke's first week (the cottage and one room), run once; each test works on its own copy. */
let base: World | undefined;
function early(): World {
  if (!base) {
    base = createWorld(sim, 'smoke/1');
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
  hall['hall'] = hall['built'] as number;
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

describe('the hall', () => {
  it('adds a room after moots running with 3 or more outside, citing them, once', () => {
    const { w, hall } = withHall();
    const said = allLines(w)
      .slice(-2)
      .map((e) => e.id);
    const crowd = [11, 12, 13].slice(0, content.town.hall.outside);
    heldMoot(w, crowd, said[0]!);
    heldMoot(w, crowd, said[1]!);
    step(w, sim, HOUR);
    const room = lines(w, 'build.hallRoom').at(-1)!;
    expect(room.causes).toEqual(expect.arrayContaining(said));
    expect(housesOf(w).some((h) => h['of'] === hall.id && h['line'] === room.id)).toBe(true);
    step(w, sim, 2 * HOUR);
    expect(lines(w, 'build.hallRoom')).toHaveLength(1);
  });

  it('has no room from one full moot', () => {
    const { w } = withHall();
    heldMoot(w, [11, 12, 13], allLines(w).at(-1)!.id);
    step(w, sim, HOUR);
    expect(lines(w, 'build.hallRoom')).toHaveLength(0);
  });

  it('sites a new hall at Village citing the crowd outside, which becomes the hall', () => {
    const { w, hall } = withHall();
    const said = allLines(w).at(-1)!.id;
    heldMoot(w, [11], said);
    step(w, sim, HOUR);
    expect(newHallOf(w)).toBeUndefined();
    const village = content.town.stages.findIndex((s) => s.id === content.town.hall.stage);
    w.systems['town'] = { ...w.systems['town'], stage: village };
    step(w, sim, HOUR);
    const sited = lines(w, 'build.newHall').at(-1)!;
    expect(sited.causes).toContain(said);
    expect(sited.data['why']).toMatch(/1 of 3 standing outside/);
    const next = newHallOf(w)!;
    expect(next['size']).toBe(content.town.hall.size);
    Object.assign(next, { state: 'built', built: sited.id });
    step(w, sim, HOUR);
    expect(hallOf(w)!.id).toBe(next.id);
    expect(hall['hall']).toBe(0);
    expect(lines(w, 'build.hallMoved').at(-1)!.causes).toContain(sited.id);
  });
});

describe('slack-season work', () => {
  it('puts the waiting new hall first for the season after an idle week, then back', () => {
    const { w } = withHall();
    // On to the moot's evening.
    for (;;) {
      const c = clockAt(w.tick, content.calendar);
      const day = Math.floor(w.tick / TICKS_PER_DAY);
      if (day % moot.every === moot.on && c.hour === moot.hour - 1) break;
      step(w, sim, HOUR - (w.tick % HOUR) || HOUR);
    }
    // Last week's moot overflowed and the town is a village: the new hall is planned tonight.
    const last = w.entities['moot']!.at(-1)!;
    last['outside'] = [11];
    const village = content.town.stages.findIndex((s) => s.id === content.town.hall.stage);
    w.systems['town'] = { ...w.systems['town'], stage: village };
    step(w, sim, HOUR);
    expect(newHallOf(w)?.['state']).toBe('plan');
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
