// The shape of a drawn person's parts: a path, the dye it is sewn in, which way the thread runs, and
// whether it goes without an outline. Dyes are names, settled per person by `dyesOf`.
import type { Look } from './look.ts';

export type Part = readonly [path: string, dye: string, thread: number, flat?: true];

/** The neck of most peoples, from any side. */
export const NECK: Part = ['M26 30h9v8h-9Z', 'neck', 0];

/** Parts of the look that ask for them, in the order they are sewn. */
export type Rows = readonly (readonly [when: (l: Look) => boolean, parts: readonly Part[]])[];
export const always = (): boolean => true;
export const woman = (l: Look): boolean => l.female;
export const beard =
  (...kinds: string[]) =>
  (l: Look): boolean =>
    kinds.includes(l.beard);
export const hat =
  (kind: string) =>
  (l: Look): boolean =>
    l.hat === kind;

/** The parts of `rows` this look wears. */
export const worn = (rows: Rows, l: Look): Part[] =>
  rows.flatMap(([when, parts]) => (when(l) ? parts : []));

/** `a` moved `t` of the way to `b`; both `#rrggbb`. */
export function mix(a: string, b: string, t: number): string {
  const at = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2]
    .map((i) =>
      Math.round(at(a, i) + (at(b, i) - at(a, i)) * t)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/** Threads everyone shares. */
const SHARED: Readonly<Record<string, string>> = {
  dark: '#2a2233',
  white: '#f4ead2',
  tusk: '#fff3d8',
  lip: '#8f2c1c',
  apron: '#efe3c6',
  boot: '#3a2a26',
  wood: '#8a5a34',
  iron: '#6d7f8c',
  sack: '#c9a765',
  leaf: '#66743a',
  fur: '#8a7a66',
  rosy: '#e0805c',
  gold: '#d3a02f',
  woad: '#33658f',
  soot: '#3a3038',
  toy: '#cf5a22',
  elfEye: '#2f5a4a',
  halflingEye: '#4a2f1c',
  orcEye: '#f3e2a0',
  goblinEye: '#f6d765',
};

/** Every dye by name, as this person wears it. */
export function dyesOf(l: Look): Readonly<Record<string, string>> {
  const { cloth, trim, skin, hairColour: hair } = l;
  return {
    ...SHARED,
    ...{ cloth, trim, skin, hair },
    hoodCloth: mix(cloth, '#000000', 0.15),
    capCloth: mix(cloth, '#f4ead2', 0.35),
    belt: mix(trim, '#000000', 0.3),
    hairLight: mix(hair, '#ffffff', 0.08),
    hairDark: mix(hair, '#000000', 0.1),
    neck: mix(skin, '#000000', 0.16),
    brow: mix(skin, '#1c2a18', 0.45),
    mouth: mix(skin, '#401818', 0.62),
    freckle: mix(skin, '#3a1c12', 0.6),
    nose: mix(skin, '#8f3c20', 0.3),
  };
}
