// The Laws sheet (P4.8, P6.5): what the colony expects, as a setting the player picks, and how
// each person weighs it. A law is a lever, never an order: people obey, grumble or refuse (V-091).
// Every law folds to one line (its setting and how the band answers) and one opens at a time, so
// five laws fit a phone's sheet. The setting applies at once while paused and shows as sent until
// the snapshot carries it. Everything shown comes from the worker's `LawView` (GAME-02).
import type {
  AnswerView,
  LawView,
  LedgerLine,
  RuledLawView,
  StrangersLawView,
} from '../worker/index.ts';
import { content } from '../content/index.ts';
import { dayStrip } from './daystrip.ts';
import { el } from './dom.ts';
import { bellRows } from './bellrows.ts';
import { knownGiftedRows } from './giftrows.ts';
import { lordRows } from './lordrows.ts';
import { colonyRows } from './standingrows.ts';
import { colonyWayRows } from './waysrows.ts';

export interface LawActions {
  /** A ledger line as the panel draws it, with its why?. */
  lineRow(line: LedgerLine): HTMLElement;
  setLaw(law: string, setting: string): void;
  /** P8 Slice 3: names the safe place (0: each to their own home). */
  setSafe(house: number): void;
  /** P6.6: a faction's petition is turned down; the law stands. */
  letStand(faction: number): void;
  /** The sheet changed on its own (a lever sent): draw it again. */
  refresh(): void;
}

const why = (line: number): HTMLElement =>
  el('button', { type: 'button', class: 'why', 'data-why': String(line) }, 'why?');

/** The law whose page lists the homes set out under it (content `town.law.id`). */
const TOWN_WAYS = content.town.law.id;

const GROUPS = [
  ['refuses', 'Refuses'],
  ['grumbles', 'Grumbles'],
  ['obeys', 'Obeys'],
] as const;

/** A law's settings as a group of 44 px buttons, the one in force pressed; a setting's short
 * name where its full one does not fit (6D Slice 4). */
function settingRow(
  law: { id: string; name: string; settings: { id: string; name: string; short?: string }[] },
  on: string,
  pick: (id: string) => void,
): HTMLElement {
  const row = el('div', { class: 'row', role: 'group', 'aria-label': `${law.name} law` });
  for (const s of law.settings) {
    const b = el(
      'button',
      {
        type: 'button',
        'aria-pressed': String(s.id === on),
        ...(s.id === on && { class: 'solid' }),
        'data-setting': s.id,
      },
      s.short ?? s.name,
    );
    b.addEventListener('click', () => s.id !== on && pick(s.id));
    row.append(b);
  }
  return row;
}

/** Answers grouped, refusals first, under a count line. */
const answerRows = (answers: readonly AnswerView[]): HTMLElement[] => [
  el('p', { class: 'aside' }, `${tally(answers)}. Refusals first.`),
  ...GROUPS.flatMap(([id, name]) => {
    const mine = answers.filter((a) => a.answer === id);
    return mine.length ? [el('p', { class: 'group' }, name), ...mine.map(answerBlock)] : [];
  }),
];

/** "1 refuses, 2 grumble, 2 obey" */
function tally(answers: readonly AnswerView[]): string {
  const n = (a: AnswerView['answer']) => answers.filter((x) => x.answer === a).length;
  const verb = (c: number, one: string, many: string) => `${c} ${c === 1 ? one : many}`;
  const parts = [
    n('refuses') && verb(n('refuses'), 'refuses', 'refuse'),
    n('grumbles') && verb(n('grumbles'), 'grumbles', 'grumble'),
    n('obeys') && verb(n('obeys'), 'obeys', 'obey'),
  ].filter(Boolean);
  return parts.join(', ');
}

