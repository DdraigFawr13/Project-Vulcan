// One person's page (P2.6, 8U Slice 5, docs/FIRELIT_CLOTH.md): Ties, Needs, Memory, Health, Skills
// and Work as tabs along its foot, under their name and face. A stranger, the taken and the dead have
// one page each (gonepages.ts). It shows what the snapshot says; nothing here decides a rule (GAME-02).
import type { LedgerLine, PersonView, WalkerView } from '../worker/index.ts';
import type { FootTab } from './foot.ts';
import { deadPage, strangerPage, takenPage } from './gonepages.ts';
import { fillBlood, healthBody, healthKey, healthState } from './healthtab.ts';
import { memoryRows, ownLedger } from './memorytab.ts';
import { NeedsTab } from './needstab.ts';
import type { Panel } from './panel.ts';
import { bigFace, faceKey, NowLines, topRow } from './persontop.ts';
import { skillsKey, skillsRows } from './skillstab.ts';
import { threadHeld } from './thread.ts';
import { tiesKey, tiesRows, type Folk } from './tiestab.ts';

export type PersonTab = 'ties' | 'needs' | 'memories' | 'health' | 'skills' | 'work';
const TABS: readonly FootTab[] = [
  ['ties', 'Ties'],
  ['needs', 'Needs'],
  ['memories', 'Memory'],
  ['health', 'Health'],
  ['skills', 'Skills'],
  ['work', 'Work'],
].map(([id, label]) => ({ id: id!, label: label!, attrs: { 'data-tab': id! } }));

export interface PersonSources {
  /** The village, for the faces of their ties. */
  folk: Folk;
  /** Their pin button (pins.ts), by the name. */
  pin(p: PersonView): HTMLElement[];
  /** Follow, and the way to their life (8P Slice 6). */
  follow(p: PersonView): HTMLElement[];
  /** The life of one dead or taken, and what tells that it changed. */
  life: { rows(id: number): HTMLElement[]; key(id: number): string };
  /** The open person's Work tab rows, from the Work sheet. */
  work(p: PersonView, w: WalkerView | undefined): HTMLElement[];
  /** The ledger lines the page holds, oldest first. */
  lines(): readonly LedgerLine[];
  /** Opens the item page of a tool they hold (view only). */
  item(id: number): void;
  /** Test mode only: gives them a wound by hand (the `hurt` command); none outside it. */
  hurt?(person: number, part: string, severity: string): void;
  /** Test mode only: makes them ill by hand (the `sicken` command). */
  sicken?(person: number, ill: string): void;
}

/** "Human, 27, woodcutting"; a child has no trade yet. */
const subLine = (p: PersonView, w: WalkerView | undefined): string =>
  `${p.raceName}, ${p.age}${w?.childhood ? ', a child' : `, ${p.trade.toLowerCase()}`}`;

const isDead = (w: WalkerView | undefined): boolean =>
  w?.health?.badge === 'dead' || !!w?.health?.buried;

export class PersonSheet {
  private p: PersonView | undefined;
  private tab: PersonTab = 'ties';
  private walkers: readonly WalkerView[] = [];
  /** Doing now, Thinking and Dark path, on every tab; filled in place each snapshot. */
  private readonly now = new NowLines();
  private readonly needs: NeedsTab;
  /** The Health tab's Blood row, moved in place each snapshot. */
  private blood: HTMLElement | undefined;
  /** The lines about them that close the Memory tab, and the newest one there. */
  private own: { rows: HTMLElement[]; last: number | undefined } | undefined;
  /** Whether more than the last of those lines were asked for. */
  private older = { asked: false };
  /** What the page last showed, so it is redrawn only when that changes. */
  private drawn = '';

  private readonly panel: Panel;
  private readonly sources: PersonSources;

  constructor(panel: Panel, sources: PersonSources) {
    this.panel = panel;
    this.sources = sources;
    this.needs = new NeedsTab((id) => sources.item(id));
  }

  /** The person whose sheet is open, as last shown. */
  get shown(): PersonView | undefined {
    return this.panel.kind === 'person' ? this.p : undefined;
  }

  /** Whose sheet is open, if any. */
  get id(): number | undefined {
    return this.shown?.id;
  }

  show(p: PersonView, tab: PersonTab = this.p?.id === p.id ? this.tab : 'ties'): void {
    const again = this.id === p.id && this.tab === tab;
    if (this.p?.id !== p.id) {
      this.now.clear();
      this.older = { asked: false };
    }
    [this.p, this.tab] = [p, tab];
    if (again) this.panel.redraw(() => this.draw());
    else this.draw();
  }

  /** Someone's look, name or fate changed: an open page of theirs follows. */
  people(people: readonly PersonView[]): void {
    const now = people.find((p) => p.id === this.id);
    if (now && JSON.stringify(now) !== JSON.stringify(this.p)) this.show(now);
  }

