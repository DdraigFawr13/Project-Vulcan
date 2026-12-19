// P7 Slice 9 part 2 (V-364 defaults): magic on a tile's page, each row from a line with why?;
// dark-path sections tagged Secret till the valley knows; a called rain names its caller.
import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import { createSim, createWorld, TICKS_PER_DAY } from '../engine/index.ts';
import { addEntity } from '../engine/entity/index.ts';
import { tileMagic } from './magictile.ts';
import { weatherOf } from './views.ts';

const world0 = () => createWorld(createSim(content), 'ledger/1');

describe('magic on a tile', () => {
  it('a finished stone circle names its stages, what it does near it, and its lessons', () => {
    const world = world0();
    const line = world.begunEvent;
    addEntity(world, 'bigwork', {
      ...{ kind: 'circle', name: 'the Ledger Stone Circle', state: 'done', stage: 2 },
      ...{ x: 20, y: 20, w: 5, h: 5, line, ended: line },
    });
    expect(tileMagic(world, 19, 20)).toEqual({});
    const [sec] = tileMagic(world, 22, 22).magic!;
    expect(sec!.head).toBe('the Ledger Stone Circle');
    const row = (n: string) => sec!.rows.find((r) => r.name === n);
    expect(row('What')!.text).toBe(
      'Stone Circle, finished: ring, standing stones and lintels laid',
    );
    expect(row('Raised')!.why).toBe(line);
    expect(row('Near it')!.text).toBe(
      'Within 6 tiles a Gifted counts 2 stronger, an hour of lessons counts twice and a cast costs half the rest',
    );
    expect(row('Lessons')!.text).toBe('None yet');
  });

  it('a raised beast by a door is Secret till the moot hears of it', () => {
    const world = world0();
    const [p] = world.entities['person']!;
    const home = addEntity(world, 'house', { x: 30, y: 30, w: 4, h: 4, state: 'built', of: 0 });
    const raised = {
      ...{ kind: 'beast', of: 0, what: 'A dead ox', by: p!.id, home },
      ...{ until: world.tick + 90 * TICKS_PER_DAY, line: world.begunEvent, seen: 0, heard: 0 },
    };
    addEntity(world, 'raised', raised);
    const [sec] = tileMagic(world, 31, 31).magic!;
    expect(sec).toMatchObject({ head: 'By the door', tag: 'Secret' });
    expect(sec!.rows[0]!.text).toContain(`raised by ${p!['name'] as string}`);
    expect(sec!.rows[0]!.why).toBe(world.begunEvent);
    world.entities['raised']![0]!['heard'] = 1;
    expect(tileMagic(world, 31, 31).magic![0]!.tag).toBe('Known');
  });

  it('a called rain names its caller on the weather line', () => {
    const world = world0();
    const [p] = world.entities['person']!;
    expect(weatherOf(world).words).not.toContain('called by');
    const day = Math.floor(world.tick / TICKS_PER_DAY);
    addEntity(world, 'skycall', {
      caller: p!.id,
      kind: 'rain',
      day,
      by: 0,
      line: world.begunEvent,
    });
    expect(weatherOf(world).words).toMatch(new RegExp(`, called by ${p!['name'] as string}$`));
  });
});
