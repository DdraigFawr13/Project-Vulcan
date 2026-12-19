// The gilt school marks (P7 Slice 5, V-338 q1): a small gold-leaf shape for each school of magic,
// and a diamond for magic in general, drawn beside the gift, before spell lines and on a Gifted
// face. Gilt (`--gilt-leaf`, `--gilt`) is for these marks only; ember still means "on".
import { SHAPES } from '../content/index.ts';

const NS = 'http://www.w3.org/2000/svg';

/** A school's mark (`gift` or an unknown school: the diamond) as an inline SVG with class `cls`. */
export function giftMark(school: string, cls = 'gm'): SVGSVGElement {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', `${cls} s-${SHAPES[school] ? school : 'gift'}`);
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', SHAPES[school] ?? SHAPES['gift']!);
  svg.append(path);
  if (school === 'mind') {
    const pupil = document.createElementNS(NS, 'circle');
    for (const [k, v] of [
      ['cx', '8'],
      ['cy', '8'],
      ['r', '2'],
      ['class', 'pupil'],
    ])
      pupil.setAttribute(k!, v!);
    svg.append(pupil);
  }
  return svg;
}
