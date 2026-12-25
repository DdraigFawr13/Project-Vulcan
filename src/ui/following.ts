// Following someone, wired to the screens (Phase 8P Slice 6, docs/SOMEONE_TO_FOLLOW.md): the choice
// goes to the worker and the band; the two patches on a person's page; their life opening once they
// are lost; and the one time a recap suggests someone.
import type { FromWorker, PersonView, RecapView, ToWorker } from '../worker/index.ts';
import { el } from './dom.ts';
import { Follow } from './follow.ts';
import { followRows, LifePages, type LifeDeps } from './lifepage.ts';
import { they } from './person.ts';
import type { Play } from './play.ts';

export interface FollowingDeps extends LifeDeps {
  send(message: ToWorker): void;
  play(): Play;
}

export class Following {
  readonly lives: LifePages;
  private readonly follow: Follow;
  private readonly deps: FollowingDeps;
  /** The last name they went by, for the news once they have left the valley's people. */
  private name = '';
  /** They were lost since the last snapshot. */
  private lost = false;

  constructor(deps: FollowingDeps) {
    this.deps = deps;
    this.follow = new Follow((id) => {
      deps.send({ type: 'setFollow', ...(id !== undefined && { person: id }) });
      this.name = '';
      deps.play().band.setFollow(id);
      deps.play().alerts.draw();
    });
    this.lives = new LifePages(this.follow, deps);
  }

  /** Whom the news puts first: who, by name, and whether their life waits to be read. */
  get now(): { id: number; name: string; over: boolean } | undefined {
    const { id, over } = this.follow;
    if (id === undefined) return undefined;
    this.name = this.deps.person(id)?.name ?? this.name;
    return { id, name: this.name, over };
  }

  /** A valley began or loaded. */
  open(valley: string, people: readonly PersonView[]): void {
    this.lives.reset();
    this.lost = false;
    this.follow.open(valley, people);
  }

  /** Someone came, left, died or was taken. */
  people(people: readonly PersonView[]): void {
    const { over } = this.follow;
    this.follow.people(people);
    this.lost ||= !over && this.follow.over;
  }

  /** Their quiet news joins the alerts, headed by what a jump stopped for. The moment they are lost their life opens: at a death if that
   * stopped time, for one taken or gone in any case. During a jump, or with a recap open (`busy`), it
   * waits behind the news. */
  snapshot(m: Extract<FromWorker, { type: 'snapshot' }>, busy: boolean): void {
    const { alerts } = this.deps.play();
    alerts.at(m.tick);
    if (m.quiet) alerts.quiet(m.quiet);
    if (m.jumpEnd) alerts.stopped(m.jumpEnd.line?.id);
    else if (m.speed !== 0 || m.skipping) alerts.stopped(undefined);
    if (m.people) alerts.draw();
    const { lost } = this;
    this.lost = false;
    if (!lost || busy || m.skipping) return;
    const dead = this.deps.person(this.follow.id!)?.status === 'dead';
    if (!dead || m.speed === 0) this.lives.end();
  }

  /** The two patches on a person's page: Follow, and their life so far. */
  patches = (p: PersonView): HTMLElement[] => {
    const follow = this.follow.button(p);
    if (!follow.length) return [];
    const row = el('div', { class: 'duo' });
    const life = el('button', { type: 'button', 'data-testid': 'life-open' });
    life.append(`${they(p).Their} life so far`);
    life.addEventListener('click', () => this.lives.show(p.id));
    row.append(...follow, life);
    return [row];
  };

  /** On the first recap a valley shows with nobody followed: whom to follow. */
  suggest = (r: RecapView): HTMLElement[] => {
    if (!r.suggest || !this.follow.unasked) return [];
    this.follow.ask();
    const head = 'Follow someone?';
    const body =
      'The most has happened to these so far. You see their news first, and read their life when it ends.';
    const pick = (id: number) => this.follow.set(id);
    return [followRows(r.suggest, { head, body }, { person: this.deps.person, pick })];
  };
}
