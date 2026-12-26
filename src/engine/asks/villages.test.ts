// Village asks and second visits (Phase 8P Slice 4, V-399): a village asks for what it has cause
// to and the valley could give, never the same kind twice in a year nor too soon after another;
// on its day its regard moves; then a helped village comes back with help or its gift, one refused
// in need sends grown-ups with nothing (refused twice, a cause for raids), one refused something
// small turns cold, and a late ask brings neither.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import {
  addEntity,
  allLines,
  createSim,
  createWorld,
  emit,
  itemsOf,
  layItem,
  restOf,
  step,
  tablesProblem,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  withoutAccidents,
  type EntityRow,
} from '../index.ts';
import { COURTING_AGE } from '../core/index.ts';
import { liveAsks } from '../goods/index.ts';
import { neighboursOf } from '../region/index.ts';
import { contextFor } from '../sim/system.ts';
import { ageOf } from '../family/index.ts';
import { addAsk } from './asks.ts';
import { guestsAsk, guestsMinute } from './guests.ts';
import { callsNow, villagesCall } from './calls.ts';
import { asksSystem } from './system.ts';
import { BED, regardOf, villagesDue } from './villages.ts';
import { visitsDue } from './visits.ts';

const content = withoutAccidents(game);
const { calls, visit, regard, village } = content.asks;
const SEED = 'tallow/1';
const DAY = TICKS_PER_DAY;
type World = ReturnType<typeof createWorld>;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const asks = (w: World) => w.entities['ask'] ?? [];

function start(c = content) {
  const sim = createSim(c);
  const w = createWorld(sim, SEED);
  const ctx = contextFor(w, sim, asksSystem);
  const place = neighboursOf(SEED, c)[0]!.name;
  return { sim, w, ctx, place };
}

/** An ask of kind `id` from `place`, asked now and due within the hour. */
function asked({ w, ctx, place }: ReturnType<typeof start>, id: string, fields = {}): EntityRow {
  const def = village.find((d) => d.id === id)!;
  const what = def.what!.replace('{count}', content.annals.counts[def.count!] ?? `${def.count!}`);
  const a = addAsk(ctx, {
    ...{ source: 'neighbour', asker: place, of: place, kind: id, what },
    ...{ good: def.good ?? '', count: def.count ?? 1, cite: w.begunEvent, line: w.begunEvent },
    due: w.tick + 1,
  });
  return Object.assign(a, fields);
}

/** The ask settled on its day, then the second visit's day come. */
function toVisit(run: ReturnType<typeof start>): EntityRow {
  const { w, ctx, place } = run;
  w.tick += TICKS_PER_HOUR;
  villagesDue(ctx);
  const row = regardOf(ctx, place);
  if (row['owes']) {
    const wait = ((row['comes'] as number) - w.tick) / DAY;
    expect(wait).toBeGreaterThanOrEqual(visit.days[0]!);
    expect(wait).toBeLessThanOrEqual(visit.days[1]!);
    visitsDue(ctx);
    expect(row['owes']).toBeGreaterThan(0);
    w.tick = row['comes'] as number;
  }
  visitsDue(ctx);
  return row;
}

const stock = (w: World, kind: string, count: number) =>
  layItem(w, { kind, count, ...restOf(w, content), made: w.begunEvent });

