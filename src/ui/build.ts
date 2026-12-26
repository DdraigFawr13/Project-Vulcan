// The Building page of Stores (P3.7, 8U Slice 4): what the colony needs built, a row and a thread for
// each kind, its plans under its name. The player sets what comes first and may send the current plan back once; the colony chooses
// where a house goes, how big and why (V-049), so nothing here picks a tile or a person. Levers
// apply at once while paused and show as sent until the snapshot carries them. Everything shown
// comes from the worker's `BuildView` (GAME-02).
import { content } from '../content/index.ts';
import type { BuildRow, BuildView } from '../worker/index.ts';
import { el } from './dom.ts';
import { WORDS } from './stepper.ts';
import { foldName } from './stock.ts';
import { thread, threadTop } from './thread.ts';
import { backRow, fieldLine, planLine, type BuildKind } from './buildlines.ts';
import {
  defenceNow,
  feltOr,
  fieldsNow,
  housesNow,
  NO_GROUND,
  stands,
  waysNow,
  workNow,
  type Standing,
} from './buildnow.ts';
import { caveRows } from './caverows.ts';
import { defenceRows } from './defencerows.ts';
import { underRow } from './feltrows.ts';
import { lanePlans, roadPlans } from './waylines.ts';
import { workRows } from './workrow.ts';

type SiteKind = 'pasture' | 'tavern' | 'school' | 'hall';

export interface BuildActions {
  setBuild(kind: BuildKind, level: number): void;
  sendBack(kind: BuildKind | 'burial', id: number): void;
  /** The great work's site sent back once, and Show the site (6U Slice 8). */
  sendBackWork(id: number): void;
  /** The miners' order for the caves (P8 Slice 7). */
  setCaves(order: string): void;
  focus(x: number, y: number): void;
  /** The sheet changed on its own (a lever sent): draw it again. */
  refresh(): void;
}

const NONE_YET = 'None planned yet. People house themselves in time.';

export class BuildSheet {
  /** Levels sent and not yet seen in a snapshot, by kind. */
  private readonly levels = new Map<BuildKind, number>();
  /** The site rows (pasture, tavern) whose plan is being sent back. */
  private readonly backSites = new Set<BuildKind>();
  /** The rows whose plans are unfolded. */
  private readonly open = new Set<string>();
  private backSmithy = false;
  private backBurial = false;
  private backWork = false;
  /** The Caves order sent and not yet seen in a snapshot. */
  private caves: string | undefined;
  private readonly back = new Set<number>();
  private readonly backFields = new Set<number>();
  private readonly actions: BuildActions;
  constructor(actions: BuildActions) {
    this.actions = actions;
  }

  /** A key for what the sheet shows, so it is redrawn only when that changes. */
  key(view: BuildView): string {
    this.settle(view);
    return JSON.stringify([
      view,
      [...this.levels],
      this.backSmithy,
      this.backBurial,
      this.backWork,
      this.caves,
      [...this.backSites],
      [...this.back],
      [...this.backFields],
    ]);
  }

  /** A kind's thread, first to last, sent as `setBuild`; `level` is the snapshot's, shown until a
   * level sent for the kind arrives. */
  private lever(kind: BuildKind, name: string, level: number): HTMLElement {
    const shown = this.levels.get(kind) ?? level;
    const stops = WORDS.map((w) => ({ name: `${name}: ${w}` }));
    return thread(name, stops, shown - 1, (i) => {
      this.levels.set(kind, i + 1);
      this.actions.setBuild(kind, i + 1);
      this.actions.refresh();
    });
  }

  /** One kind's row: its name with how it stands in a line (ember where it needs a look) and its
   * thread, if it has a lever; the name unfolds its plans. */
  private row(
    kind: BuildKind | 'burial',
    name: string,
    level: number | undefined,
    plans: readonly HTMLElement[],
    now: Standing,
  ): HTMLElement {
    const row = el('div', { class: 'trow', 'data-testid': `build-${kind}s` });
    const more = el('div', { class: 'tmore' });
    more.append(...plans);
    const fold = foldName(name, this.open, kind, more);
    fold.append(el('small', now.look ? { class: 'look' } : {}, now.say));
    row.append(fold);
    if (level !== undefined && kind !== 'burial') row.append(this.lever(kind, name, level));
    row.append(more);
    return row;
  }

