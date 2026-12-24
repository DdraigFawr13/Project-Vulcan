// Found in the 8P Slice 6 design round: Uzgoth bled to death from a wolf's bite, and the valley went on
// singing that he "only just got away". A story whose event killed someone it names is told, sung
// and carved as a death; a death of something else, or long after, leaves it as it was.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  allLines,
  createSim,
  createWorld,
  emit,
  step,
  storiesOf,
  talesSystem,
  taleText,
  TICKS_PER_HOUR,
  type EntityRow,
} from '../index.ts';

const full = createSim(content);
// Every pair tells, and every telling grows.
const eager = {
  ...content,
  tales: {
    ...content.tales,
    pass: { meal: 100, leisure: 100, work: 100, hearth: 100, tavern: 100, perDay: 9 },
    bend: { chance: 100, traits: {}, softer: 0 },
  },
};
const talesOnly = createSim(eager, [talesSystem]);

function setUp() {
  const w = createWorld(full, 'anvil');
  const people = (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive');
  people.forEach((p, k) => Object.assign(p, { doing: 'work', x: 10 + 20 * k, y: 10, z: 0 }));
  const [bran, cai] = people as [EntityRow, EntityRow];
  const line = (
    type: string,
    who: EntityRow[],
    causes: number[],
    data: Record<string, string | number>,
  ) =>
    emit(w, full.templates, type, {
      actors: who.map((p) => p.id),
      causes,
      data: { name: who[0]!['name'] as string, ...data },
    });
  const attack = () =>
    line('wild.attacked', [bran], [w.begunEvent], {
      ...{ species: 'wolf', why: 'at the wood edge', fight: '', bitten: '' },
    });
  const hurt = (p: EntityRow, cause: number) =>
    line('health.hurt', [p], [cause], {
      ...{ what: 'was bitten by a wolf', wound: 'a deep bite', serious: 'yes' },
    });
  const die = (p: EntityRow, causes: number[]) => {
    const died = line('health.died', [p], causes, { where: 'near the town', cause: 'He bled.' });
    p['status'] = 'dead';
    const body = (w.entities['body'] ?? []).find((b) => b['person'] === p.id);
    if (body) body['died'] = died;
    else addEntity(w, 'body', { person: p.id, died });
  };
  const run = (hours = 1) => step(w, talesOnly, hours * TICKS_PER_HOUR);
  const tale = (id: string) => storiesOf(w).find((s) => s['tale'] === id)!;
  /** Every version of the tale, mildest to worst. */
  const versions = (id: string) =>
    content.tales.tales
      .find((t) => t.id === id)!
      .levels.map((_, k) => taleText(content, tale(id), k));
  return { w, bran, cai, line, attack, hurt, die, run, tale, versions };
}

describe('a story that ended in a death', () => {
  it('is never told as if they got away, once the bite has killed them', () => {
    const { bran, cai, attack, hurt, die, run, versions } = setUp();
    Object.assign(cai, { x: 11 });
    const bite = hurt(bran, attack());
    run();
    expect(versions('beast')[2]).toMatch(/only just got away/);
    die(bran, [bite]);
    run();
    const name = bran['name'] as string;
    expect(new Set(versions('beast'))).toEqual(
      new Set([`A wolf went for ${name}, who died of it.`]),
    );
    expect(new Set(versions('hurt'))).toEqual(
      new Set([`${name} was bitten by a wolf, and died of it.`]),
    );
  });

  it('follows a fever back to the wound that gave it', () => {
    const { bran, cai, line, attack, hurt, die, run, versions } = setUp();
    Object.assign(cai, { x: 11 });
    const bite = hurt(bran, attack());
    const fever = line('health.festered', [bran], [bite], { wound: 'bitten leg' });
    run();
    die(bran, [fever]);
    run();
    expect(versions('beast')[3]).toMatch(/who died of it\.$/);
  });

  it('names the one who died when it was the other', () => {
    const { bran, cai, line, hurt, die, run, versions } = setUp();
    const other = cai['name'] as string;
    const brawl = line('defy.brawled', [bran, cai], [], { other, days: '6', why: 'spite' });
    const blow = hurt(cai, brawl);
    run();
    expect(versions('brawl')[2]).toMatch(/near killed/);
    die(cai, [blow]);
    run();
    expect(versions('brawl')[2]).toBe(
      `${bran['name']} came to blows with ${other}, who died of it.`,
    );
  });

  it('stays as it was when something else killed them', () => {
    const { bran, cai, line, attack, hurt, die, run, versions } = setUp();
    Object.assign(cai, { x: 11 });
    hurt(bran, attack());
    run();
    const before = versions('beast');
    const flux = line('health.sick', [bran], [], { a: 'the flux', how: 'drank from the lake' });
    run();
    die(bran, [flux]);
    run();
    expect(versions('beast')).toEqual(before);
    expect(versions('sick')[0]).toMatch(/, and died of it\.$/);
  });

  it('does not say a telling grew when the words are the same', () => {
    const { w, bran, cai, attack, hurt, die, run } = setUp();
    const dilys = (w.entities['person'] ?? []).find(
      (p) => p['status'] === 'alive' && p !== bran && p !== cai,
    )!;
    Object.assign(cai, { x: 11 });
    const bite = hurt(bran, attack());
    run();
    die(bran, [bite]);
    run();
    Object.assign(cai, { doing: 'eat', x: 50, y: 50 });
    Object.assign(dilys, { doing: 'eat', x: 51, y: 50 });
    run(3);
    const told = allLines(w).filter(
      (e) => e.type === 'tale.told' && String(e.data['tale']).includes('died of it'),
    );
    expect(told.length).toBeGreaterThan(0);
    expect(told.map((e) => e.data['bent']).join('')).toBe('');
  });
});
