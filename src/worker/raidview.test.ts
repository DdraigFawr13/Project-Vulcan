// P8 Slice 5 (V-381 q5): what a tap on raiders or their camp says, from the test tool's raid: who and
// why from the record, the ask and its day, the law's answer, and the neighbour's Region line.
import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import {
  alive,
  createSim,
  createWorld,
  hostileOf,
  raidersOf,
  raidsOf,
  step,
  submitCommand,
  type SimEvent,
  type Stub,
} from '../engine/index.ts';
import type { LedgerLine } from './protocol.ts';
import { raidedView, raidPage, raidView } from './raidview.ts';

const SEED = 'smoke/2';
const line = (e: SimEvent | Stub) => ({ id: e.id }) as unknown as LedgerLine;

describe('raids on screen', () => {
  const sim = createSim(content);
  const w = createWorld(sim, SEED);
  step(w, sim, 1);

  it('shows nothing of raids before one comes', () => {
    expect(raidView(w)).toBeUndefined();
    expect(raidedView(w)).toEqual([]);
    expect(raidPage(w, 1, line)).toBeUndefined();
  });

  it('names a camp on the map, and its page says who, why, what they ask and our answer', () => {
    submitCommand(w, { tick: w.tick + 1, kind: 'showRaid', data: {} });
    step(w, sim, 2);
    const feud = hostileOf(SEED, content).find((h) => h.kind === 'feud')!;
    const raid = raidsOf(w)[0]!;
    const view = raidView(w)!;
    expect(view.camps).toEqual([
      expect.objectContaining({ raid: raid.id, name: `Raiders of ${feud.neighbour}` }),
    ]);
    expect(view.folk).toHaveLength(raid['count'] as number);
    const text = (name: string) =>
      raidPage(w, raid.id, line)!.rows.find((r) => r.name === name)?.text;
    expect(text('Why')).toBe(feud.line);
    expect(text('They want')).toBe('Tribute. They have not named it yet');
    expect(text('Tribute law')).toMatch(/^Haggle\. By our guess \S+, who speaks for us, would /);
    step(w, sim, content.raids.siege.askAfter * 60 + 60);
    expect(text('They want')).toMatch(/^\d+ .+, by \d+ \w+$/);
    step(w, sim, content.raids.siege.answerAfter * 60);
    expect(text('Our answer')).toMatch(/^(Paid|Refused)$/);
    expect(raidPage(w, raid.id, line)!.lines.length).toBeGreaterThanOrEqual(3);
    expect(raidedView(w)).toEqual([
      expect.objectContaining({
        place: feud.neighbour,
        text: expect.stringMatching(
          /^Raided us once, on \d+ \w+, Year 1\. They are here now\.$/,
        ) as string,
      }),
    ]);
  });
  // Every way a raid stands, on a copy of that one: its row, its raiders' state, and what is said.
  const says: [string, Record<string, string | number>, string, RegExp, RegExp | undefined][] = [
    ['paid, still in camp', { state: 'paid', ended: 'paid' }, 'camp', /^Striking camp/, undefined],
    ['on the way in', { state: 'in' }, 'in', /^In the valley/, undefined],
    ['going', { state: 'gone', ended: 'took' }, 'off', /^Going home with what/, undefined],
    [
      'gone, one left hurt',
      { state: 'gone', ended: 'broke' },
      'down',
      /^Gone home, broken, with nothing\. They left .+ behind, hurt; the valley tends them/,
      /Year 1\. Gone home, broken, with nothing\.$/,
    ],
    [
      'gone with nothing to ask for',
      { state: 'gone', ended: 'nothing', asked: 0 },
      'gone',
      /^Gone home: there was nothing here they wanted$/,
      /nothing here they wanted\.$/,
    ],
    [
      'hungry and home',
      { state: 'gone', temper: 'hungry', ended: 'unseen' },
      'gone',
      /^Gone/,
      /\./,
    ],
  ];
  it.each(says)('says plainly how a raid stands: %s', (_, row, folk, now, region) => {
    const v = structuredClone(w);
    const raid = raidsOf(v)[0]!;
    v.log = v.log.filter((e) => e.type !== 'raid.took');
    Object.assign(raid, row);
    for (const r of raidersOf(v, raid)) r['state'] = folk;
    const page = raidPage(v, raid.id, line)!;
    expect(page.rows[0]!.text).toMatch(now);
    const want = page.rows.find((r) => r.name.startsWith('They want'))!;
    expect(want.name).toBe(row['state'] === 'gone' ? 'They wanted' : 'They want');
    expect(want.text).not.toMatch(row['state'] === 'gone' ? /not named it yet|they take/ : /never/);
    expect(raidedView(v)[0]!.text).toMatch(region ?? /They are here now\.$/);
  });

  it('counts one kin, a day and a vowel rightly', () => {
    const v = structuredClone(w);
    const raid = raidsOf(v)[0]!;
    const [one] = alive(v).filter((p) => p['home'] === raid['neighbour']);
    for (const p of alive(v)) if (p.id !== one!.id) p['home'] = '';
    const page = raidPage(v, raid.id, line)!;
    expect(page.rows.find((r) => r.name === 'Their kin here')!.text).toBe(
      `${one!['name'] as string}, who would not strike their own`,
    );
    expect(page.who).toMatch(/^\d+ armed folk of \S+, an? \w+ \w+ (1 day|\d+ days) [a-z-]+\.$/);
    expect(page.who).not.toMatch(/ a [aeiou]| 1 days/);
  });
});
