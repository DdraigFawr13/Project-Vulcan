// The great work's Build sheet row (6U Slice 8, V-290 q6), first on the sheet once the moot has
// chosen one: the Big work stepper (raise or lower, never off), its name and state, the three
// stages with parts laid, what it waits for, the moot's choice and why here with why?, Show the
// site (moves the view only), Send back once while nothing is laid, and an Untouched note and bar
// marked at the warning and the end. Words only from the worker's `GreatWorkRow` (GAME-02); no
// tile, no person (V-041).
import type { BuildView } from '../worker/index.ts';
import { el } from './dom.ts';

type Work = NonNullable<BuildView['work']>;

export interface WorkRowDeps {
  /** The Big work stepper row, as every Build row's. */
  level: HTMLElement;
  /** Send back sent and not yet seen. */
  sending: boolean;
  sendBack(id: number): void;
  focus(x: number, y: number): void;
}

const why = (line: number): HTMLElement =>
  el('button', { type: 'button', class: 'why', 'data-why': String(line) }, 'why?');

const MARK = { done: '■', now: '▣', later: '□' } as const;

/** A said line: a lead, its words and why?. */
function said(lead: string, s: { text: string; line: number }, id: string): HTMLElement {
  const p = el('p', { class: 'aside', 'data-testid': id }, `${lead}${s.text} `);
  p.append(why(s.line));
  return p;
}

/** Footing, body and crown: a mark, the name and, for the stage being laid, its parts. */
function stageRows(w: Work): HTMLElement[] {
  return w.stages.map((s) => {
    const body = el('div', {}, el('b', {}, s.name));
    if (s.state === 'now') body.append(' ', el('i', {}, `${s.laid} of ${s.all} parts laid`));
    if (s.state === 'done') body.append(' ', el('i', {}, 'laid'));
    const row = el('div', { class: `stg ${s.state}`, 'data-testid': 'work-stage' });
    row.append(el('span', { class: 'mk', 'aria-hidden': 'true' }, MARK[s.state]), body);
    return row;
  });
}

/** The Untouched note and its bar: filled to the days, marked at the warning, ending at the end. */
function untouchedRows(u: NonNullable<Work['untouched']>): HTMLElement {
  const box = el('div', { class: 'felt untouched', 'data-testid': 'work-untouched' });
  const bar = el('div', { class: 'feltbar', 'aria-hidden': 'true' });
  const fill = el('span', { class: 'fill' });
  fill.style.width = `${Math.min(100, Math.round((u.days / u.abandon) * 100))}%`;
  const mark = el('span', { class: 'mk' });
  mark.style.left = `${Math.round((u.warn / u.abandon) * 100)}%`;
  bar.append(fill, mark);
  box.append(el('span', { class: 'felthead' }, 'Untouched'), el('p', {}, u.text), bar);
  return box;
}

/** The Show the site and Send back buttons, as they apply. */
function buttons(w: Work, deps: WorkRowDeps): HTMLElement[] {
  const row = el('div', { class: 'row' });
  const at = w.at;
  if (at) {
    const show = el('button', { type: 'button', 'data-testid': 'show-work' }, 'Show the site');
    show.addEventListener('click', () => deps.focus(at.x, at.y));
    row.append(show);
  }
  if (w.back) {
    const back = el(
      'button',
      { type: 'button', 'data-testid': 'send-back-work' },
      deps.sending ? 'Sending back…' : 'Send back',
    );
    back.disabled = deps.sending;
    back.addEventListener('click', () => deps.sendBack(w.id));
    row.append(back);
  }
  const out = row.childElementCount ? [row] : [];
  if (w.sent && !w.back) out.push(el('p', { class: 'muted' }, 'sent back once'));
  return out;
}

/** The great work's rows, in order. */
export function workRows(w: Work, deps: WorkRowDeps): HTMLElement[] {
  const head = el('p', { 'data-testid': 'build-work-great' }, el('b', {}, w.name));
  head.append(w.words.slice(w.name.length));
  return [
    deps.level,
    head,
    ...stageRows(w),
    ...(w.waits ? [el('p', { 'data-testid': 'work-waits' }, w.waits)] : []),
    ...(w.untouched ? [untouchedRows(w.untouched)] : []),
    ...(w.chose ? [said('Chosen: ', w.chose, 'work-chose')] : []),
    ...(w.here ? [said('Why here: ', w.here, 'work-here')] : []),
    ...(w.ended ? [said('', w.ended, 'work-ended')] : []),
    ...buttons(w, deps),
  ];
}