  /** Each snapshot: the lines by the face and the needs move in place; the page is drawn again when
   * anything else it shows has changed, but never under a finger on a thread. */
  setWalkers(walkers: readonly WalkerView[]): void {
    this.walkers = walkers;
    if (this.id === undefined || threadHeld()) return;
    if (this.key() !== this.drawn) return this.panel.redraw(() => this.draw());
    if (!this.p?.taken) this.fill();
  }

  /** New ledger lines: an open Memory page shows them. */
  lines(): void {
    if (this.id !== undefined) this.setWalkers(this.walkers);
  }

  private walker = () => this.walkers.find((w) => w.id === this.p?.id);

  private fill(): void {
    const w = this.walker();
    this.now.show(w);
    if (this.tab === 'needs') this.needs.fill(w);
    if (this.tab === 'health') fillBlood(this.blood, w?.health);
    // New lines join at the foot; a chain open on a memory stays.
    if (this.tab === 'memories' && this.own && this.own.last !== this.last()) {
      const [before, now] = [this.own.rows, this.ledger()];
      this.panel.redraw(() => before.forEach((row, i) => row.replaceWith(now[i]!)));
    }
  }

  private ledger(): HTMLElement[] {
    const { lines, folk } = this.sources;
    this.own = { rows: ownLedger(this.p!, lines(), folk.everyone, this.older), last: this.last() };
    return this.own.rows;
  }

  /** The newest line about them that the page holds. */
  private last = (): number | undefined =>
    this.sources.lines().findLast((l) => l.actors?.includes(this.p!.id))?.id;

  private key(): string {
    const [p, w] = [this.p!, this.walker()];
    if (p.taken) return `T:${this.sources.life.key(p.id)}`;
    if (w?.stranger) return `S:${JSON.stringify(w.stranger)}`;
    if (isDead(w)) return `D:${healthKey(w?.health)}${this.sources.life.key(p.id)}`;
    const said = {
      ties: () => tiesKey(p, w, this.sources.folk),
      needs: () => String(w?.needs.length),
      memories: () => JSON.stringify([w?.memories, w?.dark, w?.self]),
      health: () => healthKey(w?.health),
      skills: () => skillsKey(w),
      work: () => JSON.stringify(this.sources.work(p, w).map((r) => r.outerHTML)),
    };
    return `${this.tab}:${faceKey(w)}${said[this.tab]()}`;
  }

  private draw(): void {
    const p = this.p!;
    const w = this.walker();
    const { folk, lines, pin, life } = this.sources;
    this.drawn = this.key();
    const page = (title: string, sub: string, rows: HTMLElement[], beside: HTMLElement[]) =>
      this.panel.showView('person', title, rows, { sub, beside });
    if (p.taken)
      return page(
        p.name,
        `${p.raceName}, taken by the Fair Folk`,
        [...takenPage(p, p.taken), ...life.rows(p.id)],
        pin(p),
      );
    if (w?.stranger)
      return page(
        `${p.name} of ${p.home}`,
        `${p.raceName}, ${p.age}`,
        strangerPage(p, w, w.stranger),
        [],
      );
    const name = p.byname ? `${p.name} “${p.byname}”` : p.name;
    const title = p.home ? `${name} of ${p.home}` : name;
    if (w && isDead(w))
      return page(
        title,
        `${p.raceName}, ${p.age}`,
        deadPage(p, w, folk, lines, life.rows(p.id)),
        pin(p),
      );
    const rows = this.body(p, w);
    this.panel.showView('person', title, rows, {
      sub: subLine(p, w),
      beside: pin(p),
      foot: { tabs: TABS, on: this.tab, pick: (tab) => this.show(p, tab as PersonTab) },
    });
    this.fill();
  }

  /** The open tab's rows, under their face and what they are doing; on Ties the face is in the
   * middle of the page, so the lines stand under it. */
  private body(p: PersonView, w: WalkerView | undefined): HTMLElement[] {
    const { folk, lines, hurt, sicken } = this.sources;
    const now = this.now.rows;
    if (this.tab === 'ties') {
      const [web, ...rest] = tiesRows(p, w, folk);
      now[0]!.classList.add('seamed');
      const follow = this.sources.follow(p);
      return [web!, ...rest.slice(0, -1), ...now, ...follow, rest.at(-1)!];
    }
    now[0]!.classList.remove('seamed');
    const top = (...lead: HTMLElement[]) => topRow(bigFace(p, w, 96), [...lead, ...now]);
    if (this.tab === 'needs') {
      const rows = this.needs.rows(w);
      return [top(this.needs.mood), ...rows];
    }
    if (this.tab === 'memories') return [top(), ...memoryRows(p, w), ...this.ledger()];
    if (this.tab === 'skills') return [top(), ...skillsRows(p, w)];
    if (this.tab === 'work') return [top(), ...this.sources.work(p, w)];
    const rows = healthBody(p, w?.health, {
      lines,
      ...(hurt && { hurt }),
      ...(sicken && { sicken }),
    });
    this.blood = rows.find((r) => r.dataset['testid'] === 'blood');
    return [top(healthState(w?.health)), ...rows];
  }
}
