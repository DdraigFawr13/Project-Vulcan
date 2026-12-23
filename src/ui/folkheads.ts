// Heads for the band's figures, one table for each people: neck, head, beard, eyes, mouth, hair, hat.
// In the same 60 by 90 box as folkbody.ts.
import { isChild, type Look, type Race } from './folklook.ts';
import { always, woman, type Part, type Rows } from './folkparts.ts';

const beard =
  (...kinds: string[]) =>
  (l: Look): boolean =>
    kinds.includes(l.beard);
const hat =
  (kind: string) =>
  (l: Look): boolean =>
    l.hat === kind;
const BRAIDED = new Set(['braid', 'long']);

const HUMAN: Rows = [
  [
    always,
    [
      ['M26 30h8v8h-8Z', 'neck', 0],
      ['M18 20C18 4 42 4 42 20L41 26C39 36 21 36 19 26Z', 'skin', 0],
    ],
  ],
  [beard('full'), [['M18 22C21 29 39 29 42 22C44 36 38 44 30 45C22 44 16 36 18 22Z', 'hair', 88]]],
  [beard('short'), [['M18 24C22 30 38 30 42 24C42 34 36 38 30 38C24 38 18 34 18 24Z', 'hair', 88]]],
  [beard('tash'), [['M23 27C27 24 33 24 37 27L36 30C32 28 28 28 24 30Z', 'hair', 0, true]]],
  [always, [['M23 18h3.4v4.4h-3.4ZM33.6 18h3.4v4.4h-3.4Z', 'dark', 0, true]]],
  [beard('none'), [['M26 28C28 30 32 30 34 28C33 32 27 32 26 28Z', 'lip', 0, true]]],
  [
    (l) => !BRAIDED.has(l.hair) && l.hair !== 'short',
    [['M17 20C15 1 45 1 43 20C40 13 36 11 30 11C24 11 20 13 17 20Z', 'hair', 20]],
  ],
  [
    (l) => l.hair === 'short',
    [['M16 23C11 -1 49 -1 44 23C42 14 36 15 30 14C24 12 18 15 16 23Z', 'hair', 30]],
  ],
  [
    (l) => BRAIDED.has(l.hair),
    [['M16 25C10 0 50 0 44 25C42 15 36 12 30 9C24 12 18 15 16 25Z', 'hair', 60]],
  ],
  [
    (l) => l.hair === 'braid',
    [
      ['M42 24C49 32 45 42 47 50L42 49C39 42 40 34 39 28Z', 'hair', 30],
      ['M42 48h6v4h-6Z', 'trim', 0],
    ],
  ],
  [hat('cap'), [['M16 18C12 -2 48 -2 44 18C36 13 24 13 16 18Z', 'capCloth', 30]]],
  [
    hat('scarf'),
    [['M15 28C8 -4 52 -4 45 28L41 34C43 18 38 12 30 12C22 12 17 18 19 34Z', 'trim', 30]],
  ],
  [hat('band'), [['M16 14C24 9 36 9 44 14L44 18C36 13 24 13 16 18Z', 'trim', 0]]],
  [
    hat('hood'),
    [['M14 34C6 -5 54 -5 46 34L41 34C44 16 38 10 30 10C22 10 16 16 19 34Z', 'hoodCloth', 80]],
  ],
];

