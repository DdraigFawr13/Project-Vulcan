// A gilt school mark as a standalone SVG, for the map's ward marks over doors (P7 S9); the shapes'
// one home is content `giftshapes.ts`.
import { SHAPES } from '../content/index.ts';

/** A school's mark as a standalone SVG in `fill` with an `ink` edge, for a map texture. */
export function markSvg(school: string, fill: string, ink: string): string {
  const d = SHAPES[school] ?? SHAPES['gift']!;
  const stroke =
    school === 'air'
      ? `stroke="${fill}" fill="none" stroke-width="2"`
      : `fill="${fill}" stroke="${ink}" stroke-width="1"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="-1 -1 18 18"><path d="${d}" ${stroke}/></svg>`;
}
