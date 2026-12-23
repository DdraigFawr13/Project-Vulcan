// V-402 (the blind playtest's note F6, docs/playtest/): a hunger line says what kept them from
// eating and cites it, so "why?" does not end at the meal before.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import { addEntity, allLines, createSim, createWorld, step } from '../index.ts';
import { itemsOf } from '../goods/index.ts';
import { hungerOf } from './hunger.ts';
import { runNeeds, needOf } from './needs.ts';
import type { SystemContext } from '../sim/index.ts';

const sim = createSim(content);

/** A world an hour in, its first person, two real lines to cite, and a hungry hour for them. */
function setup() {
  const w = createWorld(sim, 'anvil');
  step(w, sim, 60);
  const p = w.entities['person']![0]!;
  const [met, cause] = allLines(w).slice(-2);
  const said: { type: string; causes: readonly number[]; word: unknown }[] = [];
  const ctx = {
    ...{ world: w, content, state: {}, hooks: {} },
    emit: (type: string, f: { causes?: readonly number[]; data?: Record<string, unknown> }) => {
      if (type === 'need.low' && f.data?.['need'] === 'food')
        said.push({ type, causes: f.causes ?? [], word: f.data['word'] });
      return w.nextEventId - 1;
    },
  } as unknown as SystemContext;
  const food = needOf(w, p.id, 'food')!;
  Object.assign(food, { value: 3100, low: 0, line: met!.id });
  Object.assign(p, { doing: 'work', packed: 0, retry: 0 });
  return { w, p, ctx, said, met: met!.id, cause: cause!.id };
}

describe('why someone is hungry', () => {
  it("names the day's share under the Rations law, citing their answer", () => {
    const { w, p, ctx, said, cause } = setup();
    const row = { person: p.id, law: 'rations', answer: 'grumbles', line: cause, left: 0 };
    addEntity(w, 'answer', row);
    runNeeds(ctx);
    expect(said).toEqual([
      { type: 'need.low', causes: [cause], word: "hungry: today's share is eaten" },
    ]);
    // One who refuses the law eats their fill, so it is no reason of theirs.
    w.entities['answer']!.at(-1)!['answer'] = 'refuses';
    expect(hungerOf(ctx, p, 0)).toBeUndefined();
  });

  it('names work far from the store, citing the work', () => {
    const { p, ctx, said, cause } = setup();
    Object.assign(p, { packed: 1, took: cause });
    runNeeds(ctx);
    expect(said[0]).toMatchObject({
      causes: [cause],
      word: 'hungry: away at work, far from the store',
    });
  });

  it('names the wound or sickness that keeps them lying', () => {
    const { w, p, ctx, cause } = setup();
    w.entities['wound'] = [{ id: 1, person: p.id, state: 'open', line: cause }] as never;
    p['doing'] = 'hurt';
    expect(hungerOf(ctx, p, 0)).toMatchObject({
      line: cause,
      why: 'lying too ill or hurt to go and eat',
    });
  });

  it('names the food running out before anything else, and falls back on the last line', () => {
    const { w, p, ctx, said, met, cause } = setup();
    runNeeds(ctx);
    expect(said[0]).toMatchObject({ causes: [met], word: 'hungry' });
    w.entities['item'] = itemsOf(w).filter(
      (i) => content.life.eat[i['kind'] as string] === undefined,
    );
    Object.assign(p, { packed: 1 });
    w.systems['goods']!['foodGone'] = cause;
    expect(hungerOf(ctx, p, cause - 1)).toEqual({ why: 'no food is left', line: cause });
    // Food that ran out before their last meal was another famine.
    expect(hungerOf(ctx, p, cause)).toEqual({ why: 'no food is left', line: 0 });
  });
});
