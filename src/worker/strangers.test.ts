// P5.9, P5.14 on the page's side: the words the screens show for homes, the hall and a stranger,
// worked from a real run of anvil's first valley. The content is tuned as the engine's strangers
// test tunes it, so this takes weeks, not half a year: homes wanted at once, the first stranger
// certain on the first month's day after the hall stands (V-331), always a couple.
import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import { clockAt, createSim, createWorld, hallOf, step } from '../engine/index.ts';
import { buildView } from './build.ts';
import { peopleOf, walkersOf } from './people.ts';
import { homeOf, homeRows, homesRow, strangerOf, strangersLawView } from './strangers.ts';

const s = content.strangers;
const tuned = {
  ...content,
  strangers: {
    ...s,
    home: { ...s.home, after: 0 },
    couple: 100,
    // The month's odds certain; the first still waits for the hall (V-331).
    draw: { ...s.draw, base: 100, food: [{ days: 0, rate: 100 }] },
  },
};
const sim = createSim(tuned);
const DAY = 1440;
const line = (e: { id: number }) => ({ id: e.id }) as never;

// Seeds searched in order for a band that splits on its first stranger (VR-24); ledger/1 split
// on 2026-12-15, after the first stranger came to wait for the hall (V-331).
const SEEDS = ['ledger/1', 'crow/1', 'anvil/1', 'smoke/2'];

type World = ReturnType<typeof createWorld>;
const people = (w: World) => w.entities['person'] ?? [];

/** Homes planned and worded, the hall, then the first stranger at the green and the band's word:
 * the world, the stranger, the band who answered and the Strangers law's page. */
function toVerdict(seed: string) {
  const w = createWorld(sim, seed);
  const planned = () => buildView(w).houses.some((h) => /'s home$/.test(h.name));
  for (let h = 0; h < 10 * 24 && !planned(); h += 1) step(w, sim, 60);
  expect(planned()).toBe(true);
  // Homes: who still wants one, who is next, and whose home each plan is.
  const homes = homesRow(w)!;
  expect(homes.need).toMatch(/^homes of their own for \d: /);
  expect(homes.next).toMatch(/^Next: \w+'s home/);
  const waiting = people(w).find((p) => homeOf(w, p)?.why);
  expect(homeOf(w, waiting!)!.text).toMatch(/wanted a home of (his|her) own since 1 Thawmonth/);
  // Everyone has moved out of the first cottage, which is the hall.
  for (let d = 0; d < 30 && !hallOf(w); d += 1) step(w, sim, DAY);
  const hall = hallOf(w)!;
  const rows = homeRows(w, hall, line).rows!.map((r) => r.name);
  expect(rows).toEqual(['Role', 'Beds', 'Feasts', 'Mourning']);
  expect(buildView(w).houses.find((h) => h.id === hall.id)?.name).toBe('hall');
  // A stranger at the green: a page of their own and no face in the strip's list. An hour at a
  // time to the next month's first morning, then a minute at a time: the band may answer within
  // the hour they arrive, and the page is read while they wait.
  const dawn = () => {
    const c = clockAt(w.tick, sim.content.calendar);
    return c.day === 1 && c.hour === sim.content.strangers.draw.hour;
  };
  for (let h = 0; h < 30 * 24 && !dawn(); h += 1) step(w, sim, 60);
  let st;
  for (let m = 0; m < 3 * DAY && !st; m += 1) {
    step(w, sim, 1);
    st = people(w).find((p) => p['status'] === 'stranger' && p['stranger']);
  }
  const page = strangerOf(w, st!)!;
  expect(page.who).toMatch(/^A stranger at the green · /);
  expect(page.rows.map((r) => r.name)).toContain('From');
  expect(page.rows.find((r) => r.name === 'Now')!.text).toMatch(/waiting at the green/);
  expect(peopleOf(w).find((p) => p.id === st!.id)?.status).toBe('stranger');
  const band = people(w).filter((p) => p['status'] === 'alive').length;
  // The band's word, the law's on a split, and each answer.
  for (let h = 0; h < 4 && !w.systems['strangers']?.['last']; h += 1) step(w, sim, 60);
  const law = strangersLawView(w);
  expect(law.verdict!.text).toMatch(/: \d for, \d against\. /);
  return { w, st: st!, band, law };
}

describe('strangers and homes in words', () => {
  it('words the homes going up, the hall, a stranger at the green and the law on a split', () => {
    let run: ReturnType<typeof toVerdict> | undefined;
    for (const seed of SEEDS) {
      run = toVerdict(seed);
      if (run.law.verdict!.text.includes('Split')) break;
    }
    const { w, st, band, law } = run!;
    // A band that splits: the law decides and each of the band answers (asserted, not skipped).
    expect(law.verdict!.text).toContain('Split');
    expect(law.answers).toHaveLength(band);
    expect(law.about).toContain('Those in need lets in someone fleeing hunger');
    // Let in, they are among the people; turned away and off the map, they leave the page's people.
    step(w, sim, 2 * DAY);
    const shown = walkersOf(w).some((x) => x.id === st['id']);
    expect(shown).toBe(st['status'] === 'alive');
  }, 60000);
});
