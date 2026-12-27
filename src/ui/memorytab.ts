// The Memory page of one person (P6.2, V-154, 8U Slice 5): who they are, by the roles they see
// themselves in (P6.4, V-156) and how far a grievance has carried them (P6.7); their dark path and
// those walked before (6E Slice 5); every memory on a cord, strongest first, each with its band, a
// why? and the worker's line on how long it stays; their ambitions and spare time; the tales they
// know, their version beside the truth, and what they believe (P6.3, V-155). The ledger lines about
// them close it. Read only: nothing here is a lever (V-041).
import type { LedgerLine, PersonView, WalkerView } from '../worker/index.ts';
import { keepChains } from './chains.ts';
import { el, whyButton } from './dom.ts';
import { sewnDays } from './ledgerlines.ts';
import { taleLink } from './legends.ts';
import { they } from './person.ts';

const why = (line: number): HTMLElement => (line ? whyButton(line) : el('span'));

/** The tales they know, newest first, and what they believe, strongest first. */
function taleRows(w: WalkerView): HTMLElement[] {
  const out: HTMLElement[] = [];
  // Their byname (6B Bundle 5): the tale as it stuck, beside what happened.
  if (w.byname) {
    const { word, text, truth, why: line } = w.byname;
    const row = el('div', { class: 'memrow', 'data-testid': 'byname' });
    const note = truth && truth !== text ? `What happened: ${truth}` : 'It is what happened.';
    row.append(
      el('span', { class: 'band' }, 'Byname'),
      el('span', { class: 't' }, `Folk call them “${word}”: ${text}`),
      why(line),
      el('span', { class: 'r' }, note),
    );
    out.push(el('h3', {}, 'What folk call them'), row);
  }
  if (w.tales.length) out.push(el('h3', {}, 'Tales they know'));
  for (const t of w.tales) {
    const row = el('div', { class: 'memrow', 'data-testid': 'tale', 'data-line': String(t.why) });
    const note = t.truth ? `${t.from}. What happened: ${t.truth}` : `${t.from}.`;
    const from = el('span', { class: 'r' }, note);
    if (t.story) from.append(' ', taleLink(t.story));
    row.append(
      el('span', { class: 'band' }, t.how),
      el('span', { class: 't' }, t.text),
      why(t.why),
      from,
    );
    out.push(row);
  }
  if (w.beliefs.length) out.push(el('h3', {}, 'What they believe'));
  for (const b of w.beliefs) {
    const row = el('div', { class: 'memrow belief', 'data-testid': 'belief' });
    row.append(el('span', { class: 't' }, b.text), why(b.why));
    out.push(row);
  }
  return out;
}

/** One "who they are" row: its words, a why? to its line, and a note under it if any. */
function selfRow(id: string, item: { text: string; note?: string; why: number }): HTMLElement {
  const row = el('div', { class: 'memrow belief', 'data-testid': id });
  row.append(el('span', { class: 't' }, item.text), why(item.why));
  if (item.note) row.append(el('span', { class: 'r' }, item.note));
  return row;
}

/** Who they are: their calling and faith, roles strongest first, and defiance (P6.7: how far a
 * grievance has carried them, and the memory and belief behind it). */
function selfRows(w: WalkerView): HTMLElement[] {
  const { roles, defiance, faith, calling } = w.self;
  const rows = [
    ...(calling ? [selfRow('calling', calling)] : []),
    ...(faith ? [selfRow('faith', faith)] : []),
    ...roles.map((r) => selfRow('role', r)),
    ...(defiance ? [selfRow('defiance', defiance)] : []),
  ];
  if (!rows.length) return [];
  return [el('h3', {}, 'Who they are'), ...rows];
}

/** How many ambitions show before the rest fold under Earlier. */
const NEWEST = 5;

/** Ambitions (6U Slice 8, V-290 q3): newest five, the rest folded under Earlier. */
function ambitionRows(w: WalkerView): HTMLElement[] {
  const all = w.self.ambitions;
  if (!all.length) return [];
  const row = (a: (typeof all)[number]): HTMLElement => {
    const r = el('div', { class: 'memrow', 'data-testid': 'ambition', 'data-band': a.band });
    r.append(el('span', { class: 'band' }, a.band), el('span', { class: 't' }, a.text));
    r.append(why(a.why), el('span', { class: 'r' }, a.note));
    return r;
  };
  const out = [
    el('h3', { 'data-testid': 'ambitions' }, 'Ambitions'),
    el('p', { class: 'aside' }, 'One at a time, taken at the turns of life. Newest first.'),
    ...all.slice(0, NEWEST).map(row),
  ];
  const older = all.slice(NEWEST);
  if (older.length) {
    const fold = el('details', { class: 'earlier', 'data-testid': 'ambitions-earlier' });
    fold.append(el('summary', {}, `Earlier (${older.length})`), ...older.map(row));
    out.push(fold);
  }
  return out;
}

