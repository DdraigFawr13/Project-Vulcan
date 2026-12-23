// The Goods page of Stores (P2.4, 8U Slice 4): the colony's standing order for how much of each good
// to keep, a thread each, what runs short first. The player picks a level; who fells and hauls is the colonists' own choice (V-015). Shows what the
// worker hands it; it computes no game rule (GAME-02).
import { content } from '../content/index.ts';
import type { FlockPlate, LeftoversView, StockView } from '../worker/index.ts';
import { el } from './dom.ts';
import { thread, threadTop } from './thread.ts';
import { fillTithe, titheBlock } from './tithe.ts';

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** Whether the store holds less than the colony wants of it. */
const short = (s: StockView): boolean => s.have < s.want;
const count = (n: number): string => n.toLocaleString('en');

/** "0 of 12, short", "52 of 50" or "62, none wanted". */
const haveLine = (s: StockView): string =>
  s.want
    ? `${count(s.have)} of ${count(s.want)}${short(s) ? ', short' : ''}`
    : `${count(s.have)}, none wanted`;

/** The goods in the page's order: what runs short first, the emptiest first; then content's own. */
export function shortFirst(stock: readonly StockView[]): string[] {
  const share = (s: StockView) => (short(s) ? s.have / s.want : 1);
  return [...stock].sort((a, b) => share(a) - share(b)).map((s) => s.good);
}

/** The Goods page: what it shows is redrawn only when a level or a fold changes, and the counts
 * are filled in place meanwhile, so nothing slips out from under a thumb. */
export class StockSheet {
  /** The goods' order, taken as the page opens and held while it stays open. */
  private order: string[] = [];
  /** The goods whose notes are unfolded. */
  private readonly open = new Set<string>();
  /** What the page showed when it was last drawn. */
  private drawn = '';
  private readonly set: (good: string, level: string) => void;

  constructor(set: (good: string, level: string) => void) {
    this.set = set;
  }

  /** The page opens: the order is taken anew at the next draw. */
  begin(): void {
    [this.order, this.drawn] = [[], ''];
  }

  draw(body: HTMLElement, stock: readonly StockView[], leftovers: LeftoversView): void {
    if (!this.order.length) this.order = shortFirst(stock);
    const key = JSON.stringify([
      // A note that comes or goes is drawn; one whose words change is filled in place.
      stock.map((s) => [
        ...[s.good, s.level, s.want, s.levels],
        ...[!!s.status, !!s.note, !!s.kept, !!s.clothes, !!s.have],
      ]),
      !!leftovers.flock,
      !!leftovers.tithe,
      leftovers.tools,
    ]);
    if (key === this.drawn) return fillStock(body, stock, leftovers);
    this.drawn = key;
    body.replaceChildren(...this.rows(stock, leftovers));
  }

  /** What is out of tools, the goods, then the tithe, the flock, the tools and the leftovers. */
  private rows(stock: readonly StockView[], leftovers: LeftoversView): HTMLElement[] {
    const goods = this.order.flatMap((g) => stock.filter((s) => s.good === g));
    return [
      ...(leftovers.tools?.none ?? []).map((w) =>
        el('p', { class: 'aside warn', 'data-testid': 'tool-none' }, w),
      ),
      threadTop(
        'What runs short comes first',
        (stock[0]?.levels ?? []).map((l) => l.id),
      ),
      ...goods.map((s) => this.good(s, leftovers)),
      el(
        'p',
        { class: 'aside' },
        'How much the colony keeps in its stores. Whoever is free and able does the work. Tap a name for more about it.',
      ),
      ...(leftovers.tithe ? [titheBlock(leftovers.tithe)] : []),
      ...(leftovers.flock ? [flockBlock(leftovers.flock)] : []),
      ...(leftovers.tools?.broke ? [toolsBlock(leftovers.tools.broke)] : []),
      leftoverBlock(leftovers),
    ];
  }

