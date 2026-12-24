// The Health page of one person (P5.6, P5.8, 8U Slice 5): their sewn figure with a cross on each
// hurt part and a cord to what is said of it, the Blood thread with its faint line, lasting marks,
// each with "why?"; and, in test mode only, the Hurt and Make sick tools (V-041). The Illness box
// (P5.7) shows a bout's course day by day. Nothing here orders the hurt about (V-015, V-041). The words are the worker's (`HealthView`), the page only shows them (GAME-02).
import { content } from '../content/index.ts';
import type { HealthView, LedgerLine, PersonView } from '../worker/index.ts';
import { cords } from './cords.ts';
import { el, whyButton } from './dom.ts';
import { figure, partAt } from './folkfigure.ts';
import { sewnLine } from './ledgerlines.ts';
import { needRow } from './person.ts';

/** The figure as sewn in the band, half as big again, with a stitched mark on each part that is hurt:
 * a red cross bleeding, ember stitches over a closed cut healing, two cream stitches where a mark is left for life. */
function sewnFigure(p: PersonView, parts: HealthView['parts'] | undefined): HTMLElement {
  const box = el('div', { class: 'figure', role: 'img', 'data-testid': 'figure' });
  const status = (id: string) => parts?.find((q) => q.id === id)?.status ?? 'none';
  const said = content.health.parts.map((q) => `${q.name}: ${status(q.id)}`).join(', ');
  box.setAttribute('aria-label', said);
  const { canvas } = figure(p, 1.5);
  box.append(canvas);
  for (const part of content.health.parts) {
    const now = status(part.id);
    if (now === 'none') continue;
    const mark = el('span', { class: `part ${now}`, 'data-part': part.id });
    const [x, y] = partAt(p, part.id);
    mark.style.left = `${x * 100}%`;
    mark.style.top = `${y * 100}%`;
    box.append(mark);
  }
  return box;
}

const legend = (): HTMLElement => {
  const row = el('p', { class: 'legend' });
  for (const k of ['bleeding', 'healing', 'lasting'])
    row.append(el('span', { class: `key ${k}` }), ` ${k} `);
  return row;
};

/** The Blood row: name, thread with the faint line, the word. Filled in place by `fillBlood`. */
function bloodRow(): HTMLElement {
  const row = needRow();
  row.dataset['testid'] = 'blood';
  row.firstElementChild!.textContent = 'Blood';
  return row;
}

/** Moves the Blood bar to the snapshot's figures, without redrawing the tab. */
export function fillBlood(row: HTMLElement | undefined, h: HealthView | undefined): void {
  if (!row) return;
  const full = content.health.blood.full;
  const share = h?.blood.share ?? 100;
  const line = h?.blood.line ?? Math.round((content.health.blood.faint * 100) / full);
  const [, bar, word] = [...row.children] as HTMLElement[];
  row.classList.toggle('low', !!h?.blood.low);
  bar!.setAttribute('aria-label', `Blood ${share} of 100, faint under ${line}`);
  (bar!.children[0] as HTMLElement).style.width = `${share}%`;
  (bar!.children[1] as HTMLElement).style.left = `${line}%`;
  word!.textContent = h?.blood.word ?? content.health.words['bloodWell'] ?? '';
}

/** What the open tab shows apart from the blood figure, which moves every hour. */
export const healthKey = (h: HealthView | undefined): string =>
  JSON.stringify(h && { ...h, blood: { word: h.blood.word, low: h.blood.low } });

export interface HealthSources {
  /** The ledger lines the page holds, to show the death line itself. */
  lines(): readonly LedgerLine[];
  /** Test mode only: a wound given by hand (the `hurt` command). */
  hurt?(person: number, part: string, severity: string): void;
  /** Test mode only: an illness given by hand (the `sicken` command). */
  sicken?(person: number, ill: string): void;
}

/** What is said of a wound or a mark: its name, how it stands, and the cause with its "why?". */
function said(title: string, now: string, cause: string, why: number, testid = ''): HTMLElement {
  const box = el('div', { class: 'wound', 'data-line': String(why) });
  if (testid) box.dataset['testid'] = testid;
  const p = el('p', { class: 'aside' }, `${cause} `);
  p.append(whyButton(why));
  box.append(el('b', {}, title), el('p', {}, now), p);
  return box;
}

/** The figure with a cord from each hurt part to its wound; the chains open under both. */
function hurts(p: PersonView, h: HealthView | undefined): HTMLElement {
  const web = el('div', { class: 'hurts', 'data-chains': '' });
  const figureBox = sewnFigure(p, h?.parts);
  const list = el('div', { class: 'wounds' });
  const wounds = (h?.wounds ?? []).map((w) => {
    const box = said(w.title, w.status, w.cause, w.why, 'wound');
    // The chain opens across the page, not in the narrow column.
    delete box.dataset['line'];
    box.firstElementChild!.prepend(el('i', { class: 'knot' }));
    return { box, part: w.part };
  });
  if (!wounds.length) list.append(el('p', { class: 'muted' }, 'No open wounds.'), legend());
  else list.append(...wounds.map((w) => w.box), legend());
  web.append(figureBox, list);
  cords(
    web,
    wounds.flatMap(({ box, part }) => {
      const from = figureBox.querySelector(`[data-part="${part}"]`);
      return from ? [{ from, to: box.querySelector('.knot')!, kind: 'hurt' }] : [];
    }),
  );
  return web;
}

