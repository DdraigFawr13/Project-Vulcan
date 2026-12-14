// 6D Slice 3 done-when (V-248): the elder vote is counted at a moot with a line, among those who
// came; someone with a grudge stays home with a line citing it; when half or more share one they
// all come, in protest; a law changed since the last moot is talked over and leans those who
// heard; a grudge heard at the elder's chair cools faster.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  allLines,
  clockAt,
  createSim,
  createWorld,
  step,
  submitCommand,
  TICKS_PER_DAY,
  weigh,
  settingOf,
  type EntityRow,
} from '../index.ts';
import { chairCool } from './chair.ts';
import { cameTo, lastOf } from './tables.ts';

const sim = createSim(content);
type World = ReturnType<typeof createWorld>;
const { moot } = content.colony;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const alive = (w: World) => (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive');
const answerOf = (w: World, p: EntityRow, law: string) =>
  (w.entities['answer'] ?? []).find((a) => a['person'] === p.id && a['law'] === law)!;

/** Runs on to the minute before `hour` on the next day that is day `on` of the moot's week. */
function toEve(w: World, on: number, run = sim, hour = moot.hour): void {
  for (;;) {
    const day = Math.floor((w.tick + 1) / TICKS_PER_DAY);
    const c = clockAt(w.tick + 1, content.calendar);
    if (day % moot.every === on && c.hour === hour && c.minute === 0) return;
    step(w, run, 1);
  }
}

/** A world with the long working day set, so everyone has an answer to refuse. */
function longDays(seed: string): World {
  const w = createWorld(sim, seed);
  step(w, sim, 60);
  submitCommand(w, {
    tick: w.tick + 1,
    kind: 'setLaw',
    data: { law: 'work-hours', setting: 'long' },
  });
  step(w, sim, 2);
  return w;
}

/** Only `sore` refuse a law: everyone else's answers are set to keep them. */
function onlyRefuse(w: World, sore: EntityRow[]): void {
  for (const a of w.entities['answer'] ?? [])
    a['answer'] =
      sore.some((p) => p.id === a['person']) && a['law'] === 'work-hours' ? 'refuses' : 'obeys';
}

/** Runs through the moot: from its call to past its last hour. */
function throughMoot(w: World): void {
  step(w, sim, (moot.hours + moot.wait + 1) * 60);
}

describe('the moot', () => {
  it('names who was called and missed it, citing the moot they missed (V-319)', () => {
    const w = longDays('anvil');
    toEve(w, moot.on);
    step(w, sim, 1);
    const m = lastOf(w, 'moot')!;
    const away = alive(w).find((p) => (m['called'] as number[]).includes(p.id))!;
    // Kept from the hall all the moot long: out working a field.
    for (let k = 0; k < (moot.hours + moot.wait + 1) * 60; k += 1) {
      Object.assign(away, { doing: 'farm', path: [] });
      step(w, sim, 1);
    }
    const missed = lines(w, 'colony.mootAway').at(-1)!;
    expect(missed.actors).toContain(away.id);
    expect(missed.causes).toEqual([m['line']]);
  });

  it('keeps a grudge holder home with a line, and counts the vote among those who came', () => {
    const w = longDays('anvil');
    toEve(w, moot.on);
    const sore = alive(w)[0]!;
    const a = answerOf(w, sore, 'work-hours');
    onlyRefuse(w, [sore]);
    step(w, sim, 1);
    const stayed = lines(w, 'colony.mootStayed').at(-1)!;
    expect(stayed.actors).toEqual([sore.id]);
    expect(stayed.causes).toContain(a['line']);
    expect(stayed.data['why']).toMatch(/will not keep the .* at Long/);
    const m = lastOf(w, 'moot')!;
    expect(m['called']).not.toContain(sore.id);
    throughMoot(w);
    const met = lines(w, 'colony.moot').at(-1)!;
    const came = cameTo(m);
    expect(m['state']).toBe('held');
    expect(came.length).toBeGreaterThan(0);
    expect(came).not.toContain(sore.id);
    // "N came, 1 stayed home; V of N look to …": the vote is counted among those who came.
    expect(met.data['words']).toMatch(new RegExp(`^${came.length} came, 1 stayed home`));
    const vote = /(\d+) of (\d+) look to/.exec(met.data['words'] as string);
    if (vote) expect(Number(vote[2])).toBe(came.length);
  });

  it('brings every grudge holder in protest when half or more share it', () => {
    const w = longDays('anvil');
    toEve(w, moot.on);
    const people = alive(w);
    const sore = people.slice(0, Math.ceil((people.length * moot.share) / 100));
    onlyRefuse(w, sore);
    step(w, sim, 1);
    const m = lastOf(w, 'moot')!;
    expect(m['protest']).toBe('work-hours');
    for (const p of sore) expect(m['called']).toContain(p.id);
    expect(lines(w, 'colony.mootStayed')).toHaveLength(0);
    throughMoot(w);
    const protest = lines(w, 'colony.mootProtest').at(-1)!;
    expect(protest.data['law']).toMatch(/law/i);
  });

  it('talks over a law changed since the last moot, leaning those who heard', () => {
    const w = longDays('anvil');
    toEve(w, moot.on);
    step(w, sim, 1);
    throughMoot(w);
    const talk = lines(w, 'colony.mootTalk').at(-1)!;
    const m = lastOf(w, 'moot')!;
    expect(m['law']).toBe('work-hours');
    expect(talk.causes).toContain(m['line']);
    expect(m['lean']).not.toBe(0);
    const heard = alive(w).find((p) => cameTo(m).includes(p.id))!;
    const s = settingOf(w, content, 'work-hours');
    const w1 = weigh(w, content, heard.id, s);
    expect(w1.mems).toContain(`moot:${m.id}`);
  });

  it('cools a grudge heard at the elder chair faster', () => {
    const w = createWorld(sim, 'anvil');
    toEve(w, moot.on);
    throughMoot(w);
    toEve(w, (moot.on + moot.chair.after) % moot.every);
    const elder = w.entities['standing']![0]!['elder'] as number;
    expect(elder).toBeGreaterThan(0);
    const sore = alive(w).find((p) => p.id !== elder)!;
    const row = (w.entities['defy'] ?? []).find((d) => d['person'] === sore.id)!;
    row['step'] = 1;
    step(w, sim, 1);
    const m = lastOf(w, 'chair')!;
    expect(m['called']).toEqual(expect.arrayContaining([elder, sore.id]));
    step(w, sim, (moot.chair.hours + moot.wait + 1) * 60);
    expect(m['state']).toBe('held');
    expect(m['heard']).toContain(sore.id);
    expect(lines(w, 'colony.chair').at(-1)!.data['heard']).toMatch(sore['name'] as string);
    expect(chairCool(w, content, sore.id)).toBe(moot.chair.heard);
    expect(chairCool(w, content, elder)).toBe(1);
  });

  it('chooses a new elder at the next moot after the elder dies, even on a thin vote', () => {
    // Anyone may stand (`least` 0), and the vote needs more than the few who come (`vote.least`
    // 9): only the vacancy lets the one most looked to take it.
    const { elder } = content.colony;
    const open = {
      ...content,
      colony: {
        ...content.colony,
        elder: { ...elder, least: 0, vote: { ...elder.vote, least: 9 } },
      },
    };
    const run = createSim(open);
    const w = createWorld(run, 'anvil');
    for (let k = 0; k < 2; k += 1) {
      toEve(w, moot.on, run);
      step(w, run, (moot.hours + moot.wait + 2) * 60);
    }
    const row = w.entities['standing']![0]!;
    const was = row['elder'] as number;
    expect(was).toBeGreaterThan(0);
    alive(w).find((p) => p.id === was)!['status'] = 'dead';
    toEve(w, moot.on, run);
    step(w, run, (moot.hours + moot.wait + 2) * 60);
    expect(row['elder']).not.toBe(0);
    expect(row['elder']).not.toBe(was);
    const chosen = lines(w, 'colony.elder').at(-1)!;
    expect(chosen.causes).toContain(lastOf(w, 'moot')!['line']);
  });
});
