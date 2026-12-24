// The mark each founder's face has (Phase 8P Slice 6, docs/SOMEONE_TO_FOLLOW.md "Faces"): paint,
// freckles, rings, a headband or a white streak, laid over the head from the front, the side and the
// back. Which founder has which is the worker's word (faces.ts). None is red or shaped like a cut: the
// game has real wounds.
import type { Look, Race } from './look.ts';
import type { Part } from './parts.ts';

/** Where a people's face has room, seen from the front, in the heads' own box; the middle is x 30. */
interface Face {
  /** The middle of the brow, and how tall a mark there may be. */
  brow: readonly [y: number, tall: number];
  /** The middle of a cheek, `x` out from the middle. */
  cheek: readonly [x: number, y: number];
  /** The lowest point of an ear. */
  ear: readonly [x: number, y: number];
  /** The headband: half its width, and its lower edge at the temples. */
  band: readonly [x: number, y: number];
}

const FACES: Readonly<Record<Race, Face>> = {
  human: { brow: [14.5, 5], cheek: [8, 25], ear: [13, 27], band: [13.6, 16] },
  elf: { brow: [15, 6], cheek: [7.4, 27], ear: [13.4, 27], band: [13.4, 17] },
  dwarf: { brow: [16.4, 5], cheek: [9.6, 27], ear: [14, 28], band: [13.6, 18] },
  orc: { brow: [12.6, 9], cheek: [9.4, 28.4], ear: [19.2, 24], band: [14, 14] },
  giant: { brow: [13, 8], cheek: [9.4, 27], ear: [14.6, 28], band: [14, 15] },
  halfling: { brow: [16.6, 4.4], cheek: [9, 27.6], ear: [15, 28], band: [14.4, 15] },
  goblin: { brow: [14, 6], cheek: [8.6, 30], ear: [21, 25.5], band: [12.6, 16] },
};

