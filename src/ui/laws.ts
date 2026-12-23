// The Laws pages (P4.8, P6.5, 8U Slice 4): what the colony expects, as a setting the player picks,
// and how each person weighs it. A law is a lever, never an order: people obey, grumble or refuse
// (V-091). The list has a line a law, those the people answer on dyed cloth; a tap opens the law as
// its own page: every setting, how people answer, who wants it changed and what came of it. The
// setting applies at once while paused and shows as sent until the snapshot carries it. Everything
// shown comes from the worker's `LawView` (GAME-02).
import type {
  AnswerView,
  HoursView,
  LawView,
  LedgerLine,
  RuledLawView,
  StrangersLawView,
} from '../worker/index.ts';
import { content } from '../content/index.ts';
import { answerRows, tally } from './answers.ts';
import { dayStrip } from './daystrip.ts';
import { el } from './dom.ts';
import { bellRows } from './bellrows.ts';
import { pad } from './panel.ts';
import { knownGiftedRows } from './giftrows.ts';
import { lordRows } from './lordrows.ts';
import { elder, factionSays, StandingLine, why } from './standingrows.ts';
import { colonyWayRows } from './waysrows.ts';

export interface LawActions {
  /** A ledger line as the panel draws it, with its why?. */
  lineRow(line: LedgerLine): HTMLElement;
  setLaw(law: string, setting: string): void;
  /** P8 Slice 3: names the safe place (0: each to their own home). */
  setSafe(house: number): void;
  /** The sheet changed on its own (a lever sent): draw it again. */
  refresh(): void;
}

/** The law whose page lists the homes set out under it (content `town.law.id`). */
const TOWN_WAYS = content.town.law.id;
/** What a faction against a law is doing, on the law's line. */
const FACTION_SAYS = {
  open: 'ask for a change and wait for your answer',
  stood: 'still want it changed',
  ignored: 'still want it changed',
};

/** What each setting of law `id` asks, from content: its sentence, or its hours. */
function asks(id: string, setting: string, customary: HoursView): string {
  const law = content.laws.laws.find((l) => l.id === id);
  const s = law?.settings.find((x) => x.id === setting);
  if (s?.about) return s.about;
  if (id !== content.laws.laws[0]!.id) return '';
  const { from, to } = s?.hours ?? { from: customary.workFrom, to: customary.workTo };
  const winter = s?.winter ? `; in winter ${pad(s.winter.from)}:00 to ${pad(s.winter.to)}:00` : '';
  return `Work from ${pad(from)}:00 to ${pad(to)}:00${winter}.`;
}

/** A law's settings down a thread, the knob at the one in force, what each asks beside it. */
function settingRow(
  law: Folded,
  on: string,
  customary: HoursView,
  pick: (id: string) => void,
): HTMLElement {
  const row = el('div', { class: 'settings', role: 'group', 'aria-label': `${law.name} law` });
  for (const s of law.settings) {
    const say = asks(law.id, s.id, customary);
    const line = el('div', { class: s.id === on ? 'setting on' : 'setting' });
    const b = el(
      'button',
      { type: 'button', 'aria-pressed': String(s.id === on), 'data-setting': s.id },
      s.short ?? s.name,
    );
    line.append(b);
    if (say) {
      const id = `says-${law.id}-${s.id}`;
      b.setAttribute('aria-describedby', id);
      line.append(el('p', { id }, say));
    }
    // The whole line answers a tap, the sentence too.
    line.addEventListener('click', () => s.id !== on && pick(s.id));
    row.append(line);
  }
  return row;
}

/** The Strange ways law (6E Slice 5): who keeps strange ways in the valley, a row each. */
function strangeRows(view: RuledLawView['strange']): HTMLElement[] {
  if (!view) return [];
  const rows = view.rows.map((r) => {
    const row = el('div', { class: 'memrow belief', 'data-testid': 'strange-row' });
    row.append(el('span', { class: 't' }, r.text), r.why ? why(r.why) : el('span'));
    return row;
  });
  const none = view.none ? [el('p', { class: 'muted' }, view.none)] : [];
  return [el('h4', {}, 'Strange ways in the valley'), ...rows, ...none];
}

/** A law as the sheet folds it: what every law shows the same way. */
interface Folded {
  id: string;
  name: string;
  setting: string;
  settings: { id: string; name: string; short?: string }[];
  about: string;
  since: string;
  why: number;
  answers: AnswerView[];
}

export class LawSheet {
  /** The settings sent and not yet seen in a snapshot, by law. */
  private pending = new Map<string, string>();
  /** The safe place sent and not yet seen in a snapshot (P8 Slice 3). */
  private safeSent: number | undefined;
  /** The law whose page is up, if any; else the list. */
  private open: string | undefined;
  /** How far down the list was when a law was opened from it. */
  private listAt = 0;
  private readonly standing = new StandingLine();
  /** The latest homes set out under the Town ways law (6D Slice 4), from the snapshot. */
  homes: LedgerLine[] = [];
  private readonly actions: LawActions;
  constructor(actions: LawActions) {
    this.actions = actions;
  }

