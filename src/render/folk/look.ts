// What a person looks like in cloth (8U Slice 3, docs/FIRELIT_CLOTH.md "Faces and figures"): their
// people, age, hair and trade as the worker sends them, and the dress, hat, beard and skin their own
// number picks, so the same person always looks the same. The parts in body.ts and heads.ts
// read it; nothing here is a game rule and nothing is kept.
import { content } from '../../content/index.ts';
import type { PersonView } from '../../worker/index.ts';

export type Race = 'human' | 'elf' | 'dwarf' | 'orc' | 'giant' | 'halfling' | 'goblin';
export type Tool =
  'none' | 'axe' | 'rod' | 'fork' | 'bow' | 'ladle' | 'hammer' | 'basket' | 'pick' | 'sack';

export interface Look {
  id: number;
  race: Race;
  female: boolean;
  /** How far grown, 0 to 1; under 1 they are drawn as a child. */
  grown: number;
  /** Past three fifths of their people's years, and past four fifths (white hair). */
  old: boolean;
  elder: boolean;
  hair: string;
  hairColour: string;
  cloth: string;
  trim: string;
  skin: string;
  beard: string;
  hat: string;
  tool: Tool;
}

export const isChild = (l: Look): boolean => l.grown < 1;

/** The cloth and trim dyes; the skins of each people. */
const CLOTHS = [
  '#3f6d86',
  '#b0482c',
  '#6b7a3c',
  '#c08a34',
  '#7d5a86',
  '#3f7a6c',
  '#9c5a34',
  '#51628f',
  '#a8566a',
  '#77694f',
] as const;
const TRIMS = ['#d3a02f', '#f0dfba', '#cf5a22', '#5f86a0'] as const;
export const SKINS: Readonly<Record<Race, readonly string[]>> = {
  human: ['#e3b08c', '#d99f78', '#cf9068', '#e8bd9c', '#b87a54'],
  elf: ['#f1d6b6', '#e6c39c', '#c99a72', '#8f6246'],
  dwarf: ['#e0a57f', '#c98e68', '#dfa381', '#a8704e'],
  orc: ['#7f9a56', '#6c8a52', '#8c9c5c', '#5f7d58'],
  giant: ['#cf9a7c', '#c08a70', '#a9826e', '#dcae90'],
  halfling: ['#e2a982', '#d6966c', '#b97a52', '#eab893'],
  goblin: ['#a3ad4c', '#8fa24a', '#b5b05a', '#7f9c50'],
};
const OLD_HAIR = '#cfcabd';

/** What each trade carries, by ability id; the rest carry nothing. */
const CARRIES: Readonly<Record<string, Tool>> = {
  cooking: 'ladle',
  fishing: 'rod',
  crafting: 'hammer',
  smithing: 'hammer',
  building: 'hammer',
  foraging: 'basket',
  herbalism: 'basket',
  woodcutting: 'axe',
  farming: 'fork',
  hunting: 'bow',
  mining: 'pick',
  stoneworking: 'pick',
};

/** The person's own pick of a list: the same id and slot always give the same one. */
function pick<T>(id: number, slot: number, list: readonly T[]): T {
  let n = Math.imul(id * 7 + 13, 374761393) + Math.imul(slot * 31 + 5, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return list[((n ^ (n >>> 16)) >>> 0) % list.length]!;
}

/** Beards and hats: men's and women's of each people that wears them; the others go bare. */
function dressed(id: number, race: Race, female: boolean, elder: boolean) {
  if (race === 'dwarf')
    return female
      ? { beard: 'none', hat: 'none' }
      : elder
        ? { beard: 'long', hat: 'none' }
        : {
            beard: pick(id, 8, ['fork', 'braid', 'round']),
            hat: pick(id, 9, ['none', 'cap', 'none']),
          };
  if (race !== 'human') return { beard: 'none', hat: 'none' };
  return female
    ? { beard: 'none', hat: pick(id, 5, ['none', 'none', 'scarf', 'band', 'none']) }
    : {
        beard: pick(id, 4, ['none', 'full', 'short', 'tash', 'full']),
        hat: pick(id, 5, ['none', 'cap', 'none', 'hood', 'none']),
      };
}

export function lookOf(p: PersonView): Look {
  const race = (p.race in SKINS ? p.race : 'human') as Race;
  const { id } = p;
  const years = content.races.find((r) => r.id === race)!;
  const trade = content.abilities.find((a) => a.name === p.trade)?.id ?? '';
  const grown = Math.min(1, p.age / years.maturityYears);
  const elder = p.age > years.lifespanYears * 0.8;
  const child = grown < 1;
  const dress = dressed(id, race, p.sex === 'f', elder);
  return {
    id,
    race,
    female: p.sex === 'f',
    grown,
    old: p.age > years.lifespanYears * 0.62,
    elder,
    hair: p.look.hair,
    hairColour: elder ? OLD_HAIR : p.look.hairColour,
    cloth: pick(id, 1, CLOTHS),
    trim: pick(id, 2, TRIMS),
    skin: pick(id, 3, SKINS[race]),
    beard: child ? 'none' : dress.beard,
    hat: child ? 'none' : dress.hat,
    tool: child ? 'none' : (CARRIES[trade] ?? 'none'),
  };
}

/** How tall each people stands beside a human. */
const HEIGHT: Readonly<Record<Race, number>> = {
  human: 1,
  elf: 1.05,
  dwarf: 0.86,
  orc: 1.06,
  giant: 1.34,
  halfling: 0.7,
  goblin: 0.72,
};

/** Their height beside a grown human's: a child grows a little each year. */
export const heightOf = (l: Look): number =>
  HEIGHT[l.race] * (isChild(l) ? 0.62 + 0.34 * l.grown : 1);

/** How broad each people's body is, and how big their head, beside a human's. */
const BREADTH: Partial<Record<Race, number>> = {
  orc: 1.26,
  giant: 1.26,
  elf: 0.88,
  goblin: 0.86,
  halfling: 1.02,
};
const HEAD: Partial<Record<Race, number>> = {
  giant: 0.86,
  goblin: 1.2,
  halfling: 1.16,
  elf: 0.96,
  orc: 0.98,
};
export const breadthOf = (l: Look): number => BREADTH[l.race] ?? 1;
export const headOf = (l: Look): number => HEAD[l.race] ?? 1;
/** Where the feet stand in the 60 by 90 box. */
export const feetOf = (l: Look): number => (l.race === 'dwarf' ? 83 : 88);