  /** The great work first (6U Slice 8), once the moot has chosen one. */
  private workRows(view: BuildView): HTMLElement[] {
    const w = view.work;
    if (!w) return [];
    const plans = workRows(w, {
      sending: this.backWork,
      sendBack: (id) => {
        this.backWork = true;
        this.actions.sendBackWork(id);
        this.actions.refresh();
      },
      focus: (x, y) => this.actions.focus(x, y),
    });
    return [this.row('work', content.works.row.name, w.want.level, plans, workNow(w))];
  }

  /** The Fields row: the need in tiles of crops and each field with its reason. */
  private fieldRows(view: BuildView): HTMLElement[] {
    const rows: HTMLElement[] = [
      el('p', { 'data-testid': 'build-field-need' }, `Need: ${view.fieldNeed}.`),
    ];
    if (view.noField)
      rows.push(
        el(
          'p',
          { class: 'problem', role: 'alert' },
          'No good soil outside the town ring fits a field',
        ),
      );
    for (const f of view.fields) {
      rows.push(fieldLine(f));
      if (f.state !== 'plan') continue;
      rows.push(el('p', { class: 'aside' }, `Why here: ${f.why}.`));
      if (f.back) {
        const sending = this.backFields.has(f.id);
        rows.push(
          backRow('send-back-field', sending, () => {
            this.backFields.add(f.id);
            this.actions.sendBack('field', f.id);
            this.actions.refresh();
          }),
        );
      } else if (f.sent) rows.push(el('p', { class: 'muted' }, 'sent back once'));
    }
    if (!view.fields.length && !view.noField)
      rows.push(el('p', { class: 'muted' }, 'No field is planned.'));
    return [this.row('field', 'Fields', view.fieldWant.level, rows, fieldsNow(view))];
  }

  rows(view: BuildView): HTMLElement[] {
    return [
      threadTop('What to build first', WORDS),
      ...this.workRows(view),
      ...this.fieldRows(view),
      ...this.siteRows('pasture', content.flock.pasture.name, view.pasture, view),
      ...this.houseRows(view),
      ...(view.smithy ? this.smithyRows(view.smithy) : []),
      ...(view.burial ? this.burialRows(view.burial) : []),
      // The hall (6D Slice 4, once the town is a village), the tavern (6B Bundle 5) and the
      // schoolroom (Bundle 6, V-189).
      ...this.siteRows('hall', content.town.hall.name, view.hall, view),
      ...this.siteRows('tavern', content.tavern.build.name, view.tavern, view),
      ...this.siteRows('school', content.teach.school.build.name, view.school, view),
      ...this.wayRows(view),
      ...this.marketRows(view),
      this.defence(view.defence),
      ...caveRows(view.caves, this.open, this.caves, (id) => {
        this.caves = id;
        this.actions.setCaves(id);
        this.actions.refresh();
      }),
      el(
        'p',
        { class: 'aside' },
        'Tap a name for its plans. Colonists choose where it goes and how big, and say why. A plan can be sent back once; they then choose another site.',
      ),
    ];
  }

  /** The Houses row: the need, whose want of a home the plans meet and who comes next (P5.14), each
   * plan with why, then the homes that stand. */
  private houseRows(view: BuildView): HTMLElement[] {
    const homes = view.houses.filter((h) => !h.inn);
    const open = homes.filter((h) => h.state === 'plan');
    const rows: HTMLElement[] = [
      el('p', { 'data-testid': 'build-need' }, `Beds: ${view.need}.`),
      ...(view.homes
        ? [el('p', { 'data-testid': 'build-homes' }, `Homes: ${view.homes.need}`)]
        : []),
    ];
    if (view.noGround) rows.push(el('p', { class: 'problem', role: 'alert' }, NO_GROUND));
    if (!open.length && !view.noGround)
      rows.push(el('p', { class: 'muted' }, homes.length ? 'No more planned now.' : NONE_YET));
    for (const h of open) rows.push(...this.plan(h));
    rows.push(...homes.filter((h) => h.state === 'built').map(planLine));
    if (view.homes?.next) rows.push(el('p', { class: 'aside' }, view.homes.next));
    if (view.homes) rows.push(el('p', { class: 'aside' }, view.homes.note));
    rows.push(...underRow(view, 'house'));
    return [this.row('house', 'Houses', view.want.level, rows, housesNow(view, open.length))];
  }

