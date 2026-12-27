// Season and year recaps on screen (Phase 6T slice 3, V-191). With a recap's switch on, a season's
// turn at a running speed pauses (the worker does) and the recap page opens; Carry on resumes at the
// speed it ran at. A jump runs on and, as it lands, shows the newest recap it passed, so a year jump
// shows only the year's (it replaces winter's). Every recap is listed in the Ledger's Chronicle tab.
// A jump that stops early on a Pause line holds what it passed while its stop card asks Jump on or
// Stay here (6T fix A): they open only if the jump lands, and otherwise wait in the Chronicle.
// The two switches are kept on this device, and go to the worker as a clock setting (V-041).
// Shows; decides nothing (GAME-02).
import type {
  JumpEndView,
  LedgerLine,
  PersonView,
  PurposeView,
  RecapSettings,
  RecapView,
  Speed,
  ToWorker,
} from '../worker/index.ts';
import { el } from './dom.ts';
import { standing } from './folkfigure.ts';
import { taleLink } from './legends.ts';
import type { Panel } from './panel.ts';
import { keepAims, recapAims } from './purposerows.ts';
import { stopRow } from './stops.ts';
import { threadTop } from './thread.ts';

const KEY = 'vulcan.recaps';
const ABOUT =
  'On, the turn of a season or a year pauses the game and opens its recap. Off, it goes straight to the Chronicle.';
/** The dyes of the Chronicle's cards, in turn. */
const DYES = 6;
const FRIEZE = 5;
/** The sections whose sentences each stand on their own line: the player's choices, and the tales people tell,
 * each with its page. */
const APART = new Set(['decided', 'coming', 'say']);

type Section = RecapView['sections'][number];

/** Section `s` as its paragraphs, each with its own "why?": a choice or a tale is one of its own, the
 * rest read as one. */
export const paragraphsOf = (s: Section): Section['sentences'][] =>
  APART.has(s.id) ? s.sentences.map((t) => [t]) : [s.sentences];

/** "Spring, year 1": the page of the chronicle it is. */
const when = (r: RecapView): string => r.kicker.replace('The chronicle · ', '');

/** The switches on this device: both on unless the player turned one off. */
export function loadRecaps(): RecapSettings {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>;
    return { season: kept['season'] !== false, year: kept['year'] !== false };
  } catch {
    return { season: true, year: true }; // storage blocked or spoilt: the defaults stand
  }
}

/** Of the recaps a run or a jump just passed, the one to open: the newest year recap if year
 * recaps are on, else the newest season recap if season recaps are on. */
export function recapToShow(
  passed: readonly RecapView[],
  on: RecapSettings,
): RecapView | undefined {
  const newest = (kind: RecapView['kind']) => passed.filter((r) => r.kind === kind).at(-1);
  return (on.year ? newest('year') : undefined) ?? (on.season ? newest('season') : undefined);
}

/** Recaps passed and not yet shown, and whether the jump that passed them stopped early: then they
 * wait while the game stays paused at the stop card. */
export interface Held {
  passed: RecapView[];
  stopped: boolean;
}

/** As a snapshot arrives, the recap to open now, if any. A jump holds every recap it passes. One
 * that lands opens the newest (`recapToShow`). One that stopped early on a Pause line keeps them
 * while play stays paused, since Jump on may yet land it; once play runs on without it they go
 * straight to the Chronicle, as they do when the player stops a jump. At a running speed a turn
 * opens its recap at once. */
export function recapNow(
  held: Held,
  m: { speed: Speed; skipping: boolean; jumpEnd?: JumpEndView },
  on: RecapSettings,
): RecapView | undefined {
  if (m.skipping) return undefined;
  if (m.jumpEnd && !m.jumpEnd.landed) {
    held.stopped = m.jumpEnd.line !== undefined;
    if (!held.stopped) held.passed = [];
    return undefined;
  }
  if (held.stopped && !m.jumpEnd) {
    if (m.speed === 0) return undefined;
    [held.passed, held.stopped] = [[], false];
    return undefined;
  }
  const shown = recapToShow(held.passed, on);
  [held.passed, held.stopped] = [[], false];
  return shown;
}