const DWARF: Rows = [
  [always, [['M17 22C17 8 43 8 43 22L42 30C40 40 20 40 18 30Z', 'skin', 0]]],
  [beard('long'), [['M16 26C20 31 40 31 44 26C46 44 38 54 30 60C22 54 14 44 16 26Z', 'hair', 88]]],
  [
    beard('fork'),
    [['M16 26C20 31 40 31 44 26C45 40 40 48 36 54L30 46 24 54C20 48 15 40 16 26Z', 'hair', 88]],
  ],
  [
    beard('braid', 'round'),
    [['M16 26C20 31 40 31 44 26C45 40 38 48 30 48C22 48 15 40 16 26Z', 'hair', 88]],
  ],
  [
    beard('braid'),
    [
      ['M26 46C24 52 26 56 30 61C34 56 36 52 34 46Z', 'hair', 30],
      ['M25 48h10v3h-10Z', 'trim', 0],
    ],
  ],
  [always, [['M27 24C26 30 34 30 33 24Z', 'nose', 0, true]]],
  [beard('none'), [['M25 32C28 35 33 35 36 31C34 37 27 38 25 32Z', 'lip', 0, true]]],
  [always, [['M22 20h3v4h-3ZM35 20h3v4h-3Z', 'dark', 0, true]]],
  // Old men go bald on top.
  [
    (l) => l.elder && !l.female,
    [['M16 27C14 22 15 16 18 14L18 27ZM44 27C46 22 45 16 42 14L42 27Z', 'hair', 80]],
  ],
  [hat('cap'), [['M15 20C14 4 46 4 45 20C36 16 24 16 15 20Z', 'apron', 20]]],
  [
    (l) => l.hat !== 'cap' && (l.female || !l.elder),
    [['M15 24C10 4 50 4 45 24C42 14 36 13 30 14C24 13 18 14 15 24Z', 'hair', 20]],
  ],
  [
    woman,
    [
      ['M15 22C10 32 12 44 17 50L20 36ZM45 22C50 32 48 44 43 50L40 36Z', 'hair', 70],
      ['M12 44h7v4h-7ZM41 44h7v4h-7Z', 'trim', 0],
    ],
  ],
];

const ELF: Rows = [
  [
    always,
    [
      ['M26 30h8v8h-8Z', 'neck', 0],
      ['M19 20C19 5 41 5 41 20L40 26C38 35 33 39 30 39C27 39 22 35 20 26Z', 'skin', 0],
      ['M23.5 20h3v4.4h-3ZM33.5 20h3v4.4h-3Z', 'elfEye', 0, true],
      ['M27 31C29 32.5 31 32.5 33 31C32 34 28 34 27 31Z', 'lip', 0, true],
      ['M16 25C10 0 50 0 44 25C42 15 36 12 30 9C24 12 18 15 16 25Z', 'hair', 60],
      [
        'M20 23C16 20 13 16 10 11C10 20 14 28 20 29ZM40 23C44 20 47 16 50 11C50 20 46 28 40 29Z',
        'skin',
        60,
      ],
    ],
  ],
];

const ORC: Rows = [
  [
    always,
    [
      ['M23 30h14v8h-14Z', 'neck', 0],
      [
        'M17 22C10 16 8 17 7 19C9 25 13 29 18 30ZM43 22C50 16 52 17 53 19C51 25 47 29 42 30Z',
        'skin',
        30,
      ],
      ['M16 20C16 3 44 3 44 20L45 28C43 39 36 41 30 41C24 41 17 39 15 28Z', 'skin', 0],
      [
        'M17 19C22 15 27 17 30 20C33 17 38 15 43 19L42 22C37 19 33 20 30 23C27 20 23 19 18 22Z',
        'brow',
        0,
        true,
      ],
      ['M22 22h4v3h-4ZM34 22h4v3h-4Z', 'orcEye', 0, true],
      ['M23.5 22h2v3h-2ZM35 22h2v3h-2Z', 'dark', 0, true],
      ['M22 34C27 32 33 32 38 34C34 37 26 37 22 34Z', 'mouth', 0, true],
    ],
  ],
  [
    (l) => !isChild(l),
    [
      [
        'M21 36C21 32 22 30 23 28C25 30 25.5 33 25 36ZM39 36C39 32 38 30 37 28C35 30 34.5 33 35 36Z',
        'tusk',
        90,
      ],
    ],
  ],
  [
    woman,
    [
      ['M15 24C9 -2 51 -2 45 24C42 12 36 9 30 9C24 9 18 12 15 24Z', 'hair', 60],
      ['M44 22C50 32 47 42 48 52L42 50C41 42 41 32 41 26Z', 'hair', 30],
      ['M42 46h6v4h-6Z', 'trim', 0],
    ],
  ],
  [(l) => !l.female && !l.old, [['M25 9C24 -5 36 -5 35 9C33 7 27 7 25 9Z', 'hair', 90]]],
];

