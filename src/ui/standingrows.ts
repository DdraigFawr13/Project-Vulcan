// The colony's standing and elder at the head of the Laws page, and each faction's petition on the
// Moot (P6.6, V-158, V-159; 8U Slice 4). A petition is answered only through the law: its first
// button sets the setting it asks for (`setLaw`), its second lets the law stand (`letStand`). Neither
// names a person; everything shown is the worker's `ColonyView` (GAME-02).
import type { ColonyView, FactionView } from '../worker/index.ts';
import { el } from './dom.ts';

export interface PetitionActions {
  setLaw(law: string, setting: string): void;
  letStand(faction: number): void;
  /** Opens the law's page. */
  law(id: string): void;
}

export const why = (line: number): HTMLElement =>
  el('button', { type: 'button', class: 'why', 'data-why': String(line) }, 'why?');

export const signed = (n: number): string => (n > 0 ? `+${n}` : `−${-n}`);

/** Standing in a line, which opens over its bar and causes. */
export class StandingLine {
  open = false;

  rows(view: ColonyView, refresh: () => void): HTMLElement[] {
    const b = el('button', {
      type: 'button',
      class: 'standing',
      'data-testid': 'standing',
      'aria-expanded': String(this.open),
    });
    b.append(
      el('b', {}, 'Standing'),
      el('span', { class: 'sword' }, `${view.standing} · ${view.word} ${this.open ? '▾' : '▸'}`),
    );
    b.addEventListener('click', () => {
      this.open = !this.open;
      refresh();
    });
    return this.open ? [b, ...causes(view)] : [b];
  }
}

/** How far the colony trusts its laws: a bar, then its causes, biggest first. */
function causes(view: ColonyView): HTMLElement[] {
  const bar = el('div', {
    class: 'sbar',
    role: 'img',
    'aria-label': `Standing ${view.standing} of 100`,
  });
  bar.append(el('span', { style: `width:${view.standing}%` }));
  const rows: HTMLElement[] = [
    bar,
    el(
      'p',
      { class: 'aside' },
      `How far the colony trusts its laws. ${view.lean || 'It leans no answer either way.'}`,
    ),
  ];
  for (const c of view.causes.slice(0, 4)) {
    const row = el('p', { class: 'scause', 'data-line': String(c.why) });
    const times = c.times > 1 ? `, ${c.times} times` : '';
    row.append(el('b', {}, signed(c.by)), ` ${c.text}${times} `, why(c.why));
    rows.push(row);
  }
  if (!view.causes.length) rows.push(el('p', { class: 'muted' }, 'Nothing has moved it yet.'));
  return rows;
}

export function elder(view: ColonyView): HTMLElement[] {
  if (!view.elder)
    return [
      el('p', { class: 'elder muted' }, 'No elder yet: nobody is trusted well above the rest.'),
    ];
  const p = el('p', { class: 'elder', 'data-line': String(view.elder.why) });
  p.append(`${view.elder.text} `, why(view.elder.why));
  return [p];
}

/** Who a faction is and what it asks, with why?; then where the petition stands. */
export function factionSays(f: FactionView): HTMLElement {
  const box = el('div', { class: 'petition', 'data-faction': String(f.id) });
  const said = el('p', {});
  said.append(el('b', {}, f.name), ` (${f.count}: ${f.members}). ${f.ask} `, why(f.why));
  box.append(said, el('p', { class: 'aside' }, f.note));
  return box;
}

function petition(
  f: FactionView,
  actions: PetitionActions,
  told: Set<number>,
  warn?: string,
): HTMLElement {
  const box = factionSays(f);
  const row = el('div', { class: 'row', role: 'group', 'aria-label': `Answer ${f.name}` });
  box.append(row);
  if (f.state === 'open') {
    const give = el('button', { type: 'button', 'data-give': f.asks }, `Make it ${f.asksName}`);
    // One that breaks the founding promise says so first; a second tap does it.
    const tell = (text: string): void => {
      give.textContent = `Break it: make it ${f.asksName}`;
      row.before(el('p', { class: 'aside warn', role: 'alert' }, text));
    };
    give.addEventListener('click', () => {
      if (!warn || told.has(f.id)) return actions.setLaw(f.law, f.asks);
      told.add(f.id);
      tell(warn);
    });
    row.append(give);
    if (warn && told.has(f.id)) tell(warn);
    const stand = el('button', { type: 'button', 'data-stand': String(f.id) }, 'Let it stand');
    stand.addEventListener('click', () => actions.letStand(f.id));
    row.append(stand);
  }
  const see = el('button', { type: 'button', 'data-see': f.law }, 'See the law');
  see.addEventListener('click', () => actions.law(f.law));
  row.append(see);
  return box;
}

/** How many petitions wait for an answer. */
export const petitionsOpen = (view: ColonyView): number =>
  view.factions.filter((f) => f.state === 'open').length;

/** The petitions, open ones first; `told` keeps whose warning was shown, over a redraw. */
export const petitionRows = (
  view: ColonyView,
  actions: PetitionActions,
  told: Set<number>,
): HTMLElement[] =>
  [...view.factions]
    .sort((a, b) => Number(b.state === 'open') - Number(a.state === 'open'))
    .map((f) => petition(f, actions, told, view.warns[`${f.law}:${f.asks}`]));
