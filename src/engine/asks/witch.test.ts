// P7 balance (V-369): a hedge-witch's ask nobody answers by its day is answered by the household of
// a Gifted she could teach, who takes her in for the season, citing her ask; with no such Gifted,
// or under Drive out, she walks on. Let pass, she walks on whatever the household wants. Talked
// over at her season's end, her pupil's household speaks for her for teaching them.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import {
  addEntity,
  allLines,
  clockAt,
  createSim,
  createWorld,
  step,
  submitCommand,
  withoutAccidents,
  type EntityRow,
} from '../index.ts';
import { stanceOf } from '../band/welcome.ts';
import { giftSystem } from '../gift/system.ts';
import { giftOf } from '../gift/tables.ts';
import { contextFor } from '../sim/system.ts';
import { comes } from './witch.ts';

const content = withoutAccidents(game);
type World = ReturnType<typeof createWorld>;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const askOf = (w: World) => (w.entities['ask'] ?? []).find((a) => a['source'] === 'wanderer')!;

/** smoke/1 with a hedge-witch of life walked to the green and asking; `pupil` is a grown band
 * member made Gifted of life, untaught. */
function asking() {
  const sim = createSim(content);
  const w = createWorld(sim, 'smoke/1');
  giftSystem.run!(contextFor(w, sim, giftSystem));
  const pupil = (w.entities['person'] ?? [])[0]!;
  Object.assign(giftOf(w, pupil.id)!, { tier: 'gifted', school: 'life', power: 4 });
  const ctx = contextFor(w, sim, giftSystem);
  const why = { school: 'life', cite: w.begunEvent, why: 'test' };
  const witch = comes(ctx, ctx.rng(), why)!;
  for (let k = 0; k < 40 && !lines(w, 'witch.asked').length; k += 1) step(w, sim, 60);
  return { sim, w, witch, pupil };
}

/** The ask's day comes and goes with nobody answering. */
function unanswered(sim: ReturnType<typeof createSim>, w: World) {
  askOf(w)['due'] = w.tick + 1;
  step(w, sim, 3);
}

const law = (w: World, setting: string) =>
  addEntity(w, 'law', { law: 'strange-ways', setting, line: w.begunEvent, changed: w.tick });

describe('a hedge-witch nobody answers', () => {
  it('is taken in by the household of a Gifted she can teach, citing her ask', () => {
    const { sim, w, witch, pupil } = asking();
    const ask = askOf(w);
    unanswered(sim, w);
    const [kept] = lines(w, 'witch.kept');
    expect(kept!.causes).toEqual([ask['line']]);
    expect(kept!.actors).toEqual([witch.id, pupil.id]);
    expect(lines(w, 'ask.unanswered')).toEqual([]);
    expect(witch['status']).toBe('alive');
    expect(witch['guest']).toBeGreaterThan(w.tick);
    expect([ask['state'], ask['answer']]).toEqual(['taken', kept!.id]);
  });

  it("is kept by a grown-up of a child pupil's household when no parent is on record", () => {
    const { sim, w, witch, pupil } = asking();
    const head = (w.entities['person'] ?? []).find(
      (q) => q['status'] === 'alive' && q.id !== pupil.id,
    )!;
    const year = clockAt(w.tick, content.calendar).year;
    Object.assign(pupil, { born: year - 6, mother: 0, father: 0, household: head.id });
    unanswered(sim, w);
    const [kept] = lines(w, 'witch.kept');
    expect(kept!.actors).toEqual([witch.id, head.id, pupil.id]);
  });

  it('walks on with no Gifted to teach, under Drive out, or when let pass', () => {
    const cases: ((w: World, pupil: EntityRow) => void)[] = [
      (w, pupil) => Object.assign(giftOf(w, pupil.id)!, { tier: 'none' }),
      (w) => law(w, 'drive'),
      (w) => submitCommand(w, { tick: w.tick + 1, kind: 'passAsk', data: { ask: askOf(w).id } }),
    ];
    for (const set of cases) {
      const { sim, w, witch, pupil } = asking();
      set(w, pupil);
      unanswered(sim, w);
      expect(lines(w, 'witch.kept')).toEqual([]);
      expect(witch['status']).toBe('stranger');
    }
  });
});

describe('a hedge-witch talked over', () => {
  it("has her pupil's household speak for her, naming the pupil", () => {
    const { w, witch, pupil } = asking();
    const before = stanceOf(w, content, pupil, witch, false);
    giftOf(w, pupil.id)!['by'] = witch.id;
    const after = stanceOf(w, content, pupil, witch, false);
    const word = `taught ${pupil['name'] as string} the gift`;
    expect(before.pros).not.toContain(word);
    expect(after.pros).toContain(word);
    expect(after.for).toBe(true);
  });
});
