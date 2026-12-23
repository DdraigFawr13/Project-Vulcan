// The person pages with no tabs (8U Slice 5, docs/FIRELIT_CLOTH.md): a stranger's (P5.9), one taken
// by the Fair Folk's (P7 Slice 9), and the dead's. The words are the worker's; none of it is a lever.
import type { LedgerLine, PersonView, StrangerView, WalkerView } from '../worker/index.ts';
import { el, kvList, whyButton } from './dom.ts';
import { healthBody } from './healthtab.ts';
import { ownLedger } from './memorytab.ts';
import { they } from './person.ts';
import { bigFace, topRow } from './persontop.ts';
import { tieFace, tiesOf, type Folk } from './tiestab.ts';

/** A sentence with its "why?". */
function said(text: string, why?: number): HTMLElement {
  const p = el('p', {}, `${text} `);
  if (why) p.append(whyButton(why));
  return p;
}

const rowsOf = (rows: StrangerView['rows']): HTMLElement =>
  kvList(rows.map((r) => [r.name, r.text, r.why]));

/** Who a stranger is, why they came, what they bring and what now; nothing here takes them in. */
export function strangerPage(p: PersonView, w: WalkerView, s: StrangerView): HTMLElement[] {
  return [
    topRow(bigFace(p, w, 96), [el('p', { 'data-testid': 'stranger' }, s.who)]),
    rowsOf(s.rows),
    el('p', { class: 'aside' }, s.foot),
  ];
}

/** When they were taken, who keeps watch, and a square for each month of the year and a day. */
export function takenPage(p: PersonView, t: NonNullable<PersonView['taken']>): HTMLElement[] {
  const [first, ...rest] = t.rows;
  const [gone, of] = t.months;
  const long = el('div', { class: 'howlong', role: 'img' });
  long.setAttribute('aria-label', `${gone} of ${of} months gone`);
  for (let i = 0; i < of; i += 1) long.append(el('i', i < gone ? { class: 'on' } : {}));
  return [
    topRow(bigFace(p, undefined, 96), first ? [said(first.text, first.why)] : []),
    ...rest.flatMap((r) => [el('h3', {}, r.name), said(r.text, r.why)]),
    el('h3', {}, 'How long'),
    long,
    el(
      'p',
      { class: 'aside' },
      `Nobody in the valley can fetch ${they(p).them} back; only the year and a day.`,
    ),
  ];
}

/** What took them, their ties, their wounds and the last lines about them. */
export function deadPage(
  p: PersonView,
  w: WalkerView,
  folk: Folk,
  lines: () => readonly LedgerLine[],
): HTMLElement[] {
  const { they: she, Their } = they(p);
  const h = w.health;
  const ties = tiesOf(p.id, w, folk);
  const faces = el('div', { class: 'tierow' });
  faces.append(...ties.map((t) => tieFace(t, folk, 56)));
  return [
    topRow(bigFace(p, w, 96), [said(h?.text ?? '', h?.death)]),
    ...(ties.length ? [el('h3', { class: 'seamed' }, `${Their} ties`), faces] : []),
    ...ownLedger(p, lines(), folk.everyone, undefined, `${Their} last lines`),
    el('h3', { class: 'seamed' }, `${Their} wounds`),
    ...healthBody(p, h && { ...h, death: 0 }, { lines }),
    ...(h?.buried
      ? []
      : [
          el(
            'p',
            { class: 'aside' },
            `After the burial ${she} leaves the band; the grave has a page of its own.`,
          ),
        ]),
  ];
}
