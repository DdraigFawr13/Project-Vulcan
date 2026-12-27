// The region map (P1.5, sewn since 8U Slice 5), for the picker and the book's Region: the cloth
// (regioncloth.ts) under an SVG layer of names and valley markers, with tap areas of 44 px on a phone.
// A picture only; it computes no game rule (GAME-02).
import type { DragonMark, RegionView } from '../worker/index.ts';
import { lairMark } from './lairmark.ts';
import { RACE_DYE, sewRegion } from './regioncloth.ts';

type RegionSite = RegionView['sites'][number];

const NS = 'http://www.w3.org/2000/svg';
export interface RegionMapOptions {
  /** The valley drawn as chosen (ember), if any. */
  selected?: number;
  /** The settled valley's name: only it is drawn, a bead with its name for its number. */
  own?: string;
  /** The dragon in range of the chosen valley: its lair, or an arrow towards it. */
  dragon?: DragonMark;
  onValley?(id: number): void;
  onSite?(site: RegionSite): void;
}

const svg = <K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number>,
) => {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
};

/** How wide a letter of a name runs, on the whole, in map units. */
const LETTER = 5.6;

type Box = readonly [number, number, number, number];
const clear = (box: Box, boxes: Box[], width: number): boolean =>
  box[0] >= 1 &&
  box[2] <= width - 1 &&
  boxes.every((b) => box[2] < b[0] || box[0] > b[2] || box[3] < b[1] || box[1] > b[3]);

