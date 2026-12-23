import { describe, expect, it } from 'vitest';
import type { LedgerLine, PersonView, TieView, WalkerView } from '../worker/index.ts';
import { bowed } from './cords.ts';
import { dayOf } from './ledgerlines.ts';
import { tiesOf, type Folk } from './tiestab.ts';

// One person's page (8U Slice 5): who hangs on their web, and the day a ledger line stands under.

const folk = (houses: number[][]): Folk => ({
  everyone: [1, 2, 3, 4, 5, 6, 7, 8].map(
    (id) => ({ id, name: `P${id}`, status: 'alive' }) as unknown as PersonView,
  ),
  mates: (id) => houses.find((h) => h.includes(id)) ?? [],
  person: () => undefined,
});
const tie = (id: number, kind: TieView['kind']): TieView => ({
  ...{ id, name: `P${id}`, kind },
  said: [{ text: 'A tie.', why: 7 }],
});
const walker = (...ties: TieView[]) => ({ ties }) as unknown as WalkerView;

describe('tiesOf', () => {
  it('puts family first, then teaching, then housemates with no other tie', () => {
    const ties = tiesOf(1, walker(tie(2, 'taught'), tie(3, 'kin')), folk([[1, 3, 4]]));
    expect(ties.map((t) => [t.id, t.kind])).toEqual([
      [3, 'kin'],
      [2, 'taught'],
      [4, 'home'],
    ]);
  });

  it('takes no one in a big house for a housemate', () => {
    expect(tiesOf(1, undefined, folk([[1, 2, 3, 4, 5, 6]]))).toHaveLength(5);
    expect(tiesOf(1, undefined, folk([[1, 2, 3, 4, 5, 6, 7]]))).toEqual([]);
  });
});

describe('dayOf', () => {
  it('names the year only when it is not the newest line’s', () => {
    const line = { clock: { day: 4, monthName: 'Thawmonth', year: 2 } } as LedgerLine;
    expect(dayOf(line, 2)).toBe('4 Thawmonth');
    expect(dayOf(line, 3)).toBe('4 Thawmonth, year 2');
  });
});

describe('a cord on the web', () => {
  it('runs from one face to the other', () => {
    expect(bowed(100, 200, 0, 50)).toBe('M100 200C82 125 82 50 0 50');
  });
});