  /** One good: its sewn picture, its name with what is kept of what is wanted, and its thread. The
   * name unfolds what the good is for and where it lies. */
  private good(s: StockView, leftovers: LeftoversView): HTMLElement {
    const block = el('div', { class: 'trow good', 'data-testid': `stock-${s.good}` });
    const picture = el('span', { class: 'goodpic', 'aria-hidden': 'true' });
    picture.style.setProperty('--picture', `url('/art/ui/good-${s.good}.png')`);
    const more = el('div', { class: 'tmore' });
    more.append(...notesOf(s, leftovers));
    const name = foldName(cap(s.name), this.open, s.good, more);
    name.append(el('small', { 'data-have': '' }, haveLine(s)));
    const levels = s.levels.map((l) => ({
      name: `${cap(l.id)}${l.count ? ` (${l.count})` : ''}`,
      ...(l.count && { under: count(l.count) }),
    }));
    const on = s.levels.findIndex((l) => l.id === s.level);
    block.append(
      picture,
      name,
      thread(`${cap(s.name)} kept`, levels, on, (i) => this.set(s.good, s.levels[i]!.id)),
      more,
    );
    block.classList.toggle('short', short(s));
    return block;
  }
}

/** A row's name as a button that unfolds `more` under the row; `open` holds what is unfolded. */
export function foldName(
  name: string,
  open: Set<string>,
  id: string,
  more: HTMLElement,
): HTMLButtonElement {
  const b = el('button', { type: 'button', class: 'tname' }, el('b', {}, name));
  const show = () => {
    more.hidden = !open.has(id);
    b.setAttribute('aria-expanded', String(open.has(id)));
  };
  b.addEventListener('click', () => {
    if (!open.delete(id)) open.add(id);
    show();
  });
  show();
  return b;
}

/** What a good's name unfolds: what it waits on, what it is for, where it lies and what goes into it. */
function notesOf(s: StockView, leftovers: LeftoversView): HTMLElement[] {
  const rows: HTMLElement[] = [];
  if (s.status) rows.push(el('p', { class: 'aside', 'data-status': '' }, s.status));
  if (s.note) rows.push(el('p', { class: 'aside', 'data-note': '' }, s.note));
  if (s.kept) rows.push(el('p', { class: 'aside', 'data-kept': '' }, s.kept));
  // Food names the game and fish that count towards it (Bundle 2).
  if (s.good === 'food') {
    const aside = el('p', { class: 'aside', 'data-testid': 'food-mix' });
    foodMix(aside, leftovers);
    rows.push(aside);
  }
  // Clothes list the spares by slot and what is held to make more (Bundle 5).
  if (s.clothes) {
    const box = el('div', { 'data-clothes': '' });
    fillClothes(box, s.clothes);
    rows.push(box);
  }
  // Foraging's good says when the bushes bear (P2.9, V-040), from content.
  const { good, months } = content.work.forage;
  if (s.good === good && months.length)
    rows.push(
      el(
        'p',
        { class: 'aside' },
        `Berries grow back from ${months[0]} to ${months.at(-1)}, and not in the cold months.`,
      ),
    );
  if (!rows.length)
    rows.push(el('p', { class: 'aside' }, s.have ? 'None is put away yet.' : 'There is none yet.'));
  return rows;
}

/** "Game 72 and fish 9 count as food...", hidden while the colony has neither. */
function foodMix(aside: HTMLElement, l: LeftoversView): void {
  const parts = [l.game ? `Game ${l.game}` : '', l.fish ? `fish ${l.fish}` : ''].filter(Boolean);
  aside.hidden = parts.length === 0;
  aside.textContent = `${parts.join(' and ')} count as food, beside the cart’s preserved food.`;
}

/** The flock plate (Bundle 3): head by kind word and the hay in the rick, read-only. The levers
 * are Pasture under Building and Herding under People, not this page. */
function flockBlock(plate: FlockPlate): HTMLElement {
  const block = el('div', { class: 'kept', 'data-testid': 'stock-flock' });
  block.append(el('h3', {}, 'The flock'), fillFlock(el('div', { 'data-flock': '' }), plate));
  block.append(
    el(
      'p',
      { class: 'aside' },
      'The herders keep only what the hay can feed. Nothing to set here: the levers are Pasture, under Building, and Herding, under People by work.',
    ),
  );
  return block;
}

