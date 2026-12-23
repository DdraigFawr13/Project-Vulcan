// Heads seen from the side, facing east (the west side is the mirror), for the people on the map, in
// the same 60 by 90 box as heads.ts. Drawn for V-413.
import { isChild, type Look, type Race } from './look.ts';
import { always, beard, hat, NECK, woman, type Part, type Rows } from './parts.ts';

const long = (l: Look) => l.hair === 'long' || l.hair === 'braid';
const EYE = (dye: string, x = 37.4, y = 18): Part => [`M${x} ${y}h2.6v4.6h-2.6Z`, dye, 0, true];
const SKULL: Part = [
  'M19 20C18 3 41 3 42 18L45 24 42 26C42 34 37 38 30 37C22 36 19 30 19 20Z',
  'skin',
  0,
];
const HUMAN_HAT: Rows = [
  [hat('cap'), [['M17 19C13 -2 43 -3 44 14L48 18 43 19C36 14 25 14 17 19Z', 'capCloth', 30]]],
  [hat('scarf'), [['M16 34C7 -3 44 -5 44 14C38 12 33 14 32 20L33 34 28 38Z', 'trim', 30]]],
  [hat('band'), [['M17 15C25 10 36 9 43 12L43 17C36 14 25 15 17 20Z', 'trim', 0]]],
  [hat('hood'), [['M15 36C5 -5 45 -6 45 13C38 11 34 14 33 20L34 34 30 40Z', 'hoodCloth', 80]]],
];