  /** The Defences row (P8 Slice 3 part 2). */
  private defence(view: BuildView['defence']): HTMLElement {
    const plans = defenceRows(view, (x, y) => this.actions.focus(x, y));
    const { name } = content.fight.defence.row;
    return this.row('defence', name, view.want.level, plans, defenceNow(view));
  }

  /** The Roads row and, from the first lane planned, the Lanes row (6D Slice 4). */
  private wayRows(view: BuildView): HTMLElement[] {
    const { roads, lanes } = view;
    const laid = waysNow(roads.roads.filter((r) => !r.kind));
    const now = feltOr(view, 'road', laid);
    const rows = [this.row('road', 'Roads', roads.want.level, roadPlans(view), now)];
    if (!lanes) return rows;
    const say = waysNow(roads.roads.filter((r) => r.kind === 'lane'));
    const { name } = content.town.lane;
    return [...rows, this.row('lane', name, lanes.want.level, lanePlans(view, lanes), { say })];
  }

  /** A sited work's row (the Pasture row while wild sheep or goats live in the valley or a
   * pasture is planned; the Tavern row, 6B): its level, the need, and the plan with why the
   * colony sited it there and Send back while nothing is built. No tile, no person (V-041). */
  private siteRows(
    kind: SiteKind,
    name: string,
    view: BuildView['pasture'],
    all: BuildView,
  ): HTMLElement[] {
    if (!view) return [];
    const rows = [
      el('p', { 'data-testid': `build-${kind}-need` }, `Need: ${view.need}.`),
      ...this.sitePlan(kind, name, view.plan),
      ...underRow(all, kind),
    ];
    const now = feltOr(all, kind, view.plan?.words ?? view.need.split('. ')[0]!);
    return [this.row(kind, name, view.want.level, rows, now)];
  }

  /** A sited work's plan: where and why, and Send back while nothing of it is built. */
  private sitePlan(
    kind: SiteKind,
    name: string,
    plan: NonNullable<BuildView['pasture']>['plan'],
  ): HTMLElement[] {
    if (!plan) return [];
    const rows: HTMLElement[] = [];
    const line = el('p', { 'data-testid': `build-${kind}` });
    line.append(el('b', {}, name), `, ${plan.words}`);
    rows.push(line, el('p', { class: 'aside' }, `Why here: ${plan.why}.`));
    if (plan.back) {
      const sending = this.backSites.has(kind);
      rows.push(
        backRow(`send-back-${kind}`, sending, () => {
          this.backSites.add(kind);
          // The tavern and the schoolroom are house plans: they go back as one.
          this.actions.sendBack(kind === 'pasture' ? kind : 'house', plan.id);
          this.actions.refresh();
        }),
      );
    } else if (plan.sent) rows.push(el('p', { class: 'muted' }, 'sent back once'));
    return rows;
  }

  /** The Smithy row (it appears with the first ingot in the store): its level, and the plan with
   * why the colony put it there and Send back while nothing is built. No tile, no person. */
  private smithyRows(view: NonNullable<BuildView['smithy']>): HTMLElement[] {
    const now = {
      say: view.plan ? `${stands(view.plan.state)} ${view.plan.where}` : 'none planned',
    };
    return [this.row('smithy', 'Smithy', view.want.level, this.smithyPlan(view.plan), now)];
  }

