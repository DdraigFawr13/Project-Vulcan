// The site picker (P1.5): before a world begins, the region of a plain seed with its named
// neighbours and the three valleys on offer, each with the real map its seed makes. Tapping a
// number or a card chooses; "Settle here" begins that valley. Shows what the worker sends.
import { content } from '../content/index.ts';
import type { DragonMark, FromWorker, ValleyPreview } from '../worker/index.ts';
import { diceButton } from './dice.ts';
import { el } from './dom.ts';
import { raceLegend, regionMap } from './regionmap.ts';
import { siteWords } from './regionsheet.ts';

type Offer = Extract<FromWorker, { type: 'picker' }>;
type Rgb = readonly [number, number, number];

export interface PickerActions {
  settle(site: number): void;
  /** Rolls another region from a seed the player typed or drew. */
  roll(seed: string): void;
}

/** Ground colours for the thumbnails, by terrain kind id; other ground shows its biome. */
const KIND: Readonly<Record<string, Rgb>> = {
  'rock-wall': [104, 98, 96],
  slate: [62, 68, 80],
  limestone: [176, 170, 152],
  sandstone: [150, 98, 70],
  gravel: [140, 134, 124],
  sand: [214, 196, 140],
  marsh: [96, 112, 74],
  'water-shallow': [86, 140, 190],
  'water-deep': [38, 78, 140],
  spring: [170, 230, 255],
};
const BIOME: Readonly<Record<string, Rgb>> = {
  tundra: [170, 176, 166],
  taiga: [74, 98, 78],
  'temperate-forest': [78, 108, 64],
  grassland: [128, 146, 86],
  steppe: [168, 156, 104],
  desert: [196, 176, 126],
  swamp: [88, 96, 70],
  alpine: [206, 206, 206],
};

/** What the cards' figures mean (the blind playtest's desktop note F1). */
const KEY =
  'The figures are a whole year’s average warmth and all its rain. Aura is magic lying in the land: a child born near it is likelier to have the gift.';

function thumbnail(v: ValleyPreview): HTMLCanvasElement {
  const { width, height, tiles, biomes, trees, snow } = v.thumb;
  const canvas = el('canvas', { class: 'vthumb', 'aria-hidden': 'true' });
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(width, height);
  for (let i = 0; i < width * height; i += 1) {
    const kind = content.terrain.kinds[tiles[i]!]!.id;
    const biome = content.biomes.biomes[biomes[i]!]!.id;
    let c = snow[i] ? ([225, 228, 232] as Rgb) : (KIND[kind] ?? BIOME[biome] ?? [120, 120, 100]);
    if (trees[i]) c = c.map((x) => x * 0.6) as unknown as Rgb;
    image.data.set([c[0], c[1], c[2], 255], i * 4);
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/** "Eurwen the Greedy. A dragon, 4 days north-west, awake." */
function dragonLine({ name, words }: DragonMark): HTMLElement {
  const line = el('div', { class: 'wyrm', 'data-testid': 'valley-dragon' });
  line.append(el('b', {}, name), `. ${words}.`);
  return line;
}

export class Picker {
  private readonly root = el('div', { class: 'picker', 'data-testid': 'picker', hidden: '' });
  private readonly actions: PickerActions;
  private offer: Offer | undefined;
  private selected = 1;
  private readonly note = el('div', { class: 'note', 'aria-live': 'polite' });

  constructor(parent: HTMLElement, actions: PickerActions) {
    this.actions = actions;
    parent.append(this.root);
  }

  get open(): boolean {
    return !this.root.hidden;
  }

  show(offer: Offer): void {
    this.offer = offer;
    this.selected = 1;
    this.note.textContent = 'Tap a settlement to see who lives there.';
    this.draw();
    this.root.hidden = false;
  }

  hide(): void {
    this.root.hidden = true;
  }

  private select(id: number): void {
    this.selected = id;
    this.draw();
    this.root
      .querySelector(`[data-card="${id}"]`)
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  private draw(): void {
    const offer = this.offer!;
    const head = el('div', { class: 'top' });
    const title = el('div');
    title.append(
      el('b', {}, 'Choose where to settle'),
      el('small', {}, `Seed ${offer.seed} · three valleys`),
    );
    head.append(
      title,
      diceButton((seed) => this.actions.roll(seed)),
    );
    const dragon = offer.valleys[this.selected - 1]?.dragon;
    const map = regionMap(offer.region, {
      selected: this.selected,
      ...(dragon && { dragon }),
      onValley: (id) => this.select(id),
      onSite: (site) => (this.note.textContent = siteWords(site)),
    });
    const cards = el('div', { class: 'cards' });
    for (const v of offer.region.valleys) cards.append(this.card(v.id));
    const foot = el('form', { class: 'foot' });
    const input = el('input', {
      id: 'picker-seed',
      'aria-label': 'Seed',
      value: offer.seed,
      autocomplete: 'off',
    });
    foot.append(input, el('button', { type: 'submit' }, 'Roll'));
    foot.addEventListener('submit', (e) => {
      e.preventDefault();
      if (input.value.trim()) this.actions.roll(input.value.trim());
    });
    const side = el('div', { class: 'side' });
    const key = el('p', { class: 'key', 'data-testid': 'valley-key' }, KEY);
    side.append(cards, key, foot);
    const main = el('div', { class: 'main' });
    main.append(map, raceLegend(offer.region), this.note);
    const body = el('div', { class: 'body' });
    body.append(main, side);
    this.root.replaceChildren(head, body);
  }

  private card(id: number): HTMLElement {
    const offer = this.offer!;
    const v = offer.region.valleys[id - 1]!;
    const p = offer.valleys[id - 1]!;
    const on = id === this.selected;
    const climate =
      content.terrain.generator.climates.find((c) => c.id === v.climate)?.name ?? v.climate;
    const badge = el('span', { class: 'badge' }, String(id));
    const wet = `${p.temperature} °C · ${p.rainfall} mm of rain a year`;
    if (!on) {
      const strip = el('button', { type: 'button', class: 'vcard', 'data-card': String(id) });
      const words = el('span');
      words.append(el('b', {}, v.name), el('small', {}, wet));
      strip.append(badge, words, thumbnail(p));
      strip.addEventListener('click', () => this.select(id));
      return strip;
    }
    const card = el('article', { class: 'vcard on', 'data-card': String(id) });
    const near = el('ul');
    for (const n of v.near)
      near.append(el('li', {}, `${n.name}, ${n.culture} ${n.kind}, ${n.days} days ${n.dir}`));
    const button = el('button', { type: 'button', class: 'settle' }, 'Settle here');
    button.addEventListener('click', () => {
      // The valley takes a few seconds to make: say so, and take no second tap.
      button.textContent = 'Settling…';
      button.disabled = true;
      this.actions.settle(id);
    });
    const facts = el('div', { class: 'facts' });
    facts.append(
      thumbnail(p),
      el('b', {}, v.name),
      el('div', {}, `${wet}${v.river ? ` · ${v.river} nearby` : ''}`),
      el('div', {}, `${p.biomes.join(', ')} · ${p.lakes} lakes, ${p.springs} springs`),
      el('div', { class: 'mut' }, `${v.range ? `Under ${v.range} · ` : ''}${climate}`),
      ...(p.aura.length ? [el('div', { class: 'mut' }, `Aura: ${p.aura.join(', ')}`)] : []),
      ...(p.dragon ? [dragonLine(p.dragon)] : []),
      near,
    );
    card.append(badge, facts, button);
    return card;
  }
}