const GOBLIN: Rows = [
  [
    always,
    [
      ['M26 30h8v8h-8Z', 'neck', 0],
      [
        'M20 22C10 14 2 12 -4 13C0 22 8 30 20 32ZM40 22C50 14 58 12 64 13C60 22 52 30 40 32Z',
        'skin',
        20,
      ],
      ['M18 20C17 4 43 4 42 20L41 27C38 36 33 41 30 41C27 41 22 36 19 27Z', 'skin', 0],
      [
        'M20 22a4.2 4 0 1 0 8.4 0a4.2 4 0 1 0 -8.4 0ZM31.6 22a4.2 4 0 1 0 8.4 0a4.2 4 0 1 0 -8.4 0Z',
        'goblinEye',
        0,
      ],
      ['M23.5 19.5h2v5h-2ZM35 19.5h2v5h-2Z', 'dark', 0, true],
      ['M30 23C28 28 27 32 29 34C31 35 32 33 32.5 31C33 28 31 26 30 23Z', 'neck', 90, true],
      ['M24 34C28 37 32 37 36 34C34 39 26 39 24 34Z', 'mouth', 0, true],
    ],
  ],
  [woman, [['M17 22C13 0 47 0 43 22C41 13 36 11 33 12C28 13 22 11 17 22Z', 'trim', 30]]],
  [
    (l) => !l.female && !l.old,
    [['M22 10C21 2 26 1 27 6C28 -1 33 -1 34 6C35 1 39 2 38 10C34 7 26 7 22 10Z', 'hair', 90]],
  ],
];

const GIANT: Rows = [
  [
    always,
    [
      ['M24 30h12v9h-12Z', 'neck', 0],
      ['M16 20C15 2 45 2 44 20L44 29C43 38 36 41 30 41C24 41 17 38 16 29Z', 'skin', 0],
      ['M22.5 20h3v4h-3ZM34.5 20h3v4h-3Z', 'dark', 0, true],
      ['M27 23C26 29 34 29 33 23Z', 'neck', 90, true],
    ],
  ],
  [
    (l) => l.female || isChild(l),
    [
      ['M26 32C28 34 32 34 34 32C33 36 27 36 26 32Z', 'lip', 0, true],
      ['M15 26C9 -4 51 -4 45 26C43 14 37 9 30 9C23 9 17 14 15 26Z', 'hair', 60],
    ],
  ],
  [
    woman,
    [
      [
        'M16 24C10 34 13 44 12 54L19 52C18 42 20 34 19 28ZM44 24C50 34 47 44 48 54L41 52C42 42 40 34 41 28Z',
        'hair',
        30,
      ],
    ],
  ],
  [
    (l) => !l.female && !isChild(l),
    [
      ['M16 25C20 31 40 31 44 25C47 44 38 54 30 56C22 54 13 44 16 25Z', 'hair', 88],
      ['M26 45h8v4h-8Z', 'trim', 0],
    ],
  ],
];

/** A halfling's curls: eight round the brow, light and dark by turns. */
const CURLS: readonly Part[] = Array.from({ length: 8 }, (_, i) => {
  const turn = ((180 + i * 25.7) * Math.PI) / 180;
  const x = (25 + 13 * Math.cos(turn)).toFixed(1);
  const y = (17 + 10 * Math.sin(turn)).toFixed(1);
  const dye = i % 2 ? 'hairLight' : 'hairDark';
  return [`M${x} ${y}a5 4.5 0 1 0 10 0a5 4.5 0 1 0 -10 0Z`, dye, i * 50];
});

const HALFLING: Rows = [
  [
    always,
    [
      ['M26 32h8v7h-8Z', 'neck', 0],
      ['M16 21C15 5 45 5 44 21C46 36 38 40 30 40C22 40 14 36 16 21Z', 'skin', 0],
      ['M22.5 20h3.4v4.6h-3.4ZM34 20h3.4v4.6h-3.4Z', 'halflingEye', 0, true],
      [
        'M19 28a3 2.4 0 1 0 6 0a3 2.4 0 1 0 -6 0ZM35 28a3 2.4 0 1 0 6 0a3 2.4 0 1 0 -6 0Z',
        'rosy',
        0,
        true,
      ],
      ['M25 32C28 35 32 35 35 32C33 37 27 37 25 32Z', 'lip', 0, true],
      ...CURLS,
      [
        'M23 11a4 3.6 0 1 0 8 0a4 3.6 0 1 0 -8 0ZM30 11a4 3.6 0 1 0 8 0a4 3.6 0 1 0 -8 0Z',
        'hair',
        40,
      ],
    ],
  ],
];

export const HEADS: Readonly<Record<Race, Rows>> = {
  human: HUMAN,
  elf: ELF,
  dwarf: DWARF,
  orc: ORC,
  giant: GIANT,
  halfling: HALFLING,
  goblin: GOBLIN,
};