/** The state in words, which stands beside the face. */
export const healthState = (h: HealthView | undefined): HTMLElement =>
  el(
    'p',
    { class: 'hstate', 'data-testid': 'health-state' },
    h?.text ?? content.health.words['well'] ?? '',
  );

/** The page's rows for `p`; `h` is none for someone never hurt. */
export function healthBody(
  p: PersonView,
  h: HealthView | undefined,
  src: HealthSources,
): HTMLElement[] {
  const dead = h?.badge === 'dead' || h?.buried;
  const out: HTMLElement[] = [];
  const death = h?.death && src.lines().find((l) => l.id === h.death);
  if (death) out.push(sewnLine(death, undefined));
  else if (h?.death) out.push(el('p', {}, whyButton(h.death)));
  if (h?.illness || h?.pastIll) out.push(el('h3', {}, 'Illness'));
  if (h?.illness) out.push(illnessBox(h.illness));
  if (h?.pastIll) out.push(el('p', { class: 'muted' }, h.pastIll));
  out.push(hurts(p, h));
  if (!dead) out.push(bloodRow(), el('p', { class: 'aside' }, 'Before the red knot they faint.'));
  out.push(el('h3', {}, 'Lasting marks'));
  if (!h?.marks.length)
    out.push(el('p', { class: 'muted' }, h?.hint ? `None yet. ${h.hint}` : 'None.'));
  for (const m of h?.marks ?? []) out.push(said(m.title, m.effect, m.story, m.why));
  if (src.hurt && !dead) out.push(hurtTool(p, src.hurt, src.sicken));
  return out;
}

/** A bout: its name and "why?", a strip of its days (ember gone by, hatched once grave), the
 * state, how it was caught, the last draught and whether it is catching. */
function illnessBox(ill: NonNullable<HealthView['illness']>): HTMLElement {
  const box = el('div', { class: 'wound', 'data-testid': 'illness', 'data-line': String(ill.why) });
  const head = el('b', {}, `${ill.title} `);
  const course = el('div', {
    class: 'course',
    role: 'img',
    'aria-label': `${ill.dayWord} ${ill.ofWord}`,
  });
  course.style.gridTemplateColumns = `repeat(${ill.of}, 1fr)`;
  for (let d = 1; d <= ill.of; d += 1)
    course.append(el('i', { class: d <= ill.day ? (ill.grave ? 'd g' : 'd') : '' }));
  const ck = el('div', { class: 'ck' });
  ck.append(el('span', {}, ill.dayWord), el('span', {}, ill.ofWord));
  const cause = el('p', { class: 'aside' }, `${ill.cause} `);
  cause.append(whyButton(ill.why));
  box.append(head, course, ck, el('p', {}, ill.state), cause);
  if (ill.draught) box.append(el('p', {}, ill.draught));
  if (ill.catching) box.append(el('p', { class: 'aside' }, ill.catching));
  return box;
}

/** The test-mode tools: a part, a severity and a Hurt button; an illness and a Make sick button;
 * under a red TEST MODE tag. */
function hurtTool(
  p: PersonView,
  hurt: NonNullable<HealthSources['hurt']>,
  sicken: HealthSources['sicken'],
): HTMLElement {
  const part = el('select', { 'aria-label': 'Part' });
  for (const q of content.health.parts) part.append(el('option', { value: q.id }, q.name));
  const severity = el('select', { 'aria-label': 'Severity' });
  for (const s of content.health.severities) severity.append(el('option', { value: s.id }, s.name));
  const go = el('button', { type: 'button', 'data-testid': 'hurt-go' }, 'Hurt');
  go.addEventListener('click', () => hurt(p.id, part.value, severity.value));
  const head = el('p', {}, 'Test tools');
  head.append(el('span', { class: 'tag', 'data-testid': 'hurt-tool' }, 'TEST MODE'));
  const row = el('div', { class: 'row hurtrow' });
  row.append(part, severity, go);
  const box = el('div', { class: 'hurttool' });
  box.append(head, row);
  if (sicken) {
    const ill = el('select', { 'aria-label': 'Illness' });
    for (const d of content.health.ills) ill.append(el('option', { value: d.id }, d.name));
    const make = el('button', { type: 'button', 'data-testid': 'sicken-go' }, 'Make sick');
    make.addEventListener('click', () => sicken(p.id, ill.value));
    const sick = el('div', { class: 'row hurtrow' });
    sick.append(ill, make);
    box.append(sick);
  }
  return box;
}