  private all(view: LawView): Folded[] {
    return [view, view.strangers, ...view.ruled];
  }

  /** A key for what the sheet shows, so it is redrawn only when that changes. */
  key(view: LawView): string {
    for (const [law, on] of this.pending)
      if (this.all(view).find((l) => l.id === law)?.setting === on) this.pending.delete(law);
    if (view.ruled.some((l) => l.bell?.safe === this.safeSent)) this.safeSent = undefined;
    return JSON.stringify([
      view,
      [...this.pending],
      this.open,
      this.standing.open,
      this.homes.map((l) => l.id),
    ]);
  }

  private pick(law: string, setting: string): void {
    this.pending.set(law, setting);
    this.actions.setLaw(law, setting);
    this.actions.refresh();
  }

  /** What each law caused this year (8P Slice 3, V-395 q4). */
  private came: LawView['came'] = {};

  /** Opens law `id`'s page, or the list. */
  turn(id?: string): void {
    this.open = id;
    this.listAt = 0;
  }

  /** The page's name: the law's, or the list's. */
  title(view: LawView): string {
    return this.all(view).find((l) => l.id === this.open)?.name ?? 'Laws';
  }

  rows(view: LawView): HTMLElement[] {
    this.came = view.came;
    const law = this.all(view).find((l) => l.id === this.open);
    return law ? this.page(view, law) : this.list(view);
  }

  /** From the list to a law, or back to where the list was. */
  private go(id: string | undefined, from: HTMLElement): void {
    const page = from.closest<HTMLElement>('[data-testid="panel"]');
    if (id) this.listAt = page?.scrollTop ?? 0;
    this.open = id;
    this.actions.refresh();
    if (!id && page) page.scrollTop = this.listAt;
  }

  /** Every law on a line: those people answer on dyed cloth, then the rest two abreast, each in
   * the worker's order. */
  private list(view: LawView): HTMLElement[] {
    const all = this.all(view);
    const heard = (l: Folded) =>
      l.answers.length > 0 || view.colony.factions.some((f) => f.law === l.id);
    const quiet = el('div', { class: 'quietlaws' });
    quiet.append(...all.filter((l) => !heard(l)).map((l) => this.line(view, l)));
    return [
      ...this.standing.rows(view.colony, () => this.actions.refresh()),
      ...elder(view.colony),
      ...all.filter(heard).map((l, i) => this.line(view, l, `var(--dye-${(i % 6) + 1})`)),
      ...(quiet.childElementCount ? [quiet] : []),
      el(
        'p',
        { class: 'aside' },
        'A law says what the colony expects. Each person weighs it for themselves: they obey, grumble, or refuse. Nobody is made to.',
      ),
    ];
  }

  /** One law on the list: its name, its setting and, on `dye`, how people answer it. */
  private line(view: LawView, l: Folded, dye?: string): HTMLElement {
    const on = this.pending.get(l.id) ?? l.setting;
    const name = l.settings.find((s) => s.id === on)?.name ?? on;
    const against = view.colony.factions.filter((f) => f.law === l.id);
    const said = [
      l.answers.length ? tally(l.answers) : '',
      ...against.map((f) => `${f.name} (${f.count}) ${FACTION_SAYS[f.state]}`),
    ].filter(Boolean);
    const b = el('button', {
      type: 'button',
      class: dye ? 'lawfold heard' : 'lawfold',
      'data-law': l.id,
      'aria-label': [
        `Show the ${l.name.toLowerCase().replace(/^the /, '')} law`,
        name,
        ...said,
      ].join(', '),
    });
    if (dye) b.style.setProperty('--dye', dye);
    b.append(el('b', {}, l.name), el('span', {}, name));
    if (said.length) b.append(el('small', {}, said.join(' · ')));
    if (against.some((f) => f.state === 'open'))
      b.append(el('span', { class: 'bang', 'aria-hidden': 'true' }, '!'));
    b.addEventListener('click', () => this.go(l.id, b));
    return b;
  }

  /** One law's own page: its settings, what the one in force comes to and since when, what came of
   * it, who wants it changed, then how people answer and what is the law's own. */
  private page(view: LawView, l: Folded): HTMLElement[] {
    const on = this.pending.get(l.id) ?? l.setting;
    const back = el('button', { type: 'button', class: 'back', 'data-testid': 'all-laws' });
    back.append('‹ All laws');
    back.addEventListener('click', () => this.go(undefined, back));
    const since = el('p', { class: 'lawset', 'data-line': String(l.why) });
    since.append(`${l.since} `, why(l.why));
    // The setting's own sentence stands beside it already.
    const about = l.about.replace(asks(l.id, l.setting, view.customary), '').trim();
    const against = view.colony.factions.filter((f) => f.law === l.id);
    return [
      back,
      settingRow(l, on, view.customary, (id) => this.pick(l.id, id)),
      ...(l === view ? dayStrip(view.hours) : []),
      ...(about ? [el('p', { class: 'aside' }, about)] : []),
      since,
      ...this.cameRows(l.id),
      ...(against.length
        ? [el('h4', {}, 'Who wants it changed'), ...against.map(factionSays)]
        : []),
      ...this.own(view, l),
    ];
  }

