// Test helper: a fight staged with raiders and a Gifted among those who stand (P8 Slice 8, V-443).
import type { EngineContent, EntityRow, WorldState } from '../core/index.ts';
import { addEntity, alive } from '../entity/index.ts';
import { giftOf, giftSystem } from '../gift/index.ts';
import { lawRow } from '../law/index.ts';
import { needOf } from '../needs/index.ts';
import { raidSystem } from '../raid/index.ts';
import { createSim, createWorld, type System, type SystemContext } from '../index.ts';
import { fightRaiders, type FoeKind } from './raiders.ts';

type Magic = EngineContent['fight']['magic'];

export interface Stage {
  content: EngineContent;
  /** `contextFor` of engine sim, which only tests may import. */
  context: (w: WorldState, sim: ReturnType<typeof createSim>, system: System) => SystemContext;
  /** Grown-ups who stand, the Gifted first; how many raiders and how often they hit. */
  stand: number;
  raiders: number;
  strike: number;
  school?: string;
  /** Spells they know ('' untaught). */
  spells?: string;
  /** The Strange ways law, and whether the valley has a tale of their magic. */
  ways?: string;
  seen?: boolean;
  weapon?: string;
  /** Rounds of the fight, if not the game's. */
  rounds?: number;
  foe?: FoeKind;
  /** Changes the dials of fight.json `magic`. */
  dials?: (m: Magic) => Magic;
}

/** The game, everyone grown brave enough to stand, with `dials` turned. */
const staged = (game: EngineContent, dials: Stage['dials'] = (m) => m): EngineContent => ({
  ...game,
  fight: {
    ...game.fight,
    courage: { ...game.fight.courage, stand: -1000 },
    magic: dials(game.fight.magic),
  },
});

/** Every spell that has a chance set to `chance` in 100. */
export const always =
  (chance: number) =>
  (m: Magic): Magic => ({
    ...m,
    lone: chance,
    spells: Object.fromEntries(Object.entries(m.spells).map(([k, s]) => [k, { ...s, chance }])),
  });

/** Makes `p` a Gifted of `school`, rested, who knows `spells` ('' for one never taught). */
export function makeGifted(w: WorldState, p: EntityRow, school: string, spells: string): EntityRow {
  const g = giftOf(w, p.id)!;
  Object.assign(g, { tier: 'gifted', school, power: 5, taught: spells ? w.begunEvent : 0, spells });
  needOf(w, p.id, 'rest')!['value'] = 9000;
  return g;
}

export function setLaw(w: WorldState, law: string, setting: string): void {
  const row = lawRow(w, law);
  if (row) row['setting'] = setting;
  else addEntity(w, 'law', { law, setting, line: 0, changed: w.tick });
}

/** A tale in the valley of `p`'s magic. */
export const taleOf = (w: WorldState, p: EntityRow): number =>
  addEntity(w, 'story', {
    ...{ tale: 'gift-sign', event: w.begunEvent, words: '{}', about: p.id, told: 1 },
    ...{ first: [], young: 0 },
  });

/** Stages the fight at noon; `fight` runs it with those `folk` (all who stand if left out). */
export function stage(s: Stage) {
  const base = staged(s.content, s.dials);
  const { rounds = base.raids.fight.rounds } = s;
  const content = { ...base, raids: { ...base.raids, fight: { ...base.raids.fight, rounds } } };
  const sim = createSim(content);
  const w = createWorld(sim, 'anvil/1');
  w.tick = 400 * 1440 + 12 * 60;
  giftSystem.run!(s.context(w, sim, giftSystem));
  const ctx = s.context(w, sim, raidSystem);
  const folk = alive(w).slice(0, s.stand);
  const at = { x: folk[0]!['x'] as number, y: folk[0]!['y'] as number };
  for (const q of alive(w))
    Object.assign(q, { ...at, z: 0, doing: '', path: [], mother: 0, father: 0, partner: 0 });
  // Only the one staged has a gift.
  for (const g of w.entities['gift'] ?? []) Object.assign(g, { tier: 'none', spells: '' });
  const p = folk[0]!;
  const g = makeGifted(w, p, s.school ?? 'fire', s.spells ?? '');
  setLaw(w, 'strange-ways', s.ways ?? 'welcome');
  if (s.seen) taleOf(w, p);
  const raiders = Array.from({ length: s.raiders }, (_, i) => {
    const row = {
      raid: 0,
      name: `R${i}`,
      home: 'x',
      ...at,
      z: 0,
      state: 'in',
      hurt: '',
      until: 0,
      path: [],
      stride: 0,
    };
    const id = addEntity(w, 'raider', row);
    return w.entities['raider']!.find((r) => r.id === id)!;
  });
  const side = { neighbour: 'x', raiders, weapon: s.weapon ?? 'spear', strike: s.strike, at };
  const round = (seers: readonly EntityRow[] = folk) =>
    fightRaiders(ctx, ctx.rng(), { ...side, cause: 0, ...(s.foe && { foe: s.foe }) }, seers);
  /** Round after round to the end; `between` runs after each. */
  const fight = (seers: readonly EntityRow[] = folk, between = () => {}) => {
    let out = round(seers);
    while (out.ended === 'on') {
      between();
      out = round(seers);
    }
    if (out.ended === 'none') throw new Error('nobody stood');
    const line = w.log.find((e) => e.id === out.line)!;
    return { ...out, text: String(line.data['fight']) };
  };
  return { w, sim, ctx, content, folk, p, g, raiders, round, fight, at };
}
