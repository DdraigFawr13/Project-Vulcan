// The coat over someone's dress outdoors in the cold (V-190, V-413): a cloak, a leather or a hide
// coat hanging open so the dress still shows; a ragged one dull, short and holed, a fine one edged
// in gold. Which coat and look come from the worker (GAME-02).
import type { Placing } from './cover.ts';
import { feetOf, type Look } from './look.ts';
import { hemOf } from './mapdress.ts';
import { mix } from './parts.ts';
import type { Laid } from './picture.ts';

export interface CoatLook {
  art: string;
  look: 'plain' | 'ragged' | 'fine';
}

/** Each coat's cloth and edge. */
const COATS: Readonly<Record<string, readonly [string, string]>> = {
  cloak: ['#5d6f95', '#8a9cc0'],
  leather: ['#a8552a', '#d08a4a'],
  hide: ['#6a4a30', '#d8d0bc'],
};
const WORN = '#4a4238';
const GOLD = '#deb45a';

function dyesOfCoat({ art, look }: CoatLook): Record<string, string> {
  const [cloth, edge] = COATS[art] ?? COATS['cloak']!;
  const coat =
    look === 'ragged'
      ? mix(cloth, WORN, 0.45)
      : look === 'fine'
        ? mix(cloth, '#ffffff', 0.08)
        : cloth;
  const coatEdge = look === 'fine' ? GOLD : look === 'ragged' ? mix(edge, WORN, 0.5) : edge;
  return { coat, coatEdge, coatFar: mix(coat, '#1c1218', 0.35) };
}

/** The coat's cloth, collar, gold hem and holes from each side, its hem at `h`. */
const FROM = {
  s: (h: number, cloak: boolean) => {
    const x = cloak ? 18 : 22;
    return {
      cloth: [
        `M18 34C9 44 7 62 6 ${h}L${x} ${h}L25 36Z`,
        `M42 34C51 44 53 62 54 ${h}L${60 - x} ${h}L35 36Z`,
      ],
      collar: 'M16 34C24 39 36 39 44 34L44 40C36 44 24 44 16 40Z',
      gold: `M6 ${h - 3}h13v3h-13ZM41 ${h - 3}h13v3h-13Z`,
      holes: 'M11 58h4v4h-4ZM46 64h4v5h-4ZM10 70h3v3h-3Z',
    };
  },
  n: (h: number, _cloak: boolean) => ({
    cloth: [`M17 34C9 46 8 62 7 ${h}L53 ${h}C52 62 51 46 43 34Z`],
    collar: 'M17 34L43 34 45 40 15 40Z',
    gold: `M7 ${h - 3}h46v3h-46Z`,
    holes: 'M11 58h4v4h-4ZM46 64h4v5h-4ZM10 70h3v3h-3Z',
  }),
  e: (h: number, cloak: boolean) => ({
    cloth: [
      cloak
        ? `M22 34C12 46 10 62 9 ${h}L30 ${h}C32 60 34 46 37 35Z`
        : `M20 35C16 50 14 64 14 ${h - 4}L34 ${h - 4}C36 60 37 46 38 35Z`,
    ],
    collar: 'M20 34L39 34 39 40 20 40Z',
    gold: cloak ? `M9 ${h - 3}h21v3h-21Z` : `M14 ${h - 7}h20v3h-20Z`,
    holes: 'M16 60h4v4h-4ZM24 68h4v4h-4Z',
  }),
} as const;

export function coatParts(
  coat: CoatLook,
  l: Look,
  facing: 's' | 'n' | 'e',
  at: Placing,
): { parts: Laid[]; dyes: Record<string, string> } {
  const hem = Math.min(hemOf(l) + 1, feetOf(l) - 6) - (coat.look === 'ragged' ? 5 : 0);
  const { cloth, collar, gold, holes } = FROM[facing](hem, coat.art === 'cloak');
  const parts: Laid[] = [
    ...cloth.map((path) => ({ path, dye: 'coat', at })),
    { path: collar, dye: 'coatEdge', at },
  ];
  if (coat.look === 'fine') parts.push({ path: gold, dye: 'coatEdge', at, flat: true });
  if (coat.look === 'ragged') parts.push({ path: holes, dye: 'boot', at, flat: true });
  return { parts, dyes: dyesOfCoat(coat) };
}
