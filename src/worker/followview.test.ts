// Following one person (Phase 8P Slice 6, V-420): their quiet moments are news once and not at the
// first look; a recap tells of them first, or suggests whom to follow; their life page; and none of
// it writes to the world.
import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import {
  alive,
  createSim,
  createWorld,
  livesSystem,
  step,
  type EntityRow,
  type SimEvent,
  type Stub,
} from '../engine/index.ts';
import { contextFor } from '../engine/sim/system.ts';
import { followFeed, lifeView } from './followview.ts';
import { lineOf } from './lines.ts';
import type { RecapView } from './protocol-time.ts';

const sim = createSim(content);
const founded = createWorld(sim, 'smoke/2');

function valley() {
  const w = structuredClone(founded);
  const ctx = contextFor(w, sim, livesSystem);
  const [a, b] = alive(w) as [EntityRow, EntityRow];
  const name = (p: EntityRow) => p['name'] as string;
  const tell = (type: string, p: EntityRow, data: Record<string, string>) => {
    const line = ctx.emit(type, { actors: [p.id], data: { name: name(p), ...data } });
    step(w, sim, 1);
    return line;
  };
  step(w, sim, 1);
  return { w, a, b, name, tell, line: (e: SimEvent | Stub) => lineOf(w, sim, e) };
}
const pot = { word: 'fine', what: 'a pot' };
const recap = (id: number) =>
  ({ id, sections: [{ id: 'came', head: 'Who came', sentences: [] }] }) as unknown as RecapView;

describe('following one person', () => {
  it('sends their quiet moments once, none from before, and no alert twice', () => {
    const { w, a, b, name, tell, line } = valley();
    const feed = followFeed();
    tell('song.made', a, { bard: name(a), song: 'Hooks' });
    expect(feed.next(w, line)).toBeUndefined(); // nobody followed
    feed.follow(a.id);
    expect(feed.next(w, line)).toBeUndefined();
    const quiet = tell('song.made', a, { bard: name(a), song: 'Nets' });
    tell('song.made', b, { bard: name(b), song: 'Eels' });
    expect(feed.next(w, line)?.quiet.map((l) => l.id)).toEqual([quiet]);
    expect(feed.next(w, line)).toBeUndefined();
    // A wife's death is an alert already; it comes again as his news.
    Object.assign(a, { partner: b.id });
    const wife = tell('health.died', b, { where: 'in bed', cause: 'x' });
    expect(feed.next(w, line)?.quiet).toMatchObject([{ id: wife, of: a.id, notable: true }]);
    const loud = tell('health.died', a, { where: 'in bed', cause: 'x' });
    expect(line(w.log.find((e) => e.id === loud)!).notable).toBe(true);
    expect(feed.next(w, line)).toBeUndefined();
  });

  it('tells of them first in a recap, and with nobody followed says whom to follow', () => {
    const { w, a, name, tell, line } = valley();
    const at = tell('craft.firstFine', a, pot);
    const row = { id: 900, kind: 'season', year: 1, season: 0 } as unknown as EntityRow;
    w.entities['annal'] = [row];
    const feed = followFeed();
    // Those a valley loads with are old news: whoever is followed now is not in them.
    expect(feed.recaps(w, [recap(900)], line)).toEqual([recap(900)]);
    const [none] = feed.recaps(w, [recap(900)], line)!;
    expect(none!.suggest).toEqual([
      { person: a.id, text: expect.stringContaining('a pot'), why: at },
    ]);
    expect(none!.sections.map((s) => s.id)).toEqual(['came']);
    feed.follow(a.id);
    const [one] = feed.recaps(w, [recap(900)], line)!;
    expect(one!.suggest).toBeUndefined();
    expect(one!.sections.map((s) => [s.id, s.head])).toEqual([
      ['followed', name(a)],
      ['came', 'Who came'],
    ]);
    expect(one!.sections[0]!.sentences[0]!.lines.map((l) => l.id)).toEqual([at]);
    // Another year's recap has nothing of theirs.
    row['year'] = 2;
    expect(feed.recaps(w, [recap(900)], line)![0]!.sections).toHaveLength(1);
  });

  it('puts a life by season with its days, who comes next only once it is over, and writes nothing', () => {
    const { w, a, tell, line } = valley();
    const at = tell('craft.firstFine', a, pot);
    const living = lifeView(w, a.id)!;
    expect(living.next).toBeUndefined();
    expect(living.opening.text).toContain('with the founders');
    expect(living.seasons).toEqual([
      {
        title: 'Spring, year 1',
        told: [{ day: '1 Thawmonth', text: expect.any(String), why: at }],
      },
    ]);
    a['status'] = 'dead';
    tell('health.died', a, { where: 'in bed', cause: 'x' });
    const before = JSON.stringify(w);
    expect(lifeView(w, a.id)!.next).toBeDefined();
    const feed = followFeed();
    feed.follow(a.id);
    feed.next(w, line);
    expect(lifeView(w, 1e9)).toBeUndefined();
    expect(JSON.stringify(w)).toBe(before);
  });
});
