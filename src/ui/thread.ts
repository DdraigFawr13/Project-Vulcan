// A lever's thread (8U Slice 4, docs/FIRELIT_CLOTH.md): a cord with a cream bead for each setting
// and an ember knob at the one in force. A tap on a bead sets it, and the knob slides along under
// a finger; both send the one lever. The Stores pages and People by work share it.
import { el } from './dom.ts';

/** One bead: its name, for a screen reader, and whether anything else is shown under it. */
export interface Stop {
  name: string;
  /** A small figure under the bead: what a good's level keeps. */
  under?: string;
  /** Its test id. */
  test?: string;
}

/** The thread a finger is on: nothing is redrawn under it until it lifts. One whose page was closed
 * under the finger never hears it lift, so it no longer counts. */
let held: HTMLElement | undefined;
export const threadHeld = (): boolean => !!held?.isConnected;

/** How far a finger moves (px) before a tap is a slide. */
const SLIDE = 10;

/** The cord `label`, its knob at bead `on`; `pick` sends the lever for another bead. One thread over
 * several levers that differ (`mixed`) shows a faint knob and sends for the bead under it too: a tap there
 * evens them. */
export function thread(
  label: string,
  stops: readonly Stop[],
  on: number,
  pick: (bead: number) => void,
  mixed = false,
): HTMLElement {
  const kind = mixed ? 'thread mixed' : 'thread';
  const box = el('div', { class: kind, role: 'group', 'aria-label': label });
  box.style.setProperty('--beads', String(stops.length));
  const knob = el('span', { class: 'knob', 'aria-hidden': 'true' });
  const put = (bead: number) => knob.style.setProperty('--bead', String(bead));
  put(on);
  const set = (bead: number) => (mixed || bead !== on) && pick(bead);
  stops.forEach((s, i) => {
    const pressed = mixed && i === on ? 'mixed' : String(i === on);
    const b = el('button', { type: 'button', class: 'bead', 'aria-pressed': pressed });
    b.setAttribute('aria-label', s.name);
    if (s.test) b.dataset['testid'] = s.test;
    if (s.under) b.append(el('small', {}, s.under));
    b.addEventListener('click', () => set(i));
    box.append(b);
  });
  box.append(knob);
  slide(box, stops.length, put, on, set);
  return box;
}

/** The knob follows a finger along the cord; where it lifts is the bead chosen. */
function slide(
  box: HTMLElement,
  beads: number,
  put: (bead: number) => void,
  on: number,
  set: (bead: number) => void,
): void {
  let from: number | undefined;
  let sliding = false;
  const at = (x: number) => {
    const r = box.getBoundingClientRect();
    return Math.min(beads - 1, Math.max(0, ((x - r.left) / r.width) * beads - 0.5));
  };
  const end = () => {
    [from, sliding, held] = [undefined, false, undefined];
    box.classList.remove('held');
  };
  box.addEventListener('pointerdown', (e) => {
    if (e.button === 0) [from, held] = [e.clientX, box];
  });
  box.addEventListener('pointermove', (e) => {
    if (from === undefined || (!sliding && Math.abs(e.clientX - from) < SLIDE)) return;
    if (!sliding) box.setPointerCapture(e.pointerId);
    sliding = true;
    box.classList.add('held');
    put(at(e.clientX));
  });
  box.addEventListener('pointerup', (e) => {
    const chosen = sliding ? Math.round(at(e.clientX)) : undefined;
    end();
    if (chosen === undefined) return;
    put(chosen);
    set(chosen);
  });
  for (const lost of ['pointercancel', 'pointerleave'])
    box.addEventListener(lost, () => {
      if (sliding) put(on);
      end();
    });
}

/** The words over a column of threads, one over each bead. */
export function threadHeads(words: readonly string[]): HTMLElement {
  const heads = el('div', { class: 'heads', 'aria-hidden': 'true' });
  heads.style.setProperty('--beads', String(words.length));
  heads.append(...words.map((w) => el('span', {}, w)));
  return heads;
}

/** The line over a list of threads: what the list is, and the words over the beads. */
export function threadTop(say: string, words: readonly string[]): HTMLElement {
  const top = el('div', { class: 'threadtop' });
  top.append(el('p', { class: 'aside' }, say), threadHeads(words));
  return top;
}