describe('what a village asks for', () => {
  it('follows its record, its kind, the season and what the valley could give', () => {
    const { w, ctx } = start();
    w.tick = 10 * DAY;
    const near = neighboursOf(SEED, content);
    const now = callsNow(ctx);
    const ids = new Set(now.map((c) => c.id));
    expect(ids.has('stone')).toBe(true);
    expect(ids.has('firewood')).toBe(false);
    expect(ids.has('soap')).toBe(false);
    for (const c of now) {
      const def = village.find((d) => d.id === c.id)!;
      if (def.record) expect(c.n.reasons.map((r) => r.kind)).toContain(def.record);
      if (def.kinds) expect(def.kinds).toContain(c.n.kind);
      expect(c.words).not.toBe('');
    }
    stock(w, 'soap', 1);
    const sick = near.some((x) => x.reasons.some((r) => r.kind === 'sickness'));
    expect(callsNow(ctx).some((c) => c.id === 'soap')).toBe(sick);
    // Winter turns stone to firewood.
    w.tick = 10 * 28 * DAY;
    const winter = new Set(callsNow(ctx).map((c) => c.id));
    expect([winter.has('firewood'), winter.has('stone')]).toEqual([true, false]);
    // What the valley is known for, in the lean's own words.
    addEntity(w, 'lean', {
      ...{ kind: 'timber', state: 'known', what: '', known: w.begunEvent },
    });
    const known = callsNow(ctx).find((c) => c.id === 'known')!;
    expect(known.words).toBe('has heard this valley is known for timber');
    expect(known.want.good).toBe('logs');
  });

  it('comes at most once a season, no kind twice in a year and no village a third time', () => {
    // A certain ask each day it may, with a hall to ask at.
    const run = start({
      ...content,
      asks: { ...content.asks, calls: { ...calls, yearly: calls.again } },
    });
    const { w, ctx } = run;
    addEntity(w, 'house', { hall: 1, state: 'built', x: 0, y: 0, w: 1, h: 1, of: 0, owner: 0 });
    const hour = content.strangers.draw.hour * 60;
    for (let day = 1; day < 2 * calls.again; day += 1) {
      w.tick = day * DAY + hour;
      villagesCall(ctx);
      for (const a of liveAsks(w)) Object.assign(a, { state: 'done', settled: w.begunEvent });
    }
    const all = asks(w);
    expect(all.length).toBeGreaterThan(4);
    all.forEach((a, k) => {
      const at = a['at'] as number;
      if (k) expect(at - (all[k - 1]!['at'] as number)).toBeGreaterThanOrEqual(calls.gap * DAY);
      const year = all.filter(
        (b) => (b['at'] as number) <= at && at - (b['at'] as number) < calls.again * DAY,
      );
      expect(year.filter((b) => b['kind'] === a['kind'])).toHaveLength(1);
      expect(year.filter((b) => b['of'] === a['of']).length).toBeLessThanOrEqual(calls.most);
    });
    const line = lines(w, 'neighbour.asked')[0]!;
    expect(line.causes.length).toBeGreaterThan(0);
    expect(line.data['words']).not.toBe('');
  });

  it('is fetched within days of being ready, not on its last day', () => {
    const run = start();
    const { w, ctx } = run;
    const due = w.tick + regard.days * DAY;
    const a = asked(run, 'herbs', { state: 'taken', got: 4, due });
    villagesDue(ctx);
    expect(a['due']).toBe(due);
    a['got'] = a['count']!;
    villagesDue(ctx);
    expect(lines(w, 'neighbour.word')).toHaveLength(1);
    const left = ((a['due'] as number) - w.tick) / DAY;
    expect(left).toBeGreaterThanOrEqual(1);
    expect(left).toBeLessThanOrEqual(calls.fetch);
  });
});

