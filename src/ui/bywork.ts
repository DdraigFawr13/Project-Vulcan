// People by work on a phone (8U Slice 4, docs/FIRELIT_CLOTH.md): a row of words to choose one kind of
// work, then everyone in order of skill with a thread from first to last. A trade (V-071) is one
// word; under it stand its own kinds of work and "All", whose threads set every one of them.
// Priorities are weighed, not obeyed (V-015). Levers and what is pending are work.ts's.
import { content } from '../content/index.ts';
import type { PersonView, WalkerView } from '../worker/index.ts';
import { el } from './dom.ts';
import { face } from './folkfigure.ts';
import { WORDS } from './stepper.ts';
import { thread, threadTop } from './thread.ts';
import { commonLevel, grouped, levelsDiffer } from './workheads.ts';

type Job = WalkerView['work'][number];

export interface ByWorkDeps {
  /** A person's level for a job: what was sent, else the snapshot's. */
  level(p: PersonView, job: Job): number;
  /** One `setPriority` lever for each job. */
  send(p: PersonView, jobs: readonly Job[], level: number): void;
  /** Adds "Name declined this. why?" to a row, if they did. */
  declined(row: HTMLElement, p: PersonView, job: Job): void;
  person(p: PersonView): void;
  refresh(): void;
}

export const first = (p: { name: string }): string => p.name.split(' ')[0]!;

/** What colonists make first, from the first role's wants in content: "beds first, then a table,
 * chairs, a chest, a shelf". */
function makesNote(): string {
  const kinds = content.buildings.rooms.wants[0]?.kinds ?? [];
  const word = (k: (typeof kinds)[number]) => (k.per === 'sleeper' ? `${k.kind}s` : `a ${k.kind}`);
  const [head, ...rest] = kinds;
  return head
    ? `Colonists make what a room lacks: ${word(head)} first, then ${rest.map(word).join(', ')}.`
    : '';
}

/** What is worth knowing about the kinds of work shown. */
export function jobNotes(jobs: readonly Job[]): HTMLElement[] {
  const has = (id: string) => jobs.some((j) => j.job === id);
  const rows: HTMLElement[] = [];
  if (has(content.buildings.furniture.job)) rows.push(el('p', { class: 'aside' }, makesNote()));
  if (has(content.flock.job))
    rows.push(el('p', { class: 'aside', 'data-testid': 'watch-note' }, content.flock.watchNote));
  if (has('heal'))
    rows.push(
      el(
        'p',
        { class: 'aside', 'data-testid': 'care-note' },
        content.health.words['workNote'] ?? '',
      ),
    );
  return rows;
}

/** A trade or a kind of work standing alone, as a word of the row. */
interface Word {
  name: string;
  jobs: Job[];
}

export class ByWork {
  private readonly deps: ByWorkDeps;
  /** The word chosen, and the kind of work under it; none is every one under it. */
  private word = '';
  private under = '';
  /** How far the row of words is slid, kept when the page is drawn again. */
  private slid = 0;

  constructor(deps: ByWorkDeps) {
    this.deps = deps;
  }

  key(): string {
    return `${this.word}/${this.under}`;
  }

  /** The page for `people`, best at the work first; `every` is the work there is. */
  rows(
    people: readonly PersonView[],
    walkers: readonly WalkerView[],
    every: readonly Job[],
  ): HTMLElement[] {
    const { plain, groups } = grouped(every);
    const words: Word[] = [...plain.map((j) => ({ name: j.name, jobs: [j] })), ...groups];
    const on = words.find((w) => w.name === this.word) ?? words[0];
    if (!on || !people.length) return [el('p', {}, 'No one has arrived yet.')];
    const one = on.jobs.find((j) => j.job === this.under);
    const jobs = one ? [one] : on.jobs;
    const what = (one ?? on).name;
    const work = jobs.length > 1 ? `all ${what} work` : what.toLowerCase();
    const say = `How much ${work} matters to each person. They still choose, and may decline.`;
    const rows = [this.words(words, on)];
    if (on.jobs.length > 1) rows.push(this.unders(on, one));
    const said = jobs.flatMap((j) => aboutRows(j, jobs.length > 1));
    rows.push(el('p', { class: 'aside' }, say), ...jobNotes(jobs), ...said, threadTop('', WORDS));
    const at = new Map(walkers.map((w) => [w.id, w]));
    const ranked = people
      .flatMap((p) => {
        const w = at.get(p.id);
        const mine = w?.work.filter((j) => jobs.some((k) => k.job === j.job)) ?? [];
        return w && mine.length ? [{ p, mine, skill: bestSkill(w, mine) }] : [];
      })
      .sort((a, b) => (b.skill?.level ?? 0) - (a.skill?.level ?? 0));
    rows.push(...ranked.map((r) => this.person(r.p, r.mine, r.skill, what)));
    return rows;
  }

