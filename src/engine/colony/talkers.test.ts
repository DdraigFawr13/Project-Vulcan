// Who has talked with whom (engine colony `elder.ts`): a tale held by one person can change its
// teller, when the bard sings it to them again (tales `songs.ts`), and the new teller counts.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import { addEntity, alive, entityOf } from '../entity/index.ts';
import { createSim, createWorld } from '../index.ts';
import { talkersOf, trustOf } from './elder.ts';

describe('talkers', () => {
  it('count the newest teller of a tale held since before', () => {
    const w = createWorld(createSim(content), 'kiln');
    const [a, b, c] = alive(w);
    const id = addEntity(w, 'tale', {
      person: a!.id,
      story: 1,
      level: 0,
      teller: b!.id,
      line: 1,
      day: 0,
      heard: 0,
    });
    expect(talkersOf(w, content, b!)).toEqual([a!.id]);
    expect(talkersOf(w, content, c!)).toEqual([]);
    const before = trustOf(w, content, c!).trust;
    Object.assign(entityOf(w, 'tale', id)!, { teller: c!.id });
    expect(talkersOf(w, content, b!)).toEqual([]);
    expect(talkersOf(w, content, c!)).toEqual([a!.id]);
    expect(trustOf(w, content, c!).trust).toBe(before + content.colony.elder.listener);
  });
});