const dot = (x: number, y: number, r: number): string =>
  `M${(x - r).toFixed(1)} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const lozenge = (x: number, y: number, w: number, h: number): string =>
  `M${x} ${y - h}L${x + w} ${y}L${x} ${y + h}L${x - w} ${y}Z`;
/** `path` for the left cheek and its mirror for the right. */
const both = (path: (side: 1 | -1) => string): string => path(-1) + path(1);

/** A lock from the crown to the temple. */
const LOCK: Partial<Record<Race, string>> = {
  human: 'M27 4C19 6 16.5 13 16.6 22L20.6 18C21.4 13 24.6 9.6 29.6 8.6Z',
  elf: 'M27 4C19 6 15.8 14 15.8 23L19.8 19C20.8 13 24.6 9.6 29.6 7.6Z',
  dwarf: 'M27 7C19 8 16 14 16 22L19.4 18C20.6 14.6 24.6 12.4 29.6 12Z',
  orc: 'M26 4C18 6 15.6 14 15.6 22L19.2 17C20.6 12.6 24.6 9.2 29 8.2Z',
  giant: 'M26 4C18 6 15.4 15 15.6 24L19.2 18C20.6 13 24.6 9.4 29 8.2Z',
  halfling: 'M27 5C19 5 13.6 11 13.4 21L18.6 18C20.4 13 24.4 10.4 29.6 9.6Z',
};

function bandParts(l: Look, plate: boolean): Part[] {
  const [x, y] = FACES[l.race].band;
  const [west, east, t] = [30 - x, 30 + x, y - 4];
  const cloth: Part = [
    `M${west + 0.6} ${t}C24 ${t - 3.6} 36 ${t - 3.6} ${east - 0.6} ${t}L${east} ${y}C36 ${y - 3.4} 24 ${y - 3.4} ${west} ${y}Z`,
    // A goblin woman's cap is in the trim's dye.
    l.race === 'goblin' ? 'woad' : 'trim',
    0,
  ];
  return plate ? [cloth, [`M27.6 ${t - 2.6}h4.8v4h-4.8Z`, 'gold', 0, true]] : [cloth];
}

function front(l: Look): Part[] {
  const f = FACES[l.race];
  const [[by, tall], [cx, cy], [ex, ey]] = [f.brow, f.cheek, f.ear];
  const at = (side: 1 | -1, out: number): string => (30 + side * out).toFixed(1);
  switch (l.mark) {
    case 'bars':
      return [
        [`M28.7 ${by - tall / 2}h2.6v${tall}h-2.6Z`, 'white', 90, true],
        [
          both(
            (s) =>
              `M${at(s, cx + 3)} ${cy - 1.6}L${at(s, cx - 3)} ${cy - 2.8}L${at(s, cx - 3)} ${cy - 0.9}L${at(s, cx + 3)} ${cy + 0.6}Z` +
              `M${at(s, cx + 2)} ${cy + 2.4}L${at(s, cx - 2.4)} ${cy + 1}L${at(s, cx - 2.4)} ${cy + 2.8}L${at(s, cx + 1.4)} ${cy + 4.4}Z`,
          ),
          'white',
          0,
          true,
        ],
      ];
    case 'diamond':
      return [
        [lozenge(30, by, tall * 0.42, tall / 2), 'woad', 90, true],
        [both((s) => lozenge(30 + s * cx, cy, 2.1, 3.2)), 'woad', 90, true],
      ];
    case 'soot':
      return [
        [
          `M${at(-1, cx + 3.4)} ${cy - 3.6}C26 ${cy - 2.6} 34 ${cy - 2.6} ${at(1, cx + 3.4)} ${cy - 3.6}L${at(1, cx + 3.2)} ${cy - 0.6}C34 ${cy + 0.4} 26 ${cy + 0.4} ${at(-1, cx + 3.2)} ${cy - 0.6}Z`,
          'soot',
          0,
          true,
        ],
      ];
    case 'freckles':
      return [
        [
          both(
            (s) =>
              dot(30 + s * (cx + 2), cy - 1.4, 0.9) +
              dot(30 + s * (cx - 0.8), cy - 0.6, 1) +
              dot(30 + s * (cx - 3.4), cy - 1.2, 0.8) +
              dot(30 + s * (cx + 0.8), cy + 1.8, 0.9) +
              dot(30 + s * (cx - 2.2), cy + 2, 0.8),
          ),
          'freckle',
          0,
          true,
        ],
      ];
    case 'rings':
      return [[both((s) => dot(30 + s * ex, ey, 3.2)), 'gold', 0]];
    case 'headband':
      return bandParts(l, true);
    case 'streak':
      return LOCK[l.race] ? [[LOCK[l.race]!, 'white', 60, true]] : [];
    default:
      return [];
  }
}

/** What shows of it from the side, facing east: the near half, moved round with the face. */
function side(l: Look): Part[] {
  const f = FACES[l.race];
  const [cx, cy] = [36.6, f.cheek[1]];
  switch (l.mark) {
    case 'bars':
      return [[`M${cx - 4} ${cy - 1}h7v2.4h-7Z`, 'white', 0, true]];
    case 'diamond':
      return [[lozenge(cx, cy, 2.6, 3.4), 'woad', 90, true]];
    case 'soot':
      return [[`M${cx - 5} ${cy - 2}h11v3h-11Z`, 'soot', 0, true]];
    case 'freckles':
      return [[dot(cx - 1.6, cy, 1.1) + dot(cx + 2, cy + 1, 1.1), 'freckle', 0, true]];
    case 'rings':
      return [[dot(27, f.ear[1] + 2, 2.8), 'gold', 0]];
    case 'headband':
      return bandParts(l, false);
    case 'streak':
      return [['M36 1C28 1 22 6 20 14L25 14C27 9 32 6 39 5Z', 'white', 60, true]];
    default:
      return [];
  }
}

/** The parts of `l`'s mark, sewn over everything else on the head. */
export function markParts(l: Look, facing: 's' | 'e' | 'n'): Part[] {
  if (facing === 'n') return l.mark === 'headband' ? bandParts(l, false) : [];
  return facing === 's' ? front(l) : side(l);
}

/** Marks on the brow or the hair, which a hat would hide. */
export const BARE: ReadonlySet<string> = new Set(['bars', 'diamond', 'headband', 'streak']);