  private choose(word: string, under: string): void {
    [this.word, this.under] = [word, under];
    this.deps.refresh();
  }

  /** The row of words; it slides sideways and keeps its place. */
  private words(words: readonly Word[], on: Word): HTMLElement {
    const row = el('div', { class: 'jobwords', role: 'group', 'aria-label': 'Kind of work' });
    for (const w of words) {
      const b = el(
        'button',
        { type: 'button', 'aria-pressed': String(w === on), 'data-heading': w.name },
        w.name,
      );
      b.addEventListener('click', () => this.choose(w.name, ''));
      row.append(b);
    }
    row.addEventListener('scroll', () => (this.slid = row.scrollLeft), { passive: true });
    // It can only slide once it stands on the page.
    const to = this.slid;
    queueMicrotask(() => (row.scrollLeft = to));
    return row;
  }

  /** "All" and each kind of work under a trade. */
  private unders(on: Word, one: Job | undefined): HTMLElement {
    const row = el('div', { class: 'jobunder', role: 'group', 'aria-label': `${on.name}, which` });
    for (const j of [undefined, ...on.jobs]) {
      const b = el(
        'button',
        { type: 'button', 'aria-pressed': String(j === one), 'data-job': j?.job ?? 'all' },
        j?.name ?? 'All',
      );
      b.addEventListener('click', () => this.choose(on.name, j?.job ?? ''));
      row.append(b);
    }
    return row;
  }

  /** One person: their face and name (a tap opens their page), their skill and the thread. */
  private person(
    p: PersonView,
    jobs: readonly Job[],
    skill: Skill | undefined,
    what: string,
  ): HTMLElement {
    const row = el('div', { class: 'trow folkrow', 'data-person': String(p.id) });
    const name = el('button', { type: 'button', class: 'tname' });
    name.append(face(p), el('b', {}, first(p)));
    const say = skill ? `${skill.name.toLowerCase()} ${skill.level}` : 'no skill needed';
    name.append(el('small', {}, say));
    const can = skill ? `, can reach ${skill.potential}` : '';
    name.setAttribute('aria-label', `${p.name}, ${say}${can}`);
    name.addEventListener('click', () => this.deps.person(p));
    const levels = jobs.map((j) => this.deps.level(p, j));
    const stops = WORDS.map((w) => ({ name: `${what} for ${p.name}: ${w}` }));
    row.append(
      name,
      thread(
        `${what} for ${p.name}`,
        stops,
        commonLevel(levels) - 1,
        (i) => this.deps.send(p, jobs, i + 1),
        levelsDiffer(levels),
      ),
    );
    for (const j of jobs) this.deps.declined(row, p, j);
    return row;
  }
}

type Skill = WalkerView['skills'][number];

/** The best of the skills these kinds of work use. */
function bestSkill(w: WalkerView, jobs: readonly Job[]): Skill | undefined {
  const uses = new Set(jobs.map((j) => j.skill));
  return w.skills
    .filter((s) => uses.has(s.id))
    .sort((a, b) => b.level - a.level || b.potential - a.potential)[0];
}

/** What a kind of work waits on, for everyone (V-195), and who is out scouting. */
function aboutRows(j: Job, named: boolean): HTMLElement[] {
  const rows: HTMLElement[] = [];
  const lead = named ? `${j.name}: ` : '';
  if (j.about)
    rows.push(el('p', { class: 'aside', 'data-testid': 'scouting-about' }, `${lead}${j.about}`));
  if (j.waits)
    rows.push(
      el('p', { class: 'aside warn', 'data-testid': 'waits' }, `${lead}Waits: ${j.waits}.`),
    );
  return rows;
}
