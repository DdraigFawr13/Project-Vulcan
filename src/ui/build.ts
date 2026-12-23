// The Build sheet (P3.7): what the colony needs built. The player sets how much it wants houses
// (the Work sheet's 1 to 4 stepper) and may send the current plan back once; the colony chooses
// where a house goes, how big and why (V-049), so nothing here picks a tile or a person. Levers
// apply at once while paused and show as sent until the snapshot carries them. Everything shown
// comes from the worker's `BuildView` (GAME-02).
import { content } from '../content/index.ts';
import type { BuildRow, BuildView } from '../worker/index.ts';
import { el } from './dom.ts';
import { stepper, WORDS } from './stepper.ts';
import { fieldLine, laidAll, laidWords, planLine, wayLine, type BuildKind } from './buildlines.ts';
import { defenceRows } from './defencerows.ts';
import { underRow } from './feltrows.ts';
import { workRows } from './workrow.ts';

type SiteKind = 'pasture' | 'tavern' | 'school' | 'hall';

export interface BuildActions {
  setBuild(kind: BuildKind, level: number): void;
  sendBack(kind: BuildKind | 'burial', id: number): void;
  /** The great work's site sent back once, and Show the site (6U Slice 8). */
  sendBackWork(id: number): void;
  focus(x: number, y: number): void;
  /** The sheet changed on its own (a lever sent): draw it again. */
  refresh(): void;
}