/** Spare time (6U Slice 8, V-290 q2): last season's hours per pastime and what each left. */
function spareRows(w: WalkerView): HTMLElement[] {
  const rows = w.self.spare;
  if (!rows) return [];
  const out = [
    el('h3', { 'data-testid': 'spare' }, 'Spare time'),
    el(
      'p',
      { class: 'aside' },
      'Last season, the hours they had nothing to do, in work hours and evenings: what they chose and what it left.',
    ),
  ];
  if (!rows.length) out.push(el('p', { class: 'muted' }, 'No pastime last season.'));
  for (const s of rows) {
    const r = el('div', { class: 'memrow', 'data-testid': 'spare-row' });
    r.append(el('span', { class: 'band' }, `${s.hours} h`), el('span', { class: 't' }, s.name));
    r.append(el('span'), el('span', { class: 'r' }, s.left));
    out.push(r);
  }
  return out;
}

/** Their dark path (6E Slice 5): its name and whether the valley knows, then Now, Began, Secret
 * or Known and Ends if, each with its why?; then the paths walked before, a line each. */
function darkRows(w: WalkerView): HTMLElement[] {
  const now = w.dark?.now;
  const out: HTMLElement[] = [];
  if (now) {
    const head = el('h3', { 'data-testid': 'dark-path' }, `A dark path: ${now.name}`);
    const state = now.known ? 'Known' : 'Secret';
    head.append(' ', el('span', { class: `darktag${now.known ? ' known' : ''}` }, state));
    out.push(head);
    for (const r of now.rows) {
      const row = el('div', { class: 'memrow', 'data-testid': 'dark-row' });
      row.append(el('span', { class: 'band' }, r.band), el('span', { class: 't' }, r.text));
      row.append(why(r.why));
      if (r.note) row.append(el('span', { class: 'r' }, r.note));
      out.push(row);
    }
  }
  const past = w.dark?.past ?? [];
  if (past.length) out.push(el('h3', {}, 'Paths walked before'));
  for (const r of past) {
    const row = el('div', { class: 'memrow belief', 'data-testid': 'dark-past' });
    row.append(el('span', { class: 't' }, r.text), why(r.why));
    out.push(row);
  }
  return out;
}

/** A memory on its cord: thick and red when it stays for life, thin and green when light. */
function cordRow(m: WalkerView['memories'][number]): HTMLElement {
  const cls = `memrow held ${m.band.toLowerCase()}`;
  const row = el('div', { class: cls, 'data-testid': 'memory', 'data-line': String(m.why) });
  const note = el('span', { class: 'r' });
  note.append(el('b', {}, `${m.band}. `), m.note);
  row.append(el('i', { class: 'strand' }), el('span', { class: 't' }, m.text), why(m.why), note);
  return row;
}

export function memoryRows(p: PersonView, w: WalkerView | undefined): HTMLElement[] {
  const head = [
    el('h3', {}, `What ${they(p).they} remembers`),
    el(
      'p',
      { class: 'aside' },
      'Strongest first. Light memories fade in days, heavy ones over a season, the heaviest stay for life.',
    ),
  ];
  if (!w) return head;
  const none = el('p', { class: 'muted' }, `Nothing weighs on ${they(p).them} now.`);
  return [
    ...selfRows(w),
    ...darkRows(w),
    ...head,
    ...(w.memories.length ? w.memories.map(cordRow) : [none]),
    ...ambitionRows(w),
    ...spareRows(w),
    ...taleRows(w),
  ];
}

/** How many of their ledger lines show before Older lines is asked for, and how many then. */
const LAST = 12;
const OLDER = 50;

/** The ledger lines about them (P2.6), newest first, each with the face of whoever else is in it,
 * down to the one they came by; `older` remembers that Older lines was asked for. */
export function ownLedger(
  p: PersonView,
  lines: readonly LedgerLine[],
  people: readonly PersonView[],
  older: { asked: boolean } = { asked: false },
): HTMLElement[] {
  const mine = lines.filter((l) => l.actors?.includes(p.id)).reverse();
  const other = (l: LedgerLine) => people.find((q) => q.id !== p.id && l.actors?.includes(q.id));
  const box = el('div', { class: 'ownledger', 'data-testid': 'own-ledger' });
  const came = el('p', { 'data-line': String(p.arrived) }, 'Came with the band ');
  // Archived lines are not held here; their "why?" may end at "older record", so it stays.
  if (lines.find((l) => l.id === p.arrived)?.why !== false) came.append(whyButton(p.arrived));
  const more = el('button', { type: 'button', class: 'link' }, 'Older lines');
  const show = () => {
    const left = mine.length > LAST && !older.asked;
    const rows = sewnDays(mine.slice(0, older.asked ? OLDER : LAST), other);
    box.replaceChildren(...rows, left ? more : came);
  };
  more.addEventListener('click', () => {
    older.asked = true;
    keepChains(box, show);
  });
  show();
  return [el('h3', { class: 'seamed' }, `${they(p).Their} own ledger`), box];
}
