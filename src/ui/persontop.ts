// The top of a person's page (8U Slice 5, docs/FIRELIT_CLOTH.md): their face in its ring with the
// marks it wears in the band, and beside it what they are doing, what is on their mind and their
// dark path, on every tab. The lines are filled in place, so a chain opened under one stays open
// and a tap never slips.
import type { PersonView, WalkerView } from '../worker/index.ts';
import { giftFace } from './band.ts';
import { el, whyButton } from './dom.ts';
import { face } from './folkfigure.ts';

/** Whether they are dead or taken, and so stand grey. */
export const isLost = (p: PersonView, w: WalkerView | undefined): boolean =>
  !!p.taken || w?.health?.badge === 'dead' || !!w?.health?.buried;

/** Their face, `size` px across, in a stitched ring, each mark in its corner: a dark path top left
 * (hollow while secret), "†" top right, "+" for the hurt bottom left, the gift bottom right. */
export function bigFace(p: PersonView, w: WalkerView | undefined, size: number): HTMLElement {
  const ring = el('span', { class: 'bigface', 'data-testid': 'big-face' });
  const badge = w?.health?.badge;
  const lost = isLost(p, w);
  ring.classList.toggle('lost', lost);
  ring.append(face(p, size));
  const mark = (cls: string, text = '') => ring.append(el('span', { class: cls }, text));
  const dark = w?.dark?.now;
  if (dark) mark(dark.known ? 'darkmark known' : 'darkmark');
  if (p.taken) mark('ptaken', 'taken');
  else if (lost) mark('bang dead', '†');
  else if (w?.needsYou) mark('bang', '!');
  if (badge === 'hurt') mark('hbadge', '+');
  if (w) giftFace(ring, w);
  return ring;
}

/** What the ring shows, so the page is drawn again when a mark comes or goes. */
export const faceKey = (w: WalkerView | undefined): string =>
  JSON.stringify([w?.health?.badge, w?.needsYou, w?.dark?.now?.known, w?.gift?.known]);

/** The face beside `lines`, over a seam. */
export function topRow(ring: HTMLElement, lines: readonly HTMLElement[]): HTMLElement {
  const said = el('div', { class: 'topsaid' });
  said.append(...lines);
  const row = el('div', { class: 'ptop' });
  row.append(ring, said);
  return row;
}

/** Fills one of the lines: its small heading, the words and their "why?"; hidden with no words. */
function fill(box: HTMLElement, head: string, text = '', why?: number): void {
  const shown = `${text}|${why ?? ''}`;
  if (box.dataset['shown'] === shown) return;
  box.dataset['shown'] = shown;
  box.hidden = !text;
  box.replaceChildren();
  delete box.dataset['line'];
  if (!text) return;
  const p = el('p', {}, el('small', {}, head));
  p.append(` ${text} `);
  if (why) {
    box.dataset['line'] = String(why);
    p.append(whyButton(why));
  }
  box.append(p);
}

/** Doing now (P2.9), Thinking (V-154) and Dark path (6E Slice 5). */
export class NowLines {
  private readonly now = el('div', { class: 'doingnow', 'data-testid': 'doing-now' });
  private readonly thought = el('div', { class: 'doingnow thinking', 'data-testid': 'thinking' });
  private readonly dark = el('div', { class: 'doingnow', 'data-testid': 'dark-line' });
  readonly rows = [this.now, this.thought, this.dark];

  /** Another person's page: any chain open under a line goes. */
  clear(): void {
    for (const row of this.rows) row.dataset['shown'] = '-';
  }

  show(w: WalkerView | undefined): void {
    fill(this.now, 'Doing now', w?.now.text, w?.now.why);
    fill(this.thought, 'Thinking', w?.thought.text, w?.thought.why);
    const dark = w?.dark?.now?.line;
    fill(this.dark, 'Dark path', dark?.text, dark?.why);
  }
}