/** The region map: a canvas under an SVG of names and markers, scaled to its container's width. */
export function regionMap(view: RegionView, options: RegionMapOptions = {}): HTMLElement {
  const s = view.raster.scale;
  const W = view.width * s;
  const H = view.height * s;
  const root = document.createElement('div');
  root.className = 'rmap';
  const layer = svg('svg', {
    viewBox: `0 0 ${W} ${H}`,
    role: 'img',
    'aria-label': `Region map of ${view.seed}`,
  });
  const at = (x: number, y: number): [number, number] => [x * s + s / 2, y * s + s / 2];
  const boxes: Box[] = [
    ...view.sites.map((t) => {
      const [x, y] = at(t.x, t.y);
      return [x - 9, y - 9, x + 9, y + 9] as Box;
    }),
    ...view.valleys.map((v) => {
      const [x, y] = at(v.x, v.y);
      return [x - 10, y - 10, x + 10, y + 10] as Box;
    }),
  ];
  const chosen = options.own && view.valleys.find((v) => v.id === options.selected);
  if (chosen) {
    const [x, y] = at(chosen.x, chosen.y);
    const w = options.own!.length * LETTER;
    boxes.push([x - w / 2, y + 11, x + w / 2, y + 24]);
  }
  const text = (x: number, y: number, words: string, cls: string, anchor = 'middle') => {
    const t = svg('text', { x, y, 'text-anchor': anchor, class: cls });
    t.textContent = words;
    layer.append(t);
  };
  // The lair goes first: a range's name steps aside for it.
  const own = boxes.length;
  const home = view.valleys.find((v) => v.id === options.selected);
  if (options.dragon && home) {
    const way = [at(home.x, home.y), at(options.dragon.x, options.dragon.y)] as const;
    layer.append(lairMark(svg, options.dragon, way, { w: W, h: H, letter: LETTER, boxes }));
  }
  const lair = boxes.slice(own);
  for (const g of view.ranges) {
    const [gx, y] = at(g.x, g.y);
    const w = g.name.length * LETTER;
    const over = (cx: number): Box => [cx - w / 2, y - 9, cx + w / 2, y + 3];
    const aside = [gx, gx - w / 2 - 12, gx + w / 2 + 12, gx - w, gx + w];
    const x = (lair.length && aside.find((cx) => clear(over(cx), lair, W))) || gx;
    boxes.push(over(x));
    text(x, y, g.name, 'geo');
  }
  for (const site of view.sites) {
    const [x, y] = at(site.x, site.y);
    const g = svg('g', {
      class: 'site',
      tabindex: 0,
      role: 'button',
      'aria-label': `${site.name}, ${site.culture} ${site.kind}`,
    });
    g.append(svg('circle', { cx: x, cy: y, r: 20.5, fill: 'transparent' }));
    g.addEventListener('click', () => options.onSite?.(site));
    layer.append(g);
    // The name goes on the side with room, else above or below; every neighbour is named, so the
    // sites are placed before the rivers' names, which give way.
    const w = site.name.length * LETTER + 2;
    const sides = x > W * 0.75 ? ['end', 'start'] : ['start', 'end'];
    const mid = Math.min(Math.max(x, w / 2 + 2), W - 2 - w / 2);
    const spots = [
      ...sides.map((a) => ({ a, x: a === 'start' ? x + 11 : x - 11, y: y + 4 })),
      ...[y - 12, y + 20].flatMap((ty) => [
        { a: 'middle', x: mid, y: ty },
        ...sides.map((a) => ({ a, x: a === 'start' ? x - 2 : x + 2, y: ty })),
      ]),
    ];
    const boxOf = (spot: (typeof spots)[number]): Box => {
      const x0 = spot.a === 'start' ? spot.x : spot.a === 'end' ? spot.x - w : spot.x - w / 2;
      return [x0, spot.y - 9, x0 + w, spot.y + 3];
    };
    const fits = (b: Box): boolean => b[1] >= 1 && b[3] <= H - 1 && b[0] >= 1 && b[2] <= W - 1;
    // With no clear spot left, the first one inside the map is used anyway.
    const spot =
      spots.find((p) => fits(boxOf(p)) && clear(boxOf(p), boxes, W)) ??
      spots.find((p) => fits(boxOf(p)))!;
    boxes.push(boxOf(spot));
    text(spot.x, spot.y, site.name, 'lab', spot.a);
  }
  for (const river of view.rivers) {
    const [px, py] = river.path[Math.floor(river.path.length / 2)]!;
    const w = river.name.length * LETTER;
    const x = Math.min(Math.max(px * s, w / 2 + 2), W - 2 - w / 2);
    const y = Math.min(Math.max(py * s - 3, 9), H - 4);
    const box: Box = [x - w / 2, y - 9, x + w / 2, y + 3];
    if (clear(box, boxes, W)) {
      boxes.push(box);
      text(x, y, river.name, 'geo river');
    }
  }
  for (const v of view.valleys) {
    if (options.own && v.id !== options.selected) continue;
    const [x, y] = at(v.x, v.y);
    const on = v.id === options.selected;
    const g = svg('g', {
      class: `valley${on ? ' on' : ''}`,
      tabindex: 0,
      role: 'button',
      'aria-label': `Valley ${v.id}, ${v.name}`,
      'data-testid': `valley-${v.id}`,
    });
    g.append(svg('circle', { cx: x, cy: y, r: 20.5, fill: 'transparent' }));
    g.append(svg('circle', { cx: x, cy: y, r: on ? 9 : 7, class: 'ring' }));
    const named = { x, y: options.own ? y + 21 : y + 4, 'text-anchor': 'middle' };
    const n = svg('text', { ...named, class: options.own ? 'lab own' : 'num' });
    n.textContent = options.own ?? String(v.id);
    g.append(n);
    g.addEventListener('click', () => options.onValley?.(v.id));
    layer.append(g);
  }
  root.append(sewRegion(view), layer);
  return root;
}

/** The race legend under a map: only the races that live in the region. */
export function raceLegend(view: RegionView): HTMLElement {
  const row = document.createElement('div');
  row.className = 'legend';
  const here = new Set(view.sites.map((s) => s.race));
  for (const [race, colour] of Object.entries(RACE_DYE)) {
    if (!here.has(race)) continue;
    const item = document.createElement('span');
    const dot = document.createElement('i');
    dot.style.background = colour;
    item.append(dot, race);
    row.append(item);
  }
  return row;
}