export class BuildSheet {
  /** Levels sent and not yet seen in a snapshot, by kind. */
  private readonly levels = new Map<BuildKind, number>();
  /** The site rows (pasture, tavern) whose plan is being sent back. */
  private readonly backSites = new Set<BuildKind>();
  private backSmithy = false;
  private backBurial = false;
  private backWork = false;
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
      [...this.backSites],
      [...this.back],
      [...this.backFields],
    ]);
  }

  /** A kind's priority row: the Work sheet's own stepper, sent as `setBuild`; `level` is the
   * snapshot's, shown until a level sent for the kind arrives. */
  private levelRow(kind: BuildKind, name: string, level: number): HTMLElement {
    const shown = this.levels.get(kind) ?? level;
    const row = el('div', { class: 'prio', 'data-testid': `build-${kind}s` });
    row.append(
      el('span', { class: 'job' }, name),
      stepper(shown, WORDS[shown - 1] ?? '', name, (next) => {
        this.levels.set(kind, next);
        this.actions.setBuild(kind, next);
        this.actions.refresh();
      }),
    );
    return row;
  }

  /** The great work first (6U Slice 8), once the moot has chosen one. */
  private workRows(view: BuildView): HTMLElement[] {
    const w = view.work;
    if (!w) return [];
    return workRows(w, {
      level: this.levelRow('work', content.works.row.name, w.want.level),
      sending: this.backWork,
      sendBack: (id) => {
        this.backWork = true;
        this.actions.sendBackWork(id);
        this.actions.refresh();
      },
      focus: (x, y) => this.actions.focus(x, y),
    });
  }

  /** The Fields row, the need in tiles of crops and each field with its reason. */
  private fieldRows(view: BuildView): HTMLElement[] {
    const rows: HTMLElement[] = [
      this.levelRow('field', 'Fields', view.fieldWant.level),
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
        const button = el(
          'button',
          { type: 'button', 'data-testid': 'send-back-field' },
          sending ? 'Sending back…' : 'Send back',
        );
        button.disabled = sending;
        button.addEventListener('click', () => {
          this.backFields.add(f.id);
          this.actions.sendBack('field', f.id);
          this.actions.refresh();
        });
        const row = el('div', { class: 'row' });
        row.append(button);
        rows.push(row);
      } else if (f.sent) rows.push(el('p', { class: 'muted' }, 'sent back once'));
    }
    if (!view.fields.length && !view.noField)
      rows.push(el('p', { class: 'muted' }, 'No field is planned.'));
    return rows;
  }

  rows(view: BuildView): HTMLElement[] {
    const houses = this.levelRow('house', 'Houses', view.want.level);
    const homes = view.houses.filter((h) => !h.inn);
    const open = homes.filter((h) => h.state === 'plan');
    const rows: HTMLElement[] = [
      el(
        'p',
        { class: 'aside' },
        'What the colony needs built. Colonists choose where it goes and how big, and say why.',
      ),
      ...this.workRows(view),
      ...this.fieldRows(view),
      ...(view.pasture
        ? this.siteRows(
            'pasture',
            content.flock.pasture.name,
            view.pasture.want.level,
            view.pasture,
          )
        : []),
      ...(view.pasture ? underRow(view, 'pasture') : []),
      houses,
      el('p', { 'data-testid': 'build-need' }, `Need: ${view.need}.`),
      // Homes of their own (P5.14): whose want the plans meet, and who comes next.
      ...(view.homes
        ? [el('p', { 'data-testid': 'build-homes' }, `Homes: ${view.homes.need}`)]
        : []),
    ];
    if (view.noGround)
      rows.push(
        el('p', { class: 'problem', role: 'alert' }, 'No ground near the green fits a house'),
      );
    if (!open.length && !view.noGround)
      rows.push(el('p', { class: 'muted' }, 'None planned yet. People house themselves in time.'));
    for (const h of open) rows.push(...this.plan(h));
    for (const h of homes.filter((h) => h.state === 'built')) {
      rows.push(planLine(h));
    }
    if (view.homes?.next) rows.push(el('p', { class: 'aside' }, view.homes.next));
    if (view.homes) rows.push(el('p', { class: 'aside' }, view.homes.note));
    rows.push(...underRow(view, 'house'));
    if (view.smithy) rows.push(...this.smithyRows(view.smithy));
    if (view.burial) rows.push(...this.burialRows(view.burial));
    rows.push(...this.hallRows(view), ...this.roadRows(view.roads), ...underRow(view, 'road'));
    rows.push(...this.laneRows(view), ...this.marketRows(view), ...this.defence(view.defence));
    rows.push(
      el(
        'p',
        { class: 'aside' },
        'A plan can be sent back once; colonists then choose another site.',
      ),
    );
    return rows;
  }

  /** The Defences row (P8 Slice 3 part 2). */
  private defence(view: BuildView['defence']): HTMLElement[] {
    const level = this.levelRow('defence', content.fight.defence.row.name, view.want.level);
    return defenceRows(view, level, (x, y) => this.actions.focus(x, y));
  }

  /** The Roads row (P5.10): its level, the most worn way not yet laid, the stone a stretch
   * takes, the stretch being laid with why, the High Street (6D) and the latest laid. No Send
   * back: a road only follows feet (Morgan, 2026-10-25). No tile (V-041). */
  private roadRows(view: BuildView['roads']): HTMLElement[] {
    const rows = [this.levelRow('road', 'Roads', view.want.level)];
    const need = view.worn ? `Most worn way not yet laid: ${view.worn}. ` : '';
    rows.push(el('p', { 'data-testid': 'build-road-need' }, `${need}${view.stone}`));
    const roads = view.roads.filter((r) => !r.kind);
    for (const r of roads.filter((r) => r.state === 'plan'))
      rows.push(
        wayLine('Road', r, `Laying, ${r.done} of ${r.tiles} tiles.`),
        el('p', { class: 'aside' }, `Why here: ${r.why}.`),
      );
    for (const r of view.roads.filter((r) => r.kind === 'high'))
      rows.push(wayLine('High Street', r, laidWords(r), r.line));
    const laid = roads.filter((r) => r.state === 'built');
    for (const r of laid.slice(-2)) rows.push(wayLine('Road', r, 'Laid.'));
    if (laid.length > 2) rows.push(el('p', { class: 'muted' }, laidAll(laid, 'stretches')));
    if (!view.roads.length) rows.push(el('p', { class: 'muted' }, 'No road is planned.'));
    return rows;
  }

  /** The Lanes row (6D Slice 4), from the first lane planned: its level, the stone a lane takes
   * and each lane with the line that planned it. No Send back (Slice 1 answer). */
  private laneRows(view: BuildView): HTMLElement[] {
    if (!view.lanes) return [];
    const rows = [
      this.levelRow('lane', content.town.lane.name, view.lanes.want.level),
      el('p', { 'data-testid': 'build-lane-need' }, view.lanes.stone),
    ];
    const lanes = view.roads.roads.filter((r) => r.kind === 'lane');
    const laid = lanes.filter((r) => r.state === 'built');
    for (const r of [...lanes.filter((r) => r.state !== 'built'), ...laid.slice(-2)])
      rows.push(wayLine('Lane', r, laidWords(r), r.line));
    if (laid.length > 2) rows.push(el('p', { class: 'muted' }, laidAll(laid, 'lanes')));
    return rows;
  }

  /** A sited work's row (the Pasture row while wild sheep or goats live in the valley or a
   * pasture is planned; the Tavern row, 6B): its level, the need, and the plan with why the
   * colony sited it there and Send back while nothing is built. No tile, no person (V-041). */
  private siteRows(
    kind: SiteKind,
    name: string,
    shown: number,
    view: NonNullable<BuildView['pasture']>,
  ): HTMLElement[] {
    const rows = [
      this.levelRow(kind, name, shown),
      el('p', { 'data-testid': `build-${kind}-need` }, `Need: ${view.need}.`),
    ];
    const plan = view.plan;
    if (!plan) return rows;
    const line = el('p', { 'data-testid': `build-${kind}` });
    line.append(el('b', {}, name), `, ${plan.words}`);
    rows.push(line, el('p', { class: 'aside' }, `Why here: ${plan.why}.`));
    if (plan.back) {
      const sending = this.backSites.has(kind);
      const button = el(
        'button',
        { type: 'button', 'data-testid': `send-back-${kind}` },
        sending ? 'Sending back…' : 'Send back',
      );
      button.disabled = sending;
      button.addEventListener('click', () => {
        this.backSites.add(kind);
        // The tavern and the schoolroom are house plans: they go back as one.
        this.actions.sendBack(kind === 'pasture' ? kind : 'house', plan.id);
        this.actions.refresh();
      });
      rows.push(el('div', { class: 'row' }, button));
    } else if (plan.sent) rows.push(el('p', { class: 'muted' }, 'sent back once'));
    return rows;
  }

  /** The Smithy row (it appears with the first ingot in the store): its level, and the plan with
   * why the colony put it there and Send back while nothing is built. No tile, no person. */
  private smithyRows(view: NonNullable<BuildView['smithy']>): HTMLElement[] {
    const rows = [this.levelRow('smithy', 'Smithy', view.want.level)];
    const plan = view.plan;
    if (!plan) return [...rows, el('p', { class: 'muted' }, 'No smithy is planned.')];
    const line = el('p', { 'data-testid': 'build-smithy' });
    line.append(
      el('b', {}, 'Smithy'),
      `, ${plan.state === 'built' ? 'built' : 'planned'} ${plan.where}. Why here: ${plan.why}.`,
    );
    rows.push(line);
    if (plan.back) {
      const button = el(
        'button',
        { type: 'button', 'data-testid': 'send-back-smithy' },
        this.backSmithy ? 'Sending back…' : 'Send back',
      );
      button.disabled = this.backSmithy;
      button.addEventListener('click', () => {
        this.backSmithy = true;
        this.actions.sendBack('smithy', plan.id);
        this.actions.refresh();
      });
      const row = el('div', { class: 'row' });
      row.append(button);
      rows.push(row);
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
    const rows = [line];
    if (view.back) {
      const button = el(
        'button',
        { type: 'button', 'data-testid': 'send-back-burial' },
        this.backBurial ? 'Sending back…' : 'Send back',
      );
      button.disabled = this.backBurial;
      button.addEventListener('click', () => {
        this.backBurial = true;
        this.actions.sendBack('burial', view.id);
        this.actions.refresh();
      });
      const row = el('div', { class: 'row' });
      row.append(button);
      rows.push(row);
    } else if (view.sent) rows.push(el('p', { class: 'muted' }, 'sent back once'));
    else rows.push(el('p', { class: 'muted' }, 'A grave is dug: it stays.'));
    return rows;
  }

  /** A plan's line, why the colony chose the site, and Send back (or that it was sent back). */
  private plan(h: BuildRow): HTMLElement[] {
    const out = [planLine(h), el('p', { class: 'aside' }, `Chosen: ${h.why}.`)];
    if (h.back) {
      const sending = this.back.has(h.id);
      const button = el(
        'button',
        { type: 'button', 'data-testid': 'send-back' },
        sending ? 'Sending back…' : 'Send back',
      );
      button.disabled = sending;
      button.addEventListener('click', () => {
        this.back.add(h.id);
        this.actions.sendBack('house', h.id);
        this.actions.refresh();
      });
      const row = el('div', { class: 'row' });
      row.append(button);
      out.push(row);
    } else if (h.sent) out.push(el('p', { class: 'muted' }, 'sent back once'));
    else out.push(el('p', { class: 'muted' }, 'Building has begun: it stays.'));
    return out;
  }

  /** The Hall row (6D Slice 4, once the town is a village), the Tavern row (6B Bundle 5) and the
   * Schoolroom row (Bundle 6, V-189), the same shape. */
  private hallRows(view: BuildView): HTMLElement[] {
    const site = (kind: SiteKind, name: string, row: BuildView['tavern'] | undefined) =>
      row ? this.siteRows(kind, name, row.want.level, row) : [];
    return [
      ...site('hall', content.town.hall.name, view.hall),
      ...(view.hall ? underRow(view, 'hall') : []),
      ...site('tavern', content.tavern.build.name, view.tavern),
      ...site('school', content.teach.school.build.name, view.school),
    ];
  }

  /** The Market row (6D Slice 6's lever, from the market right): its level, what is paved, then
   * the square's stalls and cross, each with its line. */
  private marketRows(view: BuildView): HTMLElement[] {
    const m = view.market;
    if (!m) return [];
    const need = el('p', { 'data-testid': 'build-market-need' }, `Need: ${m.need}.`);
    return [this.levelRow('market', m.name, m.want.level), need, ...underRow(view, 'market')];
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
    for (const kind of ['pasture', 'tavern', 'school', 'hall'] as const)
      if (!view[kind]?.plan?.back) this.backSites.delete(kind);
    for (const id of this.backFields)
      if (!view.fields.some((f) => f.id === id && f.back)) this.backFields.delete(id);
    for (const id of this.back)
      if (!view.houses.some((h) => h.id === id && h.back)) this.back.delete(id);
  }
}