/** One person's answer: name, their words and why?, what weighed, and the lines behind it. */
function answerBlock(a: AnswerView): HTMLElement {
  const block = el('div', {
    class: 'ans',
    'data-line': String(a.why),
    'data-person': String(a.person),
  });
  const say = el('p');
  say.append(`${a.text} `, why(a.why));
  const weighed = el('p', { class: 'w' });
  const text = [
    a.for.length ? `For: ${a.for.join(', ')}.` : '',
    a.against.length ? `Against: ${a.against.join(', ')}.` : '',
  ]
    .filter(Boolean)
    .join(' ');
  weighed.append(text);
  for (const l of a.links)
    weighed.append(
      ' ',
      el('button', { type: 'button', class: 'why', 'data-why': String(l.why) }, l.text),
    );
  block.append(el('span', { class: 'who' }, a.name), say, weighed);
  return block;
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
  settings: { id: string; name: string }[];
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
  /** The one law open, if any (P6.5: every law folds to one line). */
  private open: string | undefined;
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
    return JSON.stringify([view, [...this.pending], this.open, this.homes.map((l) => l.id)]);
  }

  private pick(law: string, setting: string): void {
    this.pending.set(law, setting);
    this.actions.setLaw(law, setting);
    this.actions.refresh();
  }

  /** The faction standing against a law, for its fold line. */
  private faction?: (law: string) => string;
  /** What each law caused this year (8P Slice 3, V-395 q4). */
  private came: LawView['came'] = {};

  rows(view: LawView): HTMLElement[] {
    this.came = view.came;
    this.faction = (law) => {
      const f = view.colony.factions.find((x) => x.law === law);
      return f ? ` · ${f.name} (${f.count})` : '';
    };
    return [
      el(
        'p',
        { class: 'aside' },
        'A law says what the colony expects. Each person weighs it for themselves: they obey, grumble, or refuse. Nobody is made to.',
      ),
      ...colonyRows(view.colony, {
        setLaw: (law, setting) => this.pick(law, setting),
        letStand: (faction) => {
          this.actions.letStand(faction);
          this.actions.refresh();
        },
      }),
      el('h4', {}, 'The laws'),
      ...this.law(
        view,
        () => this.hours(view),
        () => dayStrip(view.hours),
      ),
      ...this.law(view.strangers, () => this.strangers(view.strangers)),
      ...view.ruled.flatMap((l) => this.law(l, () => this.ruled(l))),
    ];
  }

  /** One law: its fold line, and when open, its settings, `top` (the day strip), what the setting
   * does, since when, and `body` (the answers). */
  private law(
    l: Folded,
    body: () => HTMLElement[],
    top: () => HTMLElement[] = () => [],
  ): HTMLElement[] {
    const isOpen = this.open === l.id;
    const on = this.pending.get(l.id) ?? l.setting;
    const name = l.settings.find((s) => s.id === on)?.name ?? on;
    const fold = el(
      'button',
      {
        type: 'button',
        class: 'fold',
        'aria-expanded': String(isOpen),
        'aria-label': `${isOpen ? 'Hide' : 'Show'} the ${l.name.toLowerCase().replace(/^the /, '')} law`,
      },
      isOpen ? '▾' : '▸',
    );
    fold.addEventListener('click', () => {
      this.open = isOpen ? undefined : l.id;
      this.actions.refresh();
      // The law just opened comes to the top of the sheet, so its settings are in view.
      if (!isOpen) document.querySelector(`.lawfold[data-law="${l.id}"]`)?.scrollIntoView();
    });
    const head = el('div', { class: 'lawfold', 'data-law': l.id });
    const said = l.answers.length ? tally(l.answers) : '';
    const what = el('span', {}, name);
    if (said) what.append(el('small', {}, ` · ${said}${this.faction?.(l.id) ?? ''}`));
    head.append(el('h3', {}, l.name), what, fold);
    if (!isOpen) return [head];
    const since = el('p', { class: 'lawset', 'data-line': String(l.why) });
    since.append(`${l.since} `, why(l.why));
    return [
      head,
      settingRow(l, on, (id) => this.pick(l.id, id)),
      ...top(),
      el('p', { class: 'aside' }, l.about),
      since,
      ...this.cameRows(l.id),
      ...body(),
    ];
  }

  /** What the law caused this year, under who set it: the count, then the first of each kind. */
  private cameRows(law: string): HTMLElement[] {
    const c = this.came[law];
    if (!c) return [];
    const tally = el('p', { class: 'aside', 'data-testid': 'law-came' }, c.tally);
    return [tally, ...c.lines.map(this.actions.lineRow)];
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
