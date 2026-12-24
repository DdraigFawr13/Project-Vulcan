// People drawn for the map: every people, sex, age and side makes a whole figure in their own dress,
// as tall as they are, that steps as it walks; a coat leaves the dress in sight.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import { heightOf, lookOf, type Who } from './look.ts';
import { SHEET } from './picture.ts';
import { stand, type Stance, type Stood } from './stand.ts';

const DRESS = '#3f6d86';
const who = (over: Partial<Who> = {}): Who => ({
  ...{ id: 4, race: 'human', sex: 'f', age: 30, trade: '' },
  look: { hair: 'long', hairColour: '#5a3d28', dress: DRESS },
  ...over,
});
const everyone = content.races.flatMap((r) =>
  ['f', 'm'].flatMap((sex) =>
    [1, Math.floor(r.maturityYears / 2), r.maturityYears + 5, r.lifespanYears - 1].map((age) =>
      lookOf(who({ race: r.id, sex, age })),
    ),
  ),
);
const SIDES = ['s', 'n', 'e'] as const;
const same = (a: Stood, b: Stood) => a.pixels.join() === b.pixels.join();

/** How many pixels are exactly this colour. */
function count(p: Stood, hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
  let n = 0;
  for (let i = 0; i < p.pixels.length; i += 4)
    if (p.pixels[i] === r && p.pixels[i + 1] === g && p.pixels[i + 2] === b) n += 1;
  return n;
}

const GREEN = '#20e020';
/** Whether green skin, in any shade, shows where the picture says the hand is, or beside it: a beard
 * may hang over a part of the hand. */
function bareAt(p: Stood): boolean {
  const at = ((Math.floor(p.hand.y) - p.y) * p.w + Math.floor(p.hand.x) - p.x) * 4;
  return [at - 4, at, at + 4].some(
    (i) => p.pixels[i + 1]! > 60 + Math.max(p.pixels[i]!, p.pixels[i + 2]!),
  );
}