/** "Sheep: 7 kept (1 ram, 6 ewes)" and "Hay: 830 in the rick...", one line each. */
function fillFlock(box: Element, plate: FlockPlate): Element {
  const lines = [...plate.head, ['Hay', plate.hay]];
  const key = JSON.stringify(lines);
  if (box.getAttribute('data-key') === key) return box;
  box.setAttribute('data-key', key);
  box.replaceChildren(
    ...lines.map(([name, text]) => {
      const p = el('p');
      p.append(el('b', {}, name!), `: ${text}`);
      return p;
    }),
  );
  return box;
}

/** "everyday: 1 linen smock", "outer: none", "to make them: 2 wool cloth, ...", read-only. */
function fillClothes(box: Element, c: NonNullable<StockView['clothes']>): Element {
  const lines: [string, string][] = [
    ...c.slots.map((x): [string, string] => [x.name, x.text]),
    ['to make them', c.making],
  ];
  const key = JSON.stringify(lines);
  if (box.getAttribute('data-key') === key) return box;
  box.setAttribute('data-key', key);
  box.replaceChildren(
    ...lines.map(([name, text]) => {
      const p = el('p', { class: 'aside' });
      p.append(el('b', {}, name!), `: ${text}`);
      return p;
    }),
  );
  return box;
}

/** What the kills leave: kept in the store until a trade uses them (Phase 5B). */
function leftoverBlock(l: LeftoversView): HTMLElement {
  const block = el('div', { class: 'kept', 'data-testid': 'stock-leftovers' });
  block.append(
    el('h3', {}, 'Leftovers'),
    fillLeftovers(el('p', { 'data-leftovers': '' }), l),
    el(
      'p',
      { class: 'aside' },
      `Kept in the store until a trade uses them: ${l.items.some((i) => i.item === 'fleece') ? 'fleece for the loom, ' : ''}hides for the tanner, fat for candles (Phase 5B). Guts and scraps go to the midden past the town ring.`,
    ),
  );
  return block;
}

/** "Hides: 3 · Bone: 6 · Fat: 3", each good's name in bold. */
function fillLeftovers(p: Element, l: LeftoversView): Element {
  const text = l.items.map((i) => `${cap(i.name)}: ${i.have}`).join(' · ');
  if (p.textContent === text) return p;
  p.replaceChildren(
    ...l.items.flatMap((i, n) => [n ? ' · ' : '', el('b', {}, cap(i.name)), `: ${i.have}`]),
  );
  return p;
}

/** The blocks that are not a good (tithe, flock, leftovers, food mix) fill in place. */
function fillPlates(body: HTMLElement, leftovers: LeftoversView): void {
  const tithe = body.querySelector('[data-tithe]');
  if (tithe && leftovers.tithe) fillTithe(tithe, leftovers.tithe);
  const flock = body.querySelector('[data-flock]');
  if (flock && leftovers.flock) fillFlock(flock, leftovers.flock);
  const kept = body.querySelector('[data-leftovers]');
  if (kept) fillLeftovers(kept, leftovers);
  const mix = body.querySelector<HTMLElement>('[data-testid="food-mix"]');
  if (mix) foodMix(mix, leftovers);
}

/** Each snapshot: the counts change in place, so a level button never slips out from under a tap. */
function fillStock(body: HTMLElement, stock: readonly StockView[], leftovers: LeftoversView): void {
  fillPlates(body, leftovers);
  for (const s of stock) {
    const block = body.querySelector(`[data-testid="stock-${s.good}"]`);
    if (!block) continue;
    block.classList.toggle('short', short(s));
    const fill = (what: string, text: string | undefined) => {
      const at = block.querySelector(`[data-${what}]`);
      if (at && text && at.textContent !== text) at.textContent = text;
    };
    fill('have', haveLine(s));
    // What a metal waits on moves as the work does, and an ore count or a store as folk haul.
    fill('status', s.status);
    fill('note', s.note);
    fill('kept', s.kept);
    const clothes = block.querySelector('[data-clothes]');
    if (clothes && s.clothes) fillClothes(clothes, s.clothes);
  }
}

/** Tools (V-391): what broke this season; a broken tool is no alert now, so this is where it shows.
 * A needed kind with none left is said at the top of the page. */
function toolsBlock(broke: string): HTMLElement {
  const block = el('div', { class: 'kept', 'data-testid': 'stock-tools' });
  block.append(el('h3', {}, 'Tools'), el('p', { class: 'aside' }, broke));
  return block;
}