  /** What only this law shows, with how people answer it. */
  private own(view: LawView, l: Folded): HTMLElement[] {
    if (l === view) return this.hours(view);
    if (l === view.strangers) return this.strangers(view.strangers);
    return this.ruled(view.ruled.find((r) => r.id === l.id)!);
  }

  /** What the law caused this year, under who set it: the count, then the first of each kind. */
  private cameRows(law: string): HTMLElement[] {
    const c = this.came[law];
    if (!c) return [];
    const count = el('p', { class: 'aside', 'data-testid': 'law-came' }, c.tally);
    return [el('h4', {}, 'What came of it'), count, ...c.lines.map(this.actions.lineRow)];
  }

  private hours(view: LawView): HTMLElement[] {
    return [
      el('h4', {}, "The band's answers"),
      ...(view.answers.length
        ? answerRows(view.answers)
        : [
            el(
              'p',
              { class: 'muted' },
              'Everyone keeps the customary hours. There is nothing to weigh.',
            ),
          ]),
    ];
  }

  /** The Strangers law (P5.9): a custom for the colony, never a yes or no on one person. */
  private strangers(view: StrangersLawView): HTMLElement[] {
    const verdict: HTMLElement[] = [];
    if (view.verdict) {
      const box = el('div', { class: 'verdict', 'data-line': String(view.verdict.why) });
      const p = el('p', {});
      p.append(`${view.verdict.text} `, why(view.verdict.why));
      box.append(p);
      verdict.push(box);
    }
    return [
      ...verdict,
      ...(view.answers.length
        ? [el('h4', {}, "The band's answers"), ...answerRows(view.answers)]
        : []),
    ];
  }

  /** Rations, Sickness and Punishment (P6.5): the custom asks nothing of anyone. The Lord law (6C
   * Slice 4) opens on who the lord is and his favour. The Feasts law
   * (6B) lists its feast days first, each with why it is kept and a why? to its asking; the New
   * Ways law (6C) ends with the ways the colony knows (V-221). */
  private ruled(view: RuledLawView): HTMLElement[] {
    const days = (view.days ?? []).map((d) => {
      const row = el('div', { class: 'memrow belief', 'data-testid': 'feastday' });
      row.append(
        el('span', { class: 't' }, d.text),
        d.why ? why(d.why) : el('span'),
        el('span', { class: 'r' }, d.note),
      );
      return row;
    });
    if (days.length) days.unshift(el('h4', {}, 'Feast days'));
    const lord = view.lord ? lordRows(view.lord) : [];
    const homes = view.id === TOWN_WAYS ? this.homeRows() : [];
    const bell = bellRows(view.bell, this.safeSent, (house) => {
      this.safeSent = house;
      this.actions.setSafe(house);
      this.actions.refresh();
    });
    return [
      ...bell,
      ...lord,
      ...days,
      ...homes,
      ...this.heardRows(view),
      ...this.deadRows(view),
      ...knownGiftedRows(view.gifted),
      ...strangeRows(view.strange),
      ...this.answersOf(view),
      ...colonyWayRows(view.ways),
    ];
  }

  /** The Punishment and Killing laws (6E Slice 5): this year's hearings, then the last lines. */
  private heardRows(view: RuledLawView): HTMLElement[] {
    if (!view.heard) return [];
    return [
      el('h4', {}, 'Heard at the moot'),
      el('p', { class: 'aside', 'data-testid': 'heard-tally' }, view.heard.tally),
      ...view.heard.lines.map(this.actions.lineRow),
    ];
  }

  /** The dead law (6E Slice 8, V-329 q2): what each setting does, how each faith takes it, this
   * year's dead by how they were laid to rest, then the last lines. */
  private deadRows(view: RuledLawView): HTMLElement[] {
    const d = view.dead;
    if (!d) return [];
    const faiths = d.faiths.map((f) => {
      const p = el('p', { 'data-testid': 'dead-faith' });
      p.append(el('b', {}, f.name), ` (${f.n}): ${f.text}`);
      return p;
    });
    return [
      el('p', { class: 'aside' }, d.each),
      el('h4', {}, d.faithsHead),
      ...faiths,
      ...(d.noFaith ? [el('p', { class: 'muted' }, d.noFaith)] : []),
      el('h4', {}, d.yearHead),
      el('p', { class: 'aside', 'data-testid': 'dead-tally' }, d.tally),
      ...d.lines.map(this.actions.lineRow),
    ];
  }

  /** The Town ways law (6D Slice 4): the latest homes set out under it, each with its line. */
  private homeRows(): HTMLElement[] {
    if (!this.homes.length) return [];
    return [el('h4', {}, 'Homes set out under it'), ...this.homes.map(this.actions.lineRow)];
  }

  private answersOf(view: RuledLawView): HTMLElement[] {
    return view.answers.length
      ? [el('h4', {}, "The band's answers"), ...answerRows(view.answers)]
      : [
          el(
            'p',
            { class: 'muted' },
            'The custom asks nothing of anyone. There is nothing to weigh.',
          ),
        ];
  }
}