describe('the second visit', () => {
  it('of a village helped brings help in need, else its gift, citing the ask', () => {
    for (const short of [true, false]) {
      const run = start();
      const { w } = run;
      if (short)
        w.entities['item'] = itemsOf(w).filter(
          (i) => content.life.eat[i['kind'] as string] === undefined,
        );
      else stock(w, 'preserved', 20_000);
      asked(run, 'herbs', { state: 'taken', got: 5 });
      toVisit(run);
      const [done] = lines(w, 'ask.done');
      const [rose] = lines(w, 'ask.regard');
      expect(rose!.data['regard']).toBe(String(regard.start + regard.done));
      const [came] = lines(w, short ? 'neighbour.helped' : 'ask.gift');
      expect(came!.causes).toContain(done!.id);
      const brought = itemsOf(w).filter((i) => i['made'] === came!.id);
      expect(brought.length).toBeGreaterThan(0);
      if (short) expect(brought[0]!['kind']).toBe(visit.food.kind);
      expect(lines(w, short ? 'ask.gift' : 'neighbour.helped')).toHaveLength(0);
    }
  });

  it('of a village helped brings herbs when someone here is ill, citing the illness too', () => {
    const run = start();
    const { w } = run;
    stock(w, 'preserved', 20_000);
    asked(run, 'herbs', { state: 'taken', got: 5 });
    const ill = allLines(w).at(-1)!.id;
    addEntity(w, 'ill', {
      ...{ person: w.entities['person']![0]!.id, ill: 'flux', state: 'sick', line: ill },
      ...{ caught: 0, shows: 0, ends: 1e9, crisis: 0, grave: 0, how: 'test', cause: ill },
    });
    toVisit(run);
    const [came] = lines(w, 'neighbour.helped');
    expect(came!.causes).toEqual([lines(w, 'ask.done')[0]!.id, ill]);
    expect(itemsOf(w).find((i) => i['made'] === came!.id)!['kind']).toBe(visit.sick.kind);
  });

  it('of one refused in need waits its days after the last stranger', () => {
    const run = start();
    const { w, ctx, place } = run;
    asked(run, 'herbs');
    w.tick += TICKS_PER_HOUR;
    villagesDue(ctx);
    w.tick = regardOf(ctx, place)['comes'] as number;
    (w.systems['strangers'] ??= {})['came'] = w.tick - 1;
    visitsDue(ctx);
    expect(lines(w, 'neighbour.setOut')).toHaveLength(0);
    w.tick += content.strangers.notice.gap * DAY;
    visitsDue(ctx);
    expect(lines(w, 'neighbour.setOut')).toHaveLength(1);
  });

  it('is one at a time: trouble on its way is not lost to a later small refusal', () => {
    const run = start();
    const { w, ctx } = run;
    for (const id of ['herbs', 'stone']) {
      asked(run, id);
      w.tick += TICKS_PER_HOUR;
      villagesDue(ctx);
    }
    const row = regardOf(ctx, run.place);
    expect([row['why'], row['owes']]).toEqual(['sickness', lines(w, 'ask.unanswered')[0]!.id]);
  });

  it('of one refused in need is its grown-ups at the gate with nothing; twice, a cause for raids', () => {
    const run = start();
    const { sim, w, ctx, place } = run;
    asked(run, 'herbs');
    const row = toVisit(run);
    const [passed] = lines(w, 'ask.unanswered');
    const [out] = lines(w, 'neighbour.setOut');
    expect(out!.causes).toEqual([passed!.id]);
    const group = w.entities['person']!.filter((p) => p['status'] === 'stranger');
    expect([1, 2]).toContain(group.length);
    for (const p of group) {
      expect(p['reason']).toBe('sickness');
      expect(p['home']).toBe(place);
      expect(ageOf(w, content, p)).toBeGreaterThanOrEqual(COURTING_AGE);
    }
    for (let h = 0; h < 48 && !lines(w, 'people.strangerCame').length; h += 1) step(w, sim, 60);
    const [came] = lines(w, 'people.strangerCame');
    expect(came!.causes).toContain(out!.id);
    expect(came!.data['bundle']).toBe(' with nothing');
    expect(came!.data['words']).toBe('asked for five bundles of herbs and was let go without');
    // The count the raids read (story.test.ts); a met ask wipes it.
    expect(row['refused']).toBe(1);
    asked(run, 'seed');
    w.tick += TICKS_PER_HOUR;
    villagesDue(ctx);
    expect(row['refused']).toBe(2);
    asked(run, 'spears', { state: 'taken', got: 2, count: 2 });
    w.tick += TICKS_PER_HOUR;
    villagesDue(ctx);
    expect(row['refused']).toBe(0);
    expect(tablesProblem(w, sim.tables)).toBeUndefined();
  });

  it('never sends a child, however often it is refused', () => {
    // Grown at four, so that any race here would send one too young.
    const races = content.races.map((r) => ({ ...r, maturityYears: 4 }));
    const run = start({ ...content, races });
    const { w, ctx } = run;
    asked(run, 'herbs');
    const row = toVisit(run);
    const ages: number[] = [];
    for (let k = 0; k < 20; k += 1) {
      const about = w.entities['person']!.filter((p) => p['status'] === 'stranger');
      ages.push(...about.map((p) => ageOf(w, content, p)));
      for (const p of about) p['status'] = 'left';
      row['owes'] = w.begunEvent;
      w.tick += content.strangers.notice.gap * DAY;
      visitsDue(ctx);
    }
    expect(ages.length).toBeGreaterThanOrEqual(20);
    expect(Math.min(...ages)).toBeGreaterThanOrEqual(COURTING_AGE);
  });

  it('of one refused something small is a cold word, and it asks nothing for a year', () => {
    const run = start();
    const { w, ctx, place } = run;
    asked(run, 'stone', { state: 'passed' });
    const row = toVisit(run);
    const [cold] = lines(w, 'neighbour.cold');
    expect(cold!.causes).toEqual([lines(w, 'ask.passed')[0]!.id]);
    expect(row['refused']).toBe(0);
    expect(lines(w, 'neighbour.setOut')).toHaveLength(0);
    expect(callsNow(ctx).some((c) => c.n.name === place)).toBe(false);
    w.tick = row['cold'] as number;
    expect(callsNow(ctx).some((c) => c.n.name === place)).toBe(true);
  });

  it('never comes for an ask taken up and late, whose regard falls less than one let pass', () => {
    const run = start();
    const { w } = run;
    asked(run, 'herbs', { state: 'taken', got: 1 });
    const row = toVisit(run);
    const [late] = lines(w, 'ask.late');
    const [fell] = lines(w, 'ask.regard');
    expect(fell!.causes).toContain(late!.id);
    expect(row['regard']).toBe(regard.start + regard.late);
    expect(regard.late).toBeGreaterThan(regard.passed);
    expect([row['owes'], row['refused'], row['cold']]).toEqual([0, 0, 0]);
  });
});