export const SIDE: Readonly<Record<Race, Rows>> = {
  human: [
    [always, [NECK, SKULL, EYE('dark')]],
    [
      beard('full'),
      [['M29 24C33 28 40 29 43 26C46 36 41 45 34 45C28 42 26 32 29 24Z', 'hair', 88]],
    ],
    [
      beard('short'),
      [['M29 25C33 29 40 29 43 26C44 34 39 39 33 38C28 36 27 30 29 25Z', 'hair', 88]],
    ],
    [beard('tash'), [['M35 26C38 24 42 25 44 27L43 30C40 28 37 29 35 30Z', 'hair', 0, true]]],
    [
      (l) => !long(l) && l.hair !== 'short',
      [['M17 24C12 -1 42 -2 43 14C36 11 32 12 29 16L27 24 22 28Z', 'hair', 20]],
    ],
    [
      (l) => l.hair === 'short',
      [['M16 26C10 -3 44 -4 44 15C38 13 33 15 31 18L29 26 24 30Z', 'hair', 30]],
    ],
    [long, [['M15 30C9 -3 44 -3 44 14C38 12 33 15 31 20L30 36 20 40Z', 'hair', 60]]],
    [(l) => l.hair === 'long', [['M16 28C11 38 13 46 15 48L30 48C32 42 30 34 28 28Z', 'hair', 88]]],
    [
      (l) => l.hair === 'braid',
      [
        ['M17 30C10 38 12 48 12 54L19 54C20 46 23 40 25 34Z', 'hair', 30],
        ['M11 51h9v4h-9Z', 'trim', 0],
      ],
    ],
    ...HUMAN_HAT,
  ],
  elf: [
    [
      always,
      [
        NECK,
        ['M20 20C19 5 40 5 41 19L43.5 24 41 27C40 34 36 39 31 38C24 36 20 30 20 20Z', 'skin', 0],
        EYE('elfEye', 36.8, 19),
        [
          'M15 30C9 -2 43 -3 43 14C37 11 33 14 31 19L30 36C31 44 29 48 28 50L14 50C12 42 13 36 15 30Z',
          'hair',
          60,
        ],
        ['M30 24C26 22 20 16 15 12C16 21 21 29 29 30Z', 'skin', 60],
      ],
    ],
  ],
  dwarf: [
    [always, [['M18 22C17 7 42 7 43 21L47 27 43 30C41 40 21 40 18 30Z', 'skin', 0]]],
    [
      (l) => l.beard !== 'none',
      [['M28 27C33 32 41 32 45 29C49 42 44 54 38 60C30 54 25 42 28 27Z', 'hair', 88]],
    ],
    [beard('braid', 'fork'), [['M34 48h9v4h-9Z', 'trim', 0]]],
    [always, [['M42 24C48 25 48 30 43 30Z', 'nose', 0, true], EYE('dark', 37, 20)]],
    [(l) => l.elder && !l.female, [['M18 28C14 22 16 15 21 13L26 28Z', 'hair', 80]]],
    [
      (l) => l.hat !== 'cap' && (l.female || !l.elder),
      [['M16 29C8 3 43 3 44 18C38 14 33 16 31 20L29 30Z', 'hair', 20]],
    ],
    [hat('cap'), [['M16 20C14 3 44 3 45 18C36 14 25 15 16 20Z', 'apron', 20]]],
    [
      woman,
      [
        ['M18 26C11 34 13 46 15 50L23 50C24 42 26 36 27 30Z', 'hair', 70],
        ['M14 45h9v4h-9Z', 'trim', 0],
      ],
    ],
  ],
  orc: [
    [
      always,
      [
        ['M22 30h15v8h-15Z', 'neck', 0],
        ['M17 20C16 3 43 3 44 19L47 25 45 30C44 40 36 42 30 41C22 40 17 34 17 20Z', 'skin', 0],
        ['M31 24C27 18 21 15 17 16C19 24 24 30 31 31Z', 'skin', 30],
        ['M34 17C38 16 42 17 45 20L44 23C41 20 37 20 34 21Z', 'brow', 0, true],
        EYE('orcEye', 38, 21.5),
        ['M36 35C40 33 43 33 45 33L44 37 37 37Z', 'mouth', 0, true],
      ],
    ],
    [(l) => !isChild(l), [['M40 36C40 31 41 28 42.5 26C45 29 45 33 44 36Z', 'tusk', 90]]],
    [
      woman,
      [
        ['M16 26C8 -3 45 -4 45 14C38 10 33 13 31 18L27 26Z', 'hair', 60],
        ['M17 24C10 34 12 44 13 52L20 52C21 44 24 36 25 28Z', 'hair', 30],
        ['M12 47h9v4h-9Z', 'trim', 0],
      ],
    ],
    [(l) => !l.female && !l.old, [['M22 12C16 2 26 -4 36 4C32 6 27 8 22 12Z', 'hair', 90]]],
  ],
  goblin: [
    [
      always,
      [
        NECK,
        ['M18 21C17 4 41 4 42 19L52 27 42 30C41 38 36 41 30 41C22 40 18 32 18 21Z', 'skin', 0],
        ['M32 22C22 13 10 9 2 10C7 21 18 30 31 32Z', 'skin', 20],
        ['M35 21a3.8 4 0 1 0 7.6 0a3.8 4 0 1 0 -7.6 0Z', 'goblinEye', 0, true],
        EYE('dark', 39, 19),
        ['M34 34C38 36 42 35 44 33L43 37 35 37Z', 'mouth', 0, true],
      ],
    ],
    [woman, [['M17 24C11 0 43 -1 43 17C36 11 27 13 17 24Z', 'trim', 30]]],
    [
      (l) => !l.female && !l.old,
      [['M20 11C17 2 24 0 27 5C28 -2 34 0 35 6C39 2 41 7 38 11C33 7 25 7 20 11Z', 'hair', 90]],
    ],
  ],
  giant: [
    [
      always,
      [
        ['M23 30h13v9h-13Z', 'neck', 0],
        ['M17 20C16 2 43 2 43 19L47 27 43 29C42 38 36 41 30 41C22 40 17 34 17 20Z', 'skin', 0],
        EYE('dark', 37.4, 20),
      ],
    ],
    [
      (l) => l.female || isChild(l),
      [['M15 30C7 -5 45 -6 45 14C38 9 33 13 31 19L28 32Z', 'hair', 60]],
    ],
    [woman, [['M16 26C9 36 12 46 12 54L23 53C24 44 26 36 27 30Z', 'hair', 30]]],
    [
      (l) => !l.female && !isChild(l),
      [
        ['M28 26C33 31 40 31 44 28C48 42 42 54 36 57C28 52 24 40 28 26Z', 'hair', 88],
        ['M32 46h9v4h-9Z', 'trim', 0],
        ['M17 27C14 20 17 14 20 12L25 27Z', 'hair', 80],
      ],
    ],
  ],
  halfling: [
    [
      always,
      [
        ['M26 32h8v7h-8Z', 'neck', 0],
        ['M16 21C15 5 43 5 43 20L46 26 43 28C43 37 37 40 30 40C22 39 17 34 16 21Z', 'skin', 0],
        EYE('halflingEye', 37, 20),
        ['M34 28a3 2.4 0 1 0 6 0a3 2.4 0 1 0 -6 0Z', 'rosy', 0, true],
        ...(
          [
            [13, 20],
            [12, 13],
            [15, 7],
            [21, 3],
            [28, 3],
            [34, 6],
            [16, 25],
          ] as const
        ).map(([x, y], i): Part => [
          `M${x} ${y}a5.4 4.9 0 1 0 10.8 0a5.4 4.9 0 1 0 -10.8 0Z`,
          i % 2 ? 'hairLight' : 'hairDark',
          i * 50,
        ]),
        ['M19 13a6 5 0 1 0 12 0a6 5 0 1 0 -12 0Z', 'hair', 40],
      ],
    ],
  ],
};
