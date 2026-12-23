// Heads seen from behind, for people walking away on the map, in the same 60 by 90 box as heads.ts,
// and the closed eyes laid over a front face. Drawn for V-413.
import type { Race } from './look.ts';
import { always, hat, NECK, woman, type Part, type Rows } from './parts.ts';

const back = (d: string, dye = 'hair'): Part => [d, dye, 80];
const CROWN = back('M16 22C10 -2 50 -2 44 22C44 32 38 37 30 37C22 37 16 32 16 22Z');
const HUMAN_BACK: Rows = [
  [always, [NECK, CROWN]],
  [(l) => l.hair === 'long', [back('M16 20C12 32 13 42 17 48L43 48C47 42 48 32 44 20Z')]],
  [(l) => l.hair === 'braid', [back('M26 34h8v22h-8Z'), ['M25 51h10v4h-10Z', 'trim', 0]]],
  [hat('cap'), [['M16 22C10 -3 50 -3 44 22C36 25 24 25 16 22Z', 'capCloth', 30]]],
  [hat('scarf'), [['M15 26C8 -5 52 -5 45 26C44 34 36 40 30 44C24 40 16 34 15 26Z', 'trim', 30]]],
  [hat('band'), [['M15 15C24 19 36 19 45 15L45 20C36 24 24 24 15 20Z', 'trim', 0]]],
  [hat('hood'), [['M14 34C5 -6 55 -6 46 34C40 42 20 42 14 34Z', 'hoodCloth', 80]]],
];
const EARS = (d: string): Part => [d, 'skin', 0];
export const BACK: Readonly<Record<Race, Rows>> = {
  human: HUMAN_BACK,
  elf: [
    [
      always,
      [
        NECK,
        EARS(
          'M18 26C14 21 11 16 9 11C16 13 20 17 22 22ZM42 26C46 21 49 16 51 11C44 13 40 17 38 22Z',
        ),
        CROWN,
        back('M16 20C12 32 14 44 18 49L42 49C46 44 48 32 44 20Z'),
      ],
    ],
  ],
  dwarf: [
    [always, [['M17 22C17 6 43 6 43 22C43 34 38 40 30 40C22 40 17 34 17 22Z', 'skin', 0]]],
    [
      (l) => l.elder && !l.female,
      [back('M16 22C18 27 42 27 44 22C46 36 38 41 30 41C22 41 14 36 16 22Z')],
    ],
    [
      (l) => !(l.elder && !l.female),
      [back('M15 25C9 1 51 1 45 25C46 36 38 42 30 42C22 42 14 36 15 25Z')],
    ],
    [hat('cap'), [['M15 23C12 2 48 2 45 23C36 26 24 26 15 23Z', 'apron', 20]]],
    [
      woman,
      [
        back('M16 28C10 36 13 46 17 50L23 48 24 34ZM44 28C50 36 47 46 43 50L37 48 36 34Z'),
        ['M13 44h9v4h-9ZM38 44h9v4h-9Z', 'trim', 0],
      ],
    ],
  ],
  orc: [
    [
      always,
      [
        ['M22 30h16v8h-16Z', 'neck', 0],
        EARS(
          'M17 28C10 25 8 21 7 17C13 16 18 20 20 24ZM43 28C50 25 52 21 53 17C47 16 42 20 40 24Z',
        ),
        ['M16 20C16 3 44 3 44 20C46 34 38 40 30 40C22 40 14 34 16 20Z', 'skin', 0],
      ],
    ],
    [
      woman,
      [
        back('M15 24C9 -3 51 -3 45 24C44 34 38 38 30 38C22 38 16 34 15 24Z'),
        back('M26 34h8v22h-8Z'),
        ['M25 50h10v4h-10Z', 'trim', 0],
      ],
    ],
    [(l) => !l.female && !l.old, [back('M24 20C22 -5 38 -5 36 20C33 24 27 24 24 20Z')]],
  ],
  goblin: [
    [
      always,
      [
        NECK,
        EARS('M20 32C8 30 0 22 -4 13C6 12 16 17 22 23ZM40 32C52 30 60 22 64 13C54 12 44 17 38 23Z'),
        ['M18 20C17 4 43 4 42 20C43 32 37 40 30 40C23 40 17 32 18 20Z', 'skin', 0],
      ],
    ],
    [woman, [['M17 25C12 0 48 0 43 25C38 30 22 30 17 25Z', 'trim', 30]]],
    [
      (l) => !l.female && !l.old,
      [back('M22 16C21 2 26 1 27 6C28 -1 33 -1 34 6C35 1 39 2 38 16C34 21 26 21 22 16Z')],
    ],
  ],
  giant: [
    [
      always,
      [
        ['M23 30h14v9h-14Z', 'neck', 0],
        back('M15 24C8 -5 52 -5 45 24C46 36 38 42 30 42C22 42 14 36 15 24Z'),
      ],
    ],
    [woman, [back('M15 24C10 34 12 46 15 54L45 54C48 46 50 34 45 24Z')]],
  ],
  halfling: [
    [
      always,
      [
        ['M26 32h8v7h-8Z', 'neck', 0],
        back('M17 22C14 4 46 4 43 22C43 32 37 38 30 38C23 38 17 32 17 22Z'),
        ...(
          [
            [12, 22],
            [11, 14],
            [15, 7],
            [22, 4],
            [29, 4],
            [36, 8],
            [38, 15],
            [37, 23],
            [18, 28],
            [30, 28],
          ] as const
        ).map(([x, y], i): Part => [
          `M${x} ${y}a5.6 5 0 1 0 11.2 0a5.6 5 0 1 0 -11.2 0Z`,
          i % 2 ? 'hairLight' : 'hairDark',
          0,
        ]),
        ['M21 17a5.6 5 0 1 0 11.2 0a5.6 5 0 1 0 -11.2 0Z', 'hairLight', 0],
      ],
    ],
  ],
};

/** Closed eyes, laid over the front face: skin over the eyes, then a dark line. */
export const SHUT: Rows = [
  [
    always,
    [
      ['M20 16h20v9h-20Z', 'skin', 0, true],
      ['M21.6 21h6v2.2h-6ZM32.4 21h6v2.2h-6Z', 'dark', 0, true],
    ],
  ],
];
