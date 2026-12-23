// Cords sewn between two things on a page (8U Slice 5): from a person's face to each of their ties,
// and from a hurt part of the figure to what is said of it. They are drawn behind the words, again
// whenever the page's shape changes (a chain opened, a font arrived, the phone turned).
const SVG = 'http://www.w3.org/2000/svg';

export interface Cord {
  from: Element;
  to: Element;
  /** What the cord is dyed by. */
  kind: string;
}

type Shape = (ax: number, ay: number, bx: number, by: number) => string;
const at = (n: number) => Math.round(n * 10) / 10;

/** From a face in the middle out to one at a side: up or down the gap first, then across, so the
 * cord stays off the words under the faces. */
export const bowed: Shape = (ax, ay, bx, by) => {
  const x = at(ax + (bx - ax) * 0.18);
  return `M${at(ax)} ${at(ay)}C${x} ${at((ay + by) / 2)} ${x} ${at(by)} ${at(bx)} ${at(by)}`;
};

/** A slack line between two points: it hangs a little in the middle. */
export const slack: Shape = (ax, ay, bx, by) => {
  const [mx, my] = [(ax + bx) / 2, (ay + by) / 2];
  const sag = Math.min(18, Math.abs(bx - ax) / 6);
  return `M${at(ax)} ${at(ay)}Q${at(mx)} ${at(my + sag)} ${at(bx)} ${at(by)}`;
};

/** Sews `list` onto `box`, whose own things stand over them. */
export function cords(box: HTMLElement, list: readonly Cord[], shape: Shape = slack): void {
  if (!list.length) return;
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'cords');
  svg.setAttribute('aria-hidden', 'true');
  const paths = list.map((c) =>
    ['cord', 'lay'].map((cls) => {
      const path = document.createElementNS(SVG, 'path');
      path.setAttribute('class', `${cls} ${c.kind}`);
      svg.append(path);
      return path;
    }),
  );
  box.prepend(svg);
  new ResizeObserver(() => {
    const o = box.getBoundingClientRect();
    if (!o.width) return;
    const mid = (e: Element) => {
      const r = e.getBoundingClientRect();
      return [r.left + r.width / 2 - o.left, r.top + r.height / 2 - o.top] as const;
    };
    list.forEach((c, i) => {
      const d = shape(...mid(c.from), ...mid(c.to));
      for (const path of paths[i]!) path.setAttribute('d', d);
    });
  }).observe(box);
}
