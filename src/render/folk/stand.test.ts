// People drawn for the map: every people, sex, age and side makes a whole figure in their own dress,
// as tall as they are, that steps as it walks; a coat leaves the dress in sight.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import { heightOf, lookOf, type Who } from './look.ts';
import { SHEET } from './picture.ts';
import { stand, type Stood } from './stand.ts';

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
});
