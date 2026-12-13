// 6U Slice 7 done-when (V-288): a big work's choice line names its lean or trouble and who spoke
// for it; it is a Build sheet row the player can raise or lower; one left `abandon` days with
// nothing laid is a ruin with a line; finished, it answers its cause.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  allLines,
  createSim,
  createWorld,
  finishPlan,
  grown,
  planRank,
  step,
  submitCommand,
  TICKS_PER_DAY,
  type EntityRow,
} from '../index.ts';
import { addEntity } from '../entity/index.ts';
import { addMemory } from '../needs/index.ts';
import { contextFor, type SystemContext } from '../sim/system.ts';
import { seasonNo } from './choose.ts';
import { bigworkSystem } from './system.ts';

const sim = createSim(content);
type World = ReturnType<typeof createWorld>;
const W = content.works;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const grownUps = (w: World) =>
  (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive' && grown(w, content, p));
const work = (w: World) => (w.entities['bigwork'] ?? [])[0]!;
const plansOf = (w: World, id: number) =>
  (w.entities['plan'] ?? []).filter((p) => p['house'] === id);

/** A valley after a fed winter, known for its fish, with grief felt a season; its first two
 * grown-ups fish, the third grieves; a moot held with them all. */
function readyValley(): { w: World; ctx: SystemContext; who: EntityRow[]; moot: number } {
  const w = createWorld(sim, 'anvil');
  const ctx = contextFor(w, sim, bigworkSystem);
  const line = w.begunEvent;
  addEntity(w, 'lean', { kind: 'fish', state: 'known', known: line, line, piece: 0, what: '' });
  addEntity(w, 'cause', { cause: 'fedWinter', by: 8, text: 'fed', line, until: 1e9 });
  const who = grownUps(w).slice(0, 3);
  who[0]!['trade'] = 'fishing';
  who[1]!['trade'] = 'fishing';
  who[2]!['trade'] = 'farming';
  addMemory(ctx, who[2]!.id, 'grief', line);
  ctx.state[`felt:grief:${seasonNo(w, content)}`] = W.felt;
  const there = who.map((p) => p.id);
  const moot = addEntity(w, 'moot', { kind: 'moot', state: 'held', there, outside: [], line });
  return { w, ctx, who, moot };
}

/** Runs the system once a day for `days` days. */
function days(w: World, ctx: SystemContext, n: number): void {
  for (let d = 0; d < n; d++) {
    w.tick += TICKS_PER_DAY;
    bigworkSystem.run!(ctx);
  }
}

describe('big works', () => {
  it('the moot chooses by voices, naming the lean; sited as a Build sheet row', () => {
    const { w, ctx, who } = readyValley();
    bigworkSystem.run!(ctx);
    const [chosen] = lines(w, 'bigwork.chosen');
    expect(chosen!.data['cause']).toContain('fish');
    expect(chosen!.data['voices']).toContain(
      `${who[0]!['name']} and ${who[1]!['name']} spoke for fish`,
    );
    expect(chosen!.data['voices']).toContain(`${who[2]!['name']} for grief`);
    expect(chosen!.causes).toContain(w.begunEvent);
    expect(work(w)['kind']).toBe('weir');
    // Sited by the hour's look, its footing planned on every tile of it.
    bigworkSystem.run!(ctx);
    expect(lines(w, 'bigwork.sited')).toHaveLength(1);
    const plans = plansOf(w, work(w).id);
    expect(plans.length).toBe(W.size.w * W.size.h);
    expect(W.stages[0]!.parts).toContain(plans[0]!['part']);
    expect(new Set(plans.map((p) => p['part'])).size).toBe(1);
    // The Big work row ranks its plans, at step 2 and raised to 1 by the player.
    expect(planRank(w, content)(plans[0]!)).toBe(W.row.start);
    submitCommand(w, { tick: w.tick + 1, kind: 'setBuild', data: { kind: 'work', level: 1 } });
    step(w, sim, 2);
    expect(planRank(w, content)(plans[0]!)).toBe(1);
  });

  it(`left ${W.abandon} days with nothing laid, it is a ruin, and its speakers take it hard`, () => {
    const { w, ctx, who } = readyValley();
    bigworkSystem.run!(ctx);
    bigworkSystem.run!(ctx);
    days(w, ctx, W.warn);
    expect(lines(w, 'bigwork.warned')).toHaveLength(1);
    expect(lines(w, 'bigwork.ruined')).toEqual([]);
    days(w, ctx, W.abandon - W.warn);
    const [ruined] = lines(w, 'bigwork.ruined');
    expect(ruined!.data['spoke']).toContain(who[0]!['name'] as string);
    expect(work(w)['state']).toBe('ruin');
    expect(plansOf(w, work(w).id)).toEqual([]);
    const bitter = (w.entities['memory'] ?? []).filter((m) => m['memory'] === W.memory);
    expect(bitter.map((m) => m['person'])).toEqual([who[0]!.id, who[1]!.id]);
  });

  it('sent back once, before anything stands; the send-back cites the choice', () => {
    const { w, ctx } = readyValley();
    bigworkSystem.run!(ctx);
    bigworkSystem.run!(ctx);
    const send = () =>
      bigworkSystem.commands!['sendBackWork']!(
        ctx,
        { tick: w.tick, asked: w.tick, seq: 0, kind: 'sendBackWork', data: { work: work(w).id } },
        w.begunEvent,
      );
    const first = { x: work(w)['x'], y: work(w)['y'] };
    send();
    const [back] = lines(w, 'bigwork.sentBack');
    expect(back!.causes).toContain(work(w)['line']);
    bigworkSystem.run!(ctx);
    expect({ x: work(w)['x'], y: work(w)['y'] }).not.toEqual(first);
    // A part laid at the new site, not yet counted by the day's look: refused all the same.
    work(w)['sent'] = 0;
    finishPlan(ctx, plansOf(w, work(w).id)[0]!, w.begunEvent);
    send();
    const refused = lines(w, 'command.refused').at(-1)!;
    expect(refused.data['reason']).toBe('its building has begun');
  });

  it(`no ground for ${W.abandon} days, a chosen work is let go with nothing laid`, () => {
    const { w, ctx: on } = readyValley();
    // A footprint wider than the map: no ground anywhere. Each look scans the map (~1 s), so
    // the second look comes only at the `abandon` day.
    const works = { ...W, size: { w: 260, h: 1 }, retry: W.abandon };
    const ctx = { ...on, content: { ...content, works } };
    bigworkSystem.run!(ctx);
    bigworkSystem.run!(ctx);
    expect(lines(w, 'bigwork.noGround')).toHaveLength(1);
    days(w, ctx, W.abandon);
    expect(lines(w, 'bigwork.dropped')).toHaveLength(1);
    expect(work(w)['state']).toBe('dropped');
    expect(lines(w, 'bigwork.ruined')).toEqual([]);
  });

  it('finished stage by stage, it answers its cause', () => {
    const { w, ctx } = readyValley();
    bigworkSystem.run!(ctx);
    bigworkSystem.run!(ctx);
    for (const stage of W.stages) {
      for (const p of plansOf(w, work(w).id)) finishPlan(ctx, p, w.begunEvent);
      days(w, ctx, 1);
      expect(lines(w, 'bigwork.stage').at(-1)!.data['stage']).toBe(stage.name);
    }
    expect(lines(w, 'bigwork.finished')).toHaveLength(1);
    expect(work(w)['state']).toBe('done');
    expect(ctx.state['more:fish']).toBe(W.answer);
    expect((w.entities['cause'] ?? []).some((c) => c['cause'] === 'bigWork')).toBe(true);
  });
});