describe('stand', () => {
  it('draws everyone from every side, clear of the sheet’s edges and as tall as they are', () => {
    for (const l of everyone)
      for (const facing of SIDES) {
        const p = stand(l, { facing });
        const name = `${l.race} ${l.grown} ${facing}`;
        expect(p.x > 0 && p.y > 0 && p.x + p.w < SHEET.w && p.y + p.h < SHEET.h, name).toBe(true);
        const tall = (SHEET.y - p.y) / (40 * heightOf(l));
        expect(tall, name).toBeGreaterThan(0.75);
        expect(tall, name).toBeLessThan(1.25);
      }
  });

  it('has them in their own dress, in a coat or out of it', () => {
    const l = lookOf(who());
    const coat = { art: 'hide', look: 'plain' } as const;
    for (const facing of ['s', 'e'] as const) {
      expect(count(stand(l, { facing }), DRESS), facing).toBeGreaterThan(20);
      expect(count(stand(l, { facing, coat }), DRESS), facing).toBeGreaterThan(5);
    }
    const looks = (['plain', 'ragged', 'fine'] as const).map((look) =>
      stand(l, { facing: 's', coat: { art: 'cloak', look } }),
    );
    expect(same(looks[0]!, looks[1]!) || same(looks[0]!, looks[2]!)).toBe(false);
  });

  it('moves their legs at each step of a walk', () => {
    const l = lookOf(who({ sex: 'm' }));
    // Across a stride, so the body is as high in both: only what is under the hem tells.
    const feet = (p: Stood) => p.pixels.slice((SHEET.y - 6 - p.y) * p.w * 4).join();
    for (const facing of SIDES)
      for (const [step, across] of [
        [0, 2],
        [1, 3],
      ] as const)
        expect(feet(stand(l, { facing, step })), `${facing} ${step}`).not.toBe(
          feet(stand(l, { facing, step: across })),
        );
  });

  it('shuts a sleeper’s eyes, and makes every head in a bed as big', () => {
    const tall: number[] = [];
    for (const l of everyone) {
      const bare = { ...l, hat: 'none' };
      const [up, abed] = [stand(bare, { facing: 's' }), stand(l, { facing: 's', lying: 'asleep' })];
      expect(abed.y).toBe(up.y);
      const face = (q: Stood) => {
        const rows = Math.floor((SHEET.y - up.y) / 2);
        return Array.from({ length: rows }, (_, y) => {
          const from = (y * q.w + SHEET.x - q.x - 5) * 4;
          return q.pixels.slice(from, from + 40).join();
        }).join();
      };
      expect(face(abed), `${l.race} ${l.grown}`).not.toBe(face(up));
      tall.push(SHEET.y - stand(l, { facing: 's', lying: 'bed' }).y);
    }
    expect(Math.max(...tall)).toBeLessThan(45);
  });

  it('works, carries and kneels on the sheet, with the hand where the arm is', () => {
    for (const l of everyone) {
      const at = (over: Partial<Stance>) => stand(l, { facing: 'e', ...over });
      const [low, high, load, kneeling] = [
        at({ arm: 50, lean: 3 }),
        at({ arm: 150, lean: -1.5 }),
        at({ hug: true }),
        at({ kneel: true, arm: 60, lean: 1.5 }),
      ];
      const name = `${l.race} ${l.grown}`;
      for (const p of [low, high, load, kneeling]) {
        expect(p.x > 0 && p.y > 0 && p.x + p.w < SHEET.w && p.y + p.h < SHEET.h, name).toBe(true);
      }
      expect(high.hand.y, name).toBeLessThan(low.hand.y);
      const green = { ...l, skin: GREEN };
      for (const arm of [50, 100, 150])
        expect(bareAt(stand(green, { facing: 'e', arm })), `${name} ${arm}`).toBe(true);
      expect(kneeling.y, name).toBeGreaterThan(low.y + 1);
      expect(same(load, at({})), name).toBe(false);
    }
  });

  it('shows blood until a hurt is bound, then linen, on the side of them it is', () => {
    const l = lookOf(
      who({ sex: 'm', look: { hair: 'short', hairColour: '#5a3d28', dress: DRESS } }),
    );
    const [blood, linen] = ['#a5260f', '#f4ead2'];
    for (const { id: part } of content.health.parts)
      for (const facing of SIDES) {
        const seen = (shows: 'blood' | 'bandage') =>
          stand(l, { facing, wounds: [{ part, shows }] });
        const name = `${part} ${facing}`;
        // From the side their left arm and leg are behind them: no hurt of theirs shows on the near.
        if (facing === 'e' && part.startsWith('left')) {
          expect(count(seen('bandage'), linen), name).toBe(0);
          continue;
        }
        expect(count(seen('blood'), blood), name).toBeGreaterThan(0);
        expect(count(seen('blood'), linen), name).toBe(0);
        expect(count(seen('bandage'), linen), name).toBeGreaterThan(1);
      }
    const middle = (facing: 's' | 'n') => {
      const p = stand(l, { facing, wounds: [{ part: 'left-arm', shows: 'bandage' }] });
      const at = Array.from({ length: p.pixels.length / 4 }, (_, i) => i).filter(
        (i) => p.pixels[i * 4] === 0xf4 && p.pixels[i * 4 + 1] === 0xea,
      );
      return p.x + (at[0]! % p.w) - SHEET.x;
    };
    expect(middle('s')).toBeGreaterThan(0);
    expect(middle('n')).toBeLessThan(0);
  });

  it('has a pale rim outside the dark line for seeing from far off, on the sheet for everyone', () => {
    for (const look of everyone)
      for (const facing of SIDES) {
        const [plain, rimmed] = [false, true].map((rim) => stand(look, { facing, rim })) as [
          Stood,
          Stood,
        ];
        const at = (p: Stood, x: number, y: number) => {
          const [dx, dy] = [x - p.x, y - p.y];
          const inside = dx >= 0 && dy >= 0 && dx < p.w && dy < p.h;
          return inside
            ? [...p.pixels.subarray((dy * p.w + dx) * 4, (dy * p.w + dx) * 4 + 4)]
            : [0, 0, 0, 0];
        };
        expect(rimmed.y).toBeLessThan(plain.y);
        expect(rimmed.x).toBeGreaterThan(0);
        expect(rimmed.x + rimmed.w).toBeLessThan(SHEET.w);
        expect(rimmed.y).toBeGreaterThan(0);
        for (let y = 0; y < SHEET.h; y += 1)
          for (let x = 0; x < SHEET.w; x += 1) {
            const was = at(plain, x, y);
            if (was[3] === 255) expect(at(rimmed, x, y)).toEqual(was);
          }
      }
  });

  it('draws the dead without colour', () => {
    const { pixels } = stand(lookOf(who()), { facing: 's', lying: 'dead' });
    for (let i = 0; i < pixels.length; i += 4)
      expect(pixels[i] === pixels[i + 1] && pixels[i] === pixels[i + 2]).toBe(true);
  });
});