describe("a feud's guest", () => {
  /** A stranger of `place` fleeing a feud, just turned away, asks for a bed and gets no answer. */
  function bed({ w, sim, ctx, place }: ReturnType<typeof start>): EntityRow {
    const p = w.entities['person']![0]!;
    const { templates } = sim;
    const data = { names: 'Wyn', place, dir: 'east', bundle: '', words: '', draw: '' };
    const came = emit(w, templates, 'people.strangerCame', { causes: [w.begunEvent], data });
    emit(w, templates, 'people.strangerTurnedAway', {
      ...{ causes: [came], actors: [p.id] },
      data: { names: 'Wyn', spoke: '', why: '', verb: 'was', dir: 'east', spokeFor: '' },
    });
    Object.assign(p, { status: 'stranger', stranger: came, waits: -1, guest: 0, partner: 0 });
    Object.assign(p, { reason: 'feud', home: place, homeDir: 'east' });
    guestsAsk(ctx, -1);
    const ask = asks(w).at(-1)!;
    w.tick = ask['due'] as number;
    guestsMinute(ctx);
    return ask;
  }

  it('asks as their village, and refused is a refusal in need', () => {
    const run = start();
    expect(bed(run)).toMatchObject({ source: 'neighbour', kind: BED });
    const row = regardOf(run.ctx, run.place);
    expect([row['refused'], row['why'], row['what']]).toEqual([1, 'feud', 'a bed']);
  });

  it('asks for themselves alone while no village may ask, and nothing is counted', () => {
    const run = start();
    Object.assign(asked(run, 'stone'), { state: 'done' });
    expect(bed(run)).toMatchObject({ source: 'guest', kind: '' });
    expect(regardOf(run.ctx, run.place)['refused']).toBe(0);
  });

  it('counts towards the most a village asks in a year', () => {
    const run = start();
    const { w, ctx, place } = run;
    bed(run);
    Object.assign(asked(run, 'herbs'), { state: 'done' });
    w.tick += calls.gap * DAY;
    expect(callsNow(ctx).some((c) => c.n.name === place)).toBe(false);
    expect(callsNow(ctx).length).toBeGreaterThan(0);
  });
});