/** The speed Carry on resumes at: the one play ran at before the turn paused it, none after a jump
 * (a jump ends paused) or when play was already paused. */
export const resumeAt = (before: { speed: Speed; skipping: boolean }): Speed =>
  before.skipping ? 0 : before.speed;

export interface RecapDeps {
  panel: Panel;
  send(message: ToWorker): void;
  /** Sets the speed, as the bar does. */
  speed(speed: Speed): void;
  /** A page opened from here: the bar presses `kind`'s button, or none. */
  opened(kind?: string): void;
  /** The first person a line is about, gone or not. */
  whose(line: LedgerLine): PersonView | undefined;
  /** Backs an aim, from the recap that opens with those on offer (8P Slice 5). */
  back(aim: string): void;
  /** Whom to follow, on a recap at its turn (8P Slice 6). */
  suggest(r: RecapView): HTMLElement[];
  /** Whether they are dead, taken or away, and so stand grey. */
  lost(p: PersonView): boolean;
}

export class Recaps {
  /** Every recap of this world, oldest first. */
  private all: RecapView[] = [];
  /** Recaps passed while jumping, shown as it lands. */
  private readonly held: Held = { passed: [], stopped: false };
  /** A world just began or loaded: its first recaps are not news. */
  private fresh = true;
  private before: { speed: Speed; skipping: boolean } = { speed: 0, skipping: false };
  private on = loadRecaps();
  private readonly deps: RecapDeps;
  /** The aims on the recap last shown at its turn, while none is backed. */
  private aims: HTMLElement | undefined;

  constructor(deps: RecapDeps) {
    this.deps = deps;
    deps.send({ type: 'setRecaps', recaps: this.on });
  }

  reset(): void {
    [this.all, this.held.passed, this.held.stopped, this.fresh] = [[], [], false, true];
  }

  /** Stay here, on the card of a jump that stopped early: what it passed waits in the Chronicle. */
  stay(): void {
    [this.held.passed, this.held.stopped] = [[], false];
  }

  /** Each snapshot, before the dawn page: true when a recap opened, so the dawn page holds back. */
  snapshot(m: {
    annals?: RecapView[];
    speed: Speed;
    skipping: boolean;
    jumpEnd?: JumpEndView;
    asks: { purpose: PurposeView };
  }): boolean {
    const before = this.before;
    this.before = { speed: m.speed, skipping: m.skipping };
    if (m.annals) {
      this.all.push(...m.annals);
      if (!this.fresh) this.held.passed.push(...m.annals);
      this.fresh = false;
    }
    const shown = recapNow(this.held, m, this.on);
    if (!shown) {
      if (this.aims?.isConnected) keepAims(this.aims, m.asks.purpose.offers);
      return false;
    }
    this.show(shown, resumeAt(before), m.asks.purpose.offers);
    return true;
  }

  /** The recap page: at its turn with Turn off recaps and Carry on (resuming at `resume`), or from
   * the Chronicle with Back to the Chronicle. */
  show(r: RecapView, resume?: Speed, offers?: PurposeView['offers']): void {
    const { panel } = this.deps;
    const rows: HTMLElement[] = this.frieze(r);
    // First, for a recap is several screens long (V-417).
    this.aims = offers && recapAims(offers, (aim) => this.deps.back(aim));
    if (this.aims) rows.push(this.aims);
    if (resume !== undefined) rows.push(...this.deps.suggest(r));
    for (const s of r.sections) {
      if (s.head) rows.push(el('h4', {}, s.head));
      for (const told of paragraphsOf(s)) rows.push(...this.paragraph(s.id, told));
    }
    const foot = el('div', { class: 'row recapfoot' });
    if (resume === undefined) {
      const back = el(
        'button',
        { type: 'button', 'data-testid': 'recap-back' },
        'Back to the Chronicle',
      );
      back.addEventListener('click', () => {
        panel.ledger.show('chronicle');
        this.deps.opened('ledger');
      });
      foot.append(back);
    } else {
      rows.push(el('p', { class: 'aside' }, 'Every recap stays in the Ledger, under Chronicle.'));
      foot.append(
        this.button('Turn off recaps', 'recap-off', resume, false),
        this.button('Carry on', 'recap-carry', resume, true),
      );
    }
    panel.showView('recap', r.title, [...rows, foot], { sub: when(r) });
    this.deps.opened();
  }

