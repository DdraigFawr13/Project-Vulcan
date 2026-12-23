// Bodies, dress and tools for the band's figures, in a 60 by 90 box with the feet at 88 (a dwarf's
// box is lower: feet at 83). Everyone but the dwarves shares one body, made broader or slighter in
// figure.ts.
import type { Look } from './folklook.ts';
import { always, woman, type Part, type Rows } from './folkparts.ts';

const carries =
  (tool: Look['tool']) =>
  (l: Look): boolean =>
    l.tool === tool;
const man = (l: Look): boolean => !l.female;
const bare = (l: Look): boolean => l.race === 'halfling' || l.race === 'goblin' || l.grown < 1;

/** Long tools stand behind the body; the rest are held in front. */
const BEHIND: Rows = [
  [
    carries('axe'),
    [
      ['M49 30h4v54h-4Z', 'wood', 90],
      ['M53 31C62 28 65 36 62 44L53 41Z', 'iron', 0],
    ],
  ],
  [
    carries('rod'),
    [
      ['M50 2L52 2 53 86 50 86Z', 'wood', 90],
      ['M51 3L58 12 58 46 57 46 57 13 50.5 5Z', 'apron', 90, true],
      ['M57 44C62 48 62 56 57 62C52 56 52 48 57 44ZM54 62L57 58 60 62Z', 'iron', 90, true],
    ],
  ],
  [
    carries('fork'),
    [
      ['M49 26h4v60h-4Z', 'wood', 90],
      ['M43 8h3v12h3v-12h4v12h3v-12h3v18h-16Z', 'iron', 90],
    ],
  ],
  [carries('bow'), [['M52 20C66 34 66 62 52 78L51 74C61 60 61 38 51 24Z', 'wood', 90]]],
  [
    carries('pick'),
    [
      ['M47 24h4v60h-4Z', 'wood', 90],
      ['M36 26C44 18 56 18 64 28C56 24 44 24 36 26Z', 'iron', 0],
    ],
  ],
];

const INFRONT: Rows = [
  [
    carries('ladle'),
    [
      ['M46 40h3v24h-3Z', 'wood', 90],
      ['M42 34a6 6 0 1 0 11 0Z', 'iron', 0],
    ],
  ],
  [
    carries('hammer'),
    [
      ['M45 42h4v26h-4Z', 'wood', 90],
      ['M38 36h18v9h-18Z', 'iron', 0],
    ],
  ],
  [
    carries('basket'),
    [
      ['M36 62C36 78 58 78 58 62Z', 'sack', 0],
      ['M36 62C40 54 54 54 58 62Z', 'leaf', 0],
    ],
  ],
];

export const BODY: Rows = [
  ...BEHIND,
  [
    (l) => !bare(l),
    [
      ['M20 74h9v14h-12Z', 'boot', 0],
      ['M31 74h9l3 14h-12Z', 'boot', 0],
    ],
  ],
  [
    bare,
    [
      [
        'M20 74h8v9C28 88 24 88 13 88C14 84 19 84 20 80ZM32 74h8v6C41 84 46 84 47 88C36 88 32 88 32 83Z',
        'skin',
        0,
      ],
    ],
  ],
  // Long hair falls behind the shoulders.
  [
    (l) => l.race === 'elf' || (l.race === 'human' && l.hair === 'long'),
    [['M17 18C12 30 14 42 18 46L42 46C46 42 48 30 43 18Z', 'hair', 88]],
  ],
  [
    woman,
    [
      ['M20 36C14 50 10 66 9 80L51 80C50 66 46 50 40 36Z', 'cloth', 90],
      ['M10 72L50 72 51 80 9 80Z', 'trim', 0],
    ],
  ],
  [
    man,
    [
      ['M18 36C13 48 13 62 14 74L46 74C47 62 47 48 42 36Z', 'cloth', 90],
      ['M14 67L46 67 46 74 14 74Z', 'trim', 0],
    ],
  ],
  [always, [['M15 54L45 54 45 59 15 59Z', 'belt', 0]]],
  // Half the women wear an apron.
  [(l) => l.female && l.id % 2 === 1, [['M23 58L37 58 40 76 20 76Z', 'apron', 90]]],
  [
    always,
    [
      ['M18 38C11 44 9 54 12 62L18 61 21 46ZM42 38C49 44 51 54 49 62L42 61 39 46Z', 'cloth', 60],
      ['M11 60h7v6h-7ZM43 60h7v6h-7Z', 'skin', 0],
    ],
  ],
  ...INFRONT,
  // Hair on a halfling's feet; a giant's fur collar.
  [
    (l) => l.race === 'halfling',
    [['M15 84l5 -2 5 2 0 2 -9 0ZM35 84l5 -2 5 2 0 2 -9 0Z', 'hairDark', 90, true]],
  ],
  [
    (l) => l.race === 'giant',
    [
      [
        'M12 46C14 36 22 34 30 37C38 34 46 36 48 46C42 50 36 44 30 46C24 44 18 50 12 46Z',
        'fur',
        60,
      ],
    ],
  ],
];

export const DWARF_BODY: Rows = [
  [always, [['M18 72h10v10h-13ZM32 72h10l3 10h-13Z', 'boot', 0]]],
  ...BEHIND,
  [
    always,
    [
      ['M14 38C8 48 6 62 8 74L52 74C54 62 52 48 46 38Z', 'cloth', 90],
      ['M10 60L50 60 50 65 9 65Z', 'trim', 0],
      ['M8 44C4 50 4 58 8 62L16 60 16 44ZM52 44C56 50 56 56 52 60L44 58 44 44Z', 'cloth', 45],
    ],
  ],
  ...INFRONT,
];

/** A child's plaything, by their number: a wooden horse, a ball, or empty hands. */
export const TOYS: readonly (readonly Part[])[] = [
  [
    ['M47 60h2.5v26h-2.5Z', 'wood', 90],
    ['M44 52C48 44 58 48 57 56L52 57 50 62 45 61Z', 'gold', 0],
  ],
  [['M6 60a7 7 0 1 0 14 0a7 7 0 1 0 -14 0Z', 'toy', 40]],
  [],
];
