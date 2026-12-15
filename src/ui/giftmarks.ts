// The gilt school marks (P7 Slice 5, V-338 q1): a small gold-leaf shape for each school of magic,
// and a diamond for magic in general, drawn beside the gift, before spell lines and on a Gifted
// face. Gilt (`--gilt-leaf`, `--gilt`) is for these marks only; ember still means "on".
const SHAPES: Record<string, string> = {
  fire: 'M8 1c2 4 5 5 5 9a5 5 0 0 1-10 0c0-3 3-4 3-7 1 2 2 2 2-2z',
  water: 'M8 1c3 5 5 7 5 9a5 5 0 0 1-10 0c0-2 2-4 5-9z',
  earth: 'M1 14 6 5l3 4 2-3 4 8z',
  air: 'M2 5h8a2 2 0 1 0-2-2M2 9h11a2 2 0 1 1-2 2M2 13h6',
  life: 'M3 13C3 6 8 3 13 3c0 6-4 10-10 10zM3 13 9 7',
  mind: 'M1 8c3-5 11-5 14 0-3 5-11 5-14 0z',
  gift: 'M8 1 15 8 8 15 1 8z',
};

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