  /** `told` as one paragraph of section `id`, with the lines it cites under its "why?". */
  private paragraph(id: string, told: Section['sentences']): HTMLElement[] {
    const p = el('p', { 'data-section': id }, told.map((t) => t.text).join(' '));
    const tales = [...new Set(told.map((t) => t.tale))].filter((t) => t !== undefined);
    const cites = told.filter((t) => t.lines.length);
    if (!cites.length) return (p.append(...tales.flatMap((t) => [' ', taleLink(t)])), [p]);
    const cited = el('div', { class: 'cited', 'data-testid': 'recap-cited', hidden: '' });
    // The lines of each sentence stand under it (V-446).
    for (const t of cites) {
      if (cites.length > 1) cited.append(el('p', { class: 'citedfor' }, t.text));
      cited.append(...t.lines.map((l) => this.deps.panel.lineRow(l)));
    }
    const why = el('button', { type: 'button', class: 'why', 'data-testid': 'recap-why' }, 'why?');
    why.addEventListener('click', () => void (cited.hidden = !cited.hidden));
    p.append(' ', why, ...tales.flatMap((t) => [' ', taleLink(t)]));
    return [p, cited];
  }

  /** Up to five of the people its lines tell of, standing on the green over the words. */
  private frieze(r: RecapView): HTMLElement[] {
    const told = r.sections.flatMap((s) => s.sentences.flatMap((t) => t.lines));
    const people = [...new Set(told.map(this.deps.whose))].filter((p) => !!p).slice(0, FRIEZE);
    if (!people.length) return [];
    const row = el('div', { class: 'frieze', 'aria-hidden': 'true' });
    // Not the band's own canvases, which it keeps in place: the bigger ones of the Health tab.
    for (const p of people) {
      const stand = standing(p, 1.5);
      stand.classList.toggle('lost', this.deps.lost(p));
      row.append(stand);
    }
    return [row];
  }

  private button(label: string, id: string, resume: Speed, keep: boolean): HTMLButtonElement {
    const b = el('button', { type: 'button', 'data-testid': id, class: keep ? 'go' : '' }, label);
    b.addEventListener('click', () => {
      if (!keep) this.set({ season: false, year: false });
      this.deps.panel.close();
      if (resume !== 0) this.deps.speed(resume);
    });
    return b;
  }

  /** The Ledger's Chronicle tab: every recap, newest first, each opening its page. */
  chronicle(): HTMLElement[] {
    if (!this.all.length)
      return [
        el('p', { class: 'empty' }, 'No recaps yet. The first is written as the season turns.'),
      ];
    const cards = this.all.map((r, i) => {
      const b = el('button', { type: 'button', class: 'annal', 'data-testid': 'chronicle-entry' });
      b.style.setProperty('--dye', `var(--dye-${(i % DYES) + 1})`);
      b.append(el('small', {}, when(r)), el('b', {}, r.title));
      b.addEventListener('click', () => this.show(r));
      return b;
    });
    return cards.reverse();
  }

  /** The two switches for the What stops play sheet, which `again` draws afresh. */
  rows(again: (bead: string) => void): HTMLElement[] {
    const row = (kind: keyof RecapSettings, name: string) => {
      const beads = ['On', 'Off'].map((b) => ({
        name: b,
        test: `recaps-${kind}-${b.toLowerCase()}`,
      }));
      return stopRow(`recaps-${kind}`, name, '', beads, this.on[kind] ? 0 : 1, (bead) => {
        this.set({ ...this.on, [kind]: bead === 0 });
        again(beads[bead]!.test);
      });
    };
    const box = el('div', { class: 'recaprows' });
    box.append(threadTop(ABOUT, ['on', 'off']), row('season', 'Season recaps'));
    box.append(row('year', 'Year recaps'));
    return [el('h3', { class: 'seamed' }, 'Recaps'), box];
  }

  private set(on: RecapSettings): void {
    this.on = on;
    try {
      localStorage.setItem(KEY, JSON.stringify(on));
    } catch {
      // storage blocked: the choice holds for this game only
    }
    this.deps.send({ type: 'setRecaps', recaps: on });
  }
}
