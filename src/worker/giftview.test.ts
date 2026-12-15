// P7 Slice 5 (V-338): the gift section on the person sheet, Secret until the valley holds a tale of
// the person's magic and Known after, the face's mark, a faint gift's one row, a spent gift's, and
// the Strange ways law's list, which never names a secret Gifted.
import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import { addEntity, createSim, createWorld, type EntityRow } from '../engine/index.ts';
import { giftView, knownGifted } from './giftview.ts';
import { lineOf } from './lines.ts';

const band = (rows: { band: string }[]) => rows.map((r) => r.band);

describe('the gift on screen', () => {
  const w = createWorld(createSim(content), 'anvil');
  const [p, q, r, s] = (w.entities['person'] ?? []) as [EntityRow, EntityRow, EntityRow, EntityRow];
  const line = w.begunEvent;
  const gift = (who: EntityRow, more: Record<string, number | string>) =>
    addEntity(w, 'gift', {
      ...{ person: who.id, tier: 'gifted', school: 'earth', power: 4, why: '', line },
      ...{ taught: 0, spells: '', last: 0, knacks: 0, casts: 0, over: 0, castLine: 0 },
      ...{ overLine: 0, signLine: 0, spentLine: 0, lesson: 0 },
      ...more,
    });
  gift(p, { taught: line, spells: 'mend|shape_stone', last: line, casts: 7, castLine: line });
  gift(q, { tier: 'faint', school: 'fire', power: 1, knacks: 3 });
  gift(r, { tier: 'none', school: 'life', power: 0, spentLine: line });

  it('shows a secret Gifted to the player alone, and a faint or spent gift without a mark', () => {
    const g = giftView(w, p).gift!;
    expect(g.tag).toBe('Secret');
    expect(g.known).toBe(false);
    expect(band(g.rows)).toEqual(['Gift', 'Came', 'Taught', 'Spells', 'Cast', 'Secret']);
    expect(g.rows[0]!.text).toBe('Gifted in earth, power 4.');
    expect(g.rows[2]!.text).toBe('Knows Mend, Shape stone.');
    expect(g.rows[3]).toMatchObject({ text: '5 casts left today, of 5.', mark: 'earth' });
    expect(g.rows[4]).toMatchObject({ text: 'Cast 7 times.' });
    const faint = giftView(w, q).gift!;
    expect(faint.known).toBeUndefined();
    expect(faint.rows.map((x) => x.text)).toEqual([
      'A faint gift of fire: no spells, only knacks at work (3 so far).',
    ]);
    const spent = giftView(w, r).gift!;
    expect(spent.known).toBeUndefined();
    expect(spent.rows[0]).toMatchObject({ band: 'Gone', text: 'The gift of life is gone.' });
    expect(giftView(w, s)).toEqual({});
    expect(knownGifted(w).rows).toEqual([]);
  });

  it('is known once someone else holds a tale of a sign, and the Laws page lists them', () => {
    const words = JSON.stringify({ name: p['name'], sign: 'a stone split in her hand' });
    const story = addEntity(w, 'story', { tale: 'gift-sign', event: line, words, about: p.id });
    addEntity(w, 'tale', { person: q.id, story, level: 1, line, heard: 30, day: 30 });
    const g = giftView(w, p).gift!;
    expect(g.tag).toBe('Known');
    expect(g.known).toBe(true);
    const known = g.rows.find((x) => x.band === 'Known')!;
    expect(known.text).toMatch(/^Since .+ of year 1: There is something about /);
    expect(known.note).toContain('Heard of by 1.');
    expect(knownGifted(w).rows).toEqual([expect.objectContaining({ why: line, school: 'earth' })]);
  });

  it('counts who fears or thinks well of a known Gifted, and words the Gift for the law (V-334)', () => {
    q['culture'] = 'skarn';
    s['culture'] = 'tylwyth';
    const words = JSON.stringify({ name: p['name'], spell: 'mend' });
    const story = addEntity(w, 'story', { tale: 'gift-seen', event: line, words, about: p.id });
    addEntity(w, 'tale', { person: s.id, story, level: 1, teller: 0, line, heard: 31, day: 31 });
    const known = giftView(w, p).gift!.rows.find((x) => x.band === 'Known')!;
    expect(known.note).toMatch(/1 fear \w+ as a witch/);
    expect(known.note).toMatch(/1 revere /);
    const list = knownGifted(w);
    expect(list.ways).toBe(content.gift.sheet.ways['welcome']);
    expect(list.rows[0]!.text).toMatch(/1 revere /);
  });

  it('marks spell lines with the caster school, and only spell lines', () => {
    const sim = createSim(content);
    const at = (type: string) => ({ id: 9, tick: 0, type, data: {}, actors: [p.id], causes: [] });
    expect(lineOf(w, sim, at('gift.cast')).mark).toBe('earth');
    expect(lineOf(w, sim, at('gift.sign')).mark).toBeUndefined();
    for (const id of content.gift.sheet.marked)
      expect(content.events.some((e) => e.id === id)).toBe(true);
    for (const id of content.gift.sheet.tales)
      expect(content.tales.tales.some((t) => t.id === id)).toBe(true);
  });
});
