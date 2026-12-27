// P8 Slice 10 (V-440 defaults): each fighting spell has a shape of its own on the map, none told by
// colour alone.
import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import { drawSpell } from './spellmarks.ts';

/** What a pen is told to draw, but for its colours. */
function drawn(does: string, on = { x: 96, y: 32 }): string {
  const told: string[] = [];
  const pen: unknown = new Proxy(
    {},
    {
      get:
        (_, name) =>
        (...args: number[]) => {
          const colours = ['lineStyle', 'fillStyle'].includes(String(name));
          told.push(`${String(name)} ${colours ? '' : args.map(Math.round).join(',')}`);
          return pen;
        },
    },
  );
  const inks = { ink: 1, bone: 2, ember: 3, hide: 4, red: 5 };
  drawSpell(pen as Phaser.GameObjects.Graphics, does, { x: 0, y: 0 }, on, inks);
  return told.join('\n');
}

describe('spells on the map', () => {
  it('draws every spell of a fight, no two alike', () => {
    const does = Object.values(content.fight.magic.spells).map((s) => s.does);
    expect(does.length).toBeGreaterThanOrEqual(6);
    const shapes = does.map((d) => drawn(d));
    for (const shape of shapes) expect(shape).not.toBe('');
    expect(new Set(shapes).size).toBe(new Set(does).size);
  });

  it('sends the wind from the caster toward the foe', () => {
    for (const side of [-1, 1]) {
      const lines = drawn('gust', { x: 96 * side, y: 0 }).split('\n');
      const xs = lines.filter((l) => l.startsWith('lineTo')).map((l) => parseInt(l.slice(7), 10));
      expect(xs.length).toBeGreaterThan(0);
      expect(xs.every((x) => x * side > 0)).toBe(true);
    }
  });
});