  private smithyPlan(plan: NonNullable<BuildView['smithy']>['plan']): HTMLElement[] {
    if (!plan) return [el('p', { class: 'muted' }, 'No smithy is planned.')];
    const rows: HTMLElement[] = [];
    const line = el('p', { 'data-testid': 'build-smithy' });
    line.append(
      el('b', {}, 'Smithy'),
      `, ${stands(plan.state)} ${plan.where}. Why here: ${plan.why}.`,
    );
    rows.push(line);
    if (plan.back) {
      rows.push(
        backRow('send-back-smithy', this.backSmithy, () => {
          this.backSmithy = true;
          this.actions.sendBack('smithy', plan.id);
          this.actions.refresh();
        }),
      );
    } else if (plan.sent) rows.push(el('p', { class: 'muted' }, 'sent back once'));
    else if (plan.state === 'plan')
      rows.push(el('p', { class: 'muted' }, 'Building has begun: it stays.'));
    return rows;
  }

  /** The burial ground (V-041): the colony sites it and digs the graves; the one lever is Send
   * back, once, until the first grave is dug. No tile, no person. */
  private burialRows(view: NonNullable<BuildView['burial']>): HTMLElement[] {
    const line = el('p', { 'data-testid': 'build-burial' });
    line.append(
      el('b', {}, 'Burial ground'),
      `, ${view.w} by ${view.h} tiles, ${view.dir} of the green. Why here: ${view.why}.`,
    );
    const rows: HTMLElement[] = [line];
    if (view.back) {
      rows.push(
        backRow('send-back-burial', this.backBurial, () => {
          this.backBurial = true;
          this.actions.sendBack('burial', view.id);
          this.actions.refresh();
        }),
      );
    } else if (view.sent) rows.push(el('p', { class: 'muted' }, 'sent back once'));
    else rows.push(el('p', { class: 'muted' }, 'A grave is dug: it stays.'));
    const say = `${view.w} by ${view.h} tiles, ${view.dir} of the green`;
    return [this.row('burial', 'Burial ground', undefined, rows, { say })];
  }

  /** A plan's line, why the colony chose the site, and Send back (or that it was sent back). */
  private plan(h: BuildRow): HTMLElement[] {
    const out = [planLine(h), el('p', { class: 'aside' }, `Chosen: ${h.why}.`)];
    if (h.back) {
      const sending = this.back.has(h.id);
      out.push(
        backRow('send-back', sending, () => {
          this.back.add(h.id);
          this.actions.sendBack('house', h.id);
          this.actions.refresh();
        }),
      );
    } else if (h.sent) out.push(el('p', { class: 'muted' }, 'sent back once'));
    else out.push(el('p', { class: 'muted' }, 'Building has begun: it stays.'));
    return out;
  }

  /** The Market row (6D Slice 6's lever, from the market right): its level, what is paved, then
   * the square's stalls and cross, each with its line. */
  private marketRows(view: BuildView): HTMLElement[] {
    const m = view.market;
    if (!m) return [];
    const need = el('p', { 'data-testid': 'build-market-need' }, `Need: ${m.need}.`);
    const now = feltOr(view, 'market', m.need);
    return [this.row('market', m.name, m.want.level, [need, ...underRow(view, 'market')], now)];
  }

  /** Drops levers the snapshot now shows. */
  settle(view: BuildView): void {
    const shown: Record<BuildKind, number | undefined> = {
      ...{ house: view.want.level, field: view.fieldWant.level, road: view.roads.want.level },
      ...{ smithy: view.smithy?.want.level, pasture: view.pasture?.want.level },
      ...{ tavern: view.tavern.want.level, school: view.school.want.level },
      ...{ hall: view.hall?.want.level, lane: view.lanes?.want.level },
      ...{ market: view.market?.want.level, work: view.work?.want.level },
      defence: view.defence.want.level,
    };
    for (const [kind, level] of this.levels) if (shown[kind] === level) this.levels.delete(kind);
    if (!view.smithy?.plan?.back) this.backSmithy = false;
    if (!view.burial?.back) this.backBurial = false;
    if (!view.work?.back) this.backWork = false;
    if (view.caves?.order === this.caves) this.caves = undefined;
    for (const kind of ['pasture', 'tavern', 'school', 'hall'] as const)
      if (!view[kind]?.plan?.back) this.backSites.delete(kind);
    for (const id of this.backFields)
      if (!view.fields.some((f) => f.id === id && f.back)) this.backFields.delete(id);
    for (const id of this.back)
      if (!view.houses.some((h) => h.id === id && h.back)) this.back.delete(id);
  }
}
