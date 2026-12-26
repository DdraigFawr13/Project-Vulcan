// 6E Slice 3 (V-261): someone cast out at the moot with kin still here makes camp in the woods,
// out of sight of the green, with a line; a raid on the store cites the camp's hunger and, seen,
// is a crime; a pardon heard at the moot once the Punishment law is None brings them home with a
// line; the lord's men take the camp at the visit after a loyal one told; no child is sent.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  allLines,
  clockAt,
  createSim,
  createWorld,
  defySystem,
  step,
  submitCommand,
  TICKS_PER_DAY,
  type EntityRow,
} from '../index.ts';
import { greenOf } from '../build/index.ts';
import { castOut } from '../defy/hear.ts';
import { isWinter } from '../law/index.ts';
import { contextFor } from '../sim/system.ts';
import { pardons, winter } from './home.ts';
import { raid } from './live.ts';
import { reeveCame } from './men.ts';
import { followers, lookAtLeavers } from './stay.ts';
import { outlawSystem } from './system.ts';
import { liveCamp, outlawOf } from './tables.ts';

const sim = createSim(content);
type World = ReturnType<typeof createWorld>;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const living = (w: World) => (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive');

/** anvil with the Punishment law at Cast out; `a` cast out, `b` (a's spouse) still here. */
function castOutOnAnvil() {
  const w = createWorld(sim, 'anvil');
  submitCommand(w, {
    tick: w.tick + 1,
    kind: 'setLaw',
    data: { law: 'punishment', setting: 'away' },
  });
  step(w, sim, 2);
  const ctx = contextFor(w, sim, outlawSystem);
  const defy = contextFor(w, sim, defySystem);
  const [a, b, c] = living(w) as [EntityRow, EntityRow, EntityRow];
  a['partner'] = b.id;
  b['partner'] = a.id;
  const deed = defy.emit('calendar.day', { data: { day: 1, month: 'x' } });
  castOut(defy, a, [undefined, c], deed, 'took');
  lookAtLeavers(ctx);
  return { w, ctx, defy, a, b, c };
}

/** Steps until `p` reaches the camp (status `outlaw`), at most a day. */
function walkToCamp(w: World, p: EntityRow) {
  for (let k = 0; k < 24 && p['status'] !== 'outlaw'; k++) step(w, sim, 60);
}

/** A moot held now, everyone living there. */
function mootNow(w: World, ctx: ReturnType<typeof contextFor>): number {
  const line = ctx.emit('colony.moot', { data: { where: 'in the hall', words: 'all came' } });
  const there = living(w).map((p) => p.id);
  addEntity(w, 'moot', {
    ...{ kind: 'moot', day: 0, state: 'held', called: there, there, outside: [], grudged: [] },
    ...{ protest: '', room: 4, line, law: '', talk: 0, lean: 0, heard: [], said: [], at: w.tick },
  });
  return line;
}

describe('outlaws in the woods', () => {
  it('makes camp out of sight of the green instead of taking the road, with a line', () => {
    const { w, a, b } = castOutOnAnvil();
    const [camped] = lines(w, 'outlaw.camped');
    expect(camped?.actors[0]).toBe(a.id);
    expect(camped?.data['why']).toContain(b['name'] as string);
    expect(camped?.data['secret']).toMatch(/Secret/);
    expect(lines(w, 'defy.left')[0]?.id).toBe(camped?.causes[0]);
    const camp = liveCamp(w)!;
    const g = greenOf(w);
    const far = (camp['x'] as number) - g.x;
    const down = (camp['y'] as number) - g.y;
    expect(far * far + down * down).toBeGreaterThanOrEqual(
      content.defy.outlaw.site.reach * content.defy.outlaw.site.reach,
    );
    expect((w.entities['leaving'] ?? []).some((r) => r['person'] === a.id)).toBe(false);
    walkToCamp(w, a);
    expect(a['status']).toBe('outlaw');
    expect(outlawOf(w, a.id)?.['state']).toBe('camp');
  });

  it('takes the road as before with no kin or grudge here', () => {
    const w = createWorld(sim, 'anvil');
    step(w, sim, 2);
    const ctx = contextFor(w, sim, outlawSystem);
    const defy = contextFor(w, sim, defySystem);
    const [a, , c] = living(w) as [EntityRow, EntityRow, EntityRow];
    for (const p of w.entities['person'] ?? [])
      if (p.id !== a.id) Object.assign(p, { mother: 0, father: 0, partner: 0 });
    Object.assign(a, { mother: 0, father: 0, partner: 0 });
    const deed = defy.emit('calendar.day', { data: { day: 1, month: 'x' } });
    castOut(defy, a, [undefined, c], deed, 'took');
    lookAtLeavers(ctx);
    expect(lines(w, 'outlaw.camped')).toEqual([]);
    expect((w.entities['leaving'] ?? []).some((r) => r['person'] === a.id)).toBe(true);
  });

  it('raids the store when the camp is hungry, citing it, and a raid seen is a crime', () => {
    const { w, ctx, a } = castOutOnAnvil();
    walkToCamp(w, a);
    const camp = liveCamp(w)!;
    camp['food'] = 0;
    const before = (w.entities['crime'] ?? []).length;
    // Someone awake stands by the store's food.
    const seer = living(w)[0]!;
    const food = (w.entities['item'] ?? []).find(
      (i) => !i['holder'] && !i['state'] && content.life.eat[i['kind'] as string],
    )!;
    Object.assign(seer, { x: food['x'], y: food['y'], z: food['z'], doing: '' });
    raid(ctx, camp);
    const [r] = lines(w, 'outlaw.raided');
    expect(r?.actors[0]).toBe(a.id);
    expect(r?.data['food']).toBe('no');
    expect(r?.causes).toContain(camp['line']);
    expect(camp['food'] as number).toBeGreaterThan(0);
    expect((w.entities['crime'] ?? []).length).toBe(before + 1);
  });

  it('hears a pardon at the moot once the Punishment law is None, and they walk home', () => {
    const { w, ctx, a } = castOutOnAnvil();
    walkToCamp(w, a);
    submitCommand(w, {
      tick: w.tick + 1,
      kind: 'setLaw',
      data: { law: 'punishment', setting: 'none' },
    });
    step(w, sim, 2);
    const moot = mootNow(w, ctx);
    pardons(ctx, liveCamp(w));
    const [p] = lines(w, 'outlaw.pardoned');
    expect(p?.actors[0]).toBe(a.id);
    expect(p?.causes).toContain(moot);
    expect(a['status']).toBe('alive');
    expect(outlawOf(w, a.id)).toBeUndefined();
  });

  it('keeps one cast out for a spell in the woods until the Strange ways law is Welcome', () => {
    const { w, ctx, defy, b, c } = castOutOnAnvil();
    const set = (law: string, setting: string) => {
      submitCommand(w, { tick: w.tick + 1, kind: 'setLaw', data: { law, setting } });
      step(w, sim, 2);
    };
    // As a valley starts: small crimes go unpunished while strange folk are watched.
    set('punishment', 'none');
    set('strange-ways', 'watch');
    const deed = defy.emit('calendar.day', { data: { day: 2, month: 'x' } });
    castOut(defy, b, [undefined, c], deed, content.gift.seen.act);
    lookAtLeavers(ctx);
    walkToCamp(w, b);
    const hear = () => {
      const moot = mootNow(w, ctx);
      pardons(ctx, liveCamp(w));
      return moot;
    };
    hear();
    expect(b['status']).toBe('outlaw');
    // Winter's begging asks the same law.
    const camp = liveCamp(w)!;
    camp['hungry'] = content.defy.outlaw.beg;
    while (!isWinter(w, content)) w.tick += TICKS_PER_DAY;
    winter(ctx, camp);
    expect(lines(w, 'outlaw.begged').find((e) => e.actors[0] === b.id)?.data['outcome']).toMatch(
      /sent back/,
    );
    expect(b['status']).toBe('outlaw');
    set('strange-ways', 'welcome');
    const moot = hear();
    const home = lines(w, 'outlaw.home').find((e) => e.actors[0] === b.id);
    expect(home?.causes).toContain(moot);
    expect(home?.data['why']).toMatch(/Strange ways law is Welcome now/);
    expect(b['status']).toBe('alive');
  });

  it('is taken by the lord’s men at the visit after a loyal one told the reeve', () => {
    const { w, ctx, a, b, c } = castOutOnAnvil();
    walkToCamp(w, a);
    const camp = liveCamp(w)!;
    addEntity(w, 'lord', { name: 'Lord Test', reeve: 'Osric', named: 1, fx: -1, fy: -1 });
    const said = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
    Object.assign(camp, { told: said, toldBy: c.id });
    const visit = ctx.emit('calendar.day', { data: { day: 2, month: 'x' } });
    reeveCame(
      ctx,
      camp,
      allLines(w).find((e) => e.id === visit)!,
    );
    const [taken] = lines(w, 'outlaw.taken');
    expect(taken?.causes).toEqual([visit, said]);
    expect(taken?.data['told']).toContain(c['name'] as string);
    expect(a['status']).toBe('gone');
    expect(camp['ended']).toBeGreaterThan(0);
    const kin = (w.entities['memory'] ?? []).find(
      (m) => m['person'] === b.id && m['memory'] === content.defy.outlaw.told,
    );
    expect(kin?.['about']).toBe(c.id);
  });

  it('never pardons a killer, at the moot or begging in winter', () => {
    const { w, ctx, defy, b, c } = castOutOnAnvil();
    const deed = defy.emit('calendar.day', { data: { day: 2, month: 'x' } });
    castOut(defy, b, [undefined, c], deed, 'killed');
    lookAtLeavers(ctx);
    walkToCamp(w, b);
    submitCommand(w, {
      tick: w.tick + 1,
      kind: 'setLaw',
      data: { law: 'punishment', setting: 'none' },
    });
    step(w, sim, 2);
    mootNow(w, ctx);
    pardons(ctx, liveCamp(w));
    expect(lines(w, 'outlaw.pardoned').map((e) => e.actors[0])).not.toContain(b.id);
    expect(b['status']).toBe('outlaw');
  });

  it('draws a young kin as angry to the camp', () => {
    const { w, ctx, a, c } = castOutOnAnvil();
    walkToCamp(w, a);
    const camp = liveCamp(w)!;
    camp['joined'] = 0;
    const year = clockAt(w.tick, content.calendar).year;
    Object.assign(c, { mother: a.id, born: year - 22 });
    const take = content.defy.steps.findIndex((x) => x.id === 'take') + 1;
    const row = (w.entities['defy'] ?? []).find((r) => r['person'] === c.id);
    if (row) row['step'] = take;
    else addEntity(w, 'defy', { person: c.id, law: 'rations', step: take, since: 0, line: 0 });
    followers(ctx, camp);
    const [joined] = lines(w, 'outlaw.joined');
    expect(joined?.actors).toEqual([c.id, a.id]);
    expect(outlawOf(w, c.id)?.['why']).toBe('follow');
  });

  it('never sends a child to the woods', () => {
    const w = createWorld(sim, 'anvil');
    step(w, sim, 2);
    const ctx = contextFor(w, sim, outlawSystem);
    const [a, b] = living(w) as [EntityRow, EntityRow];
    a['born'] = w.tick;
    a['partner'] = b.id;
    addEntity(w, 'leaving', { person: a.id, line: 1, sent: 1, act: 'took', law: '', looked: 0 });
    lookAtLeavers(ctx);
    expect(lines(w, 'outlaw.camped')).toEqual([]);
  });
});
