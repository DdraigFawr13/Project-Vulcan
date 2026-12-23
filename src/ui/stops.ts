// What stops play (Phase 6T, V-191): a thread per stop kind (content `stops`) with a bead for
// Pause, Slow, Note and Quiet (V-391). The choice is kept on this device (`localStorage`), so it holds for every game, and goes to
// the worker as a setting of the clock, never a game command (V-041). Pause stops the game, Slow
// drops it to 1× and leaves it there, Note only adds the line to the alerts, Quiet leaves it in the
// ledger and chronicle with no alert.
import { content } from '../content/index.ts';
import type { StopAct, StopSettings } from '../worker/index.ts';
import { el } from './dom.ts';
import type { Panel } from './panel.ts';
import { thread, threadTop, type Stop } from './thread.ts';

const KEY = 'vulcan.stops';
const ACTS: readonly [StopAct, string][] = [
  ['pause', 'Pause'],
  ['slow', 'Slow'],
  ['note', 'Note'],
  ['quiet', 'Quiet'],
];

const SAID =
  'Pause stops the game. Slow drops it to 1× and leaves it there. Note puts the line in the alerts. Quiet keeps it in the ledger and the chronicle.';
const JUMPS =
  'Next event stops for Pause or Slow; a month, a season or a year stops early only for Pause.';

/** One setting: its name and what it covers, and its thread. */
export function stopRow(
  id: string,
  name: string,
  hint: string,
  beads: readonly Stop[],
  on: number,
  pick: (bead: number) => void,
): HTMLElement {
  const row = el('div', { class: 'trow stoprow', 'data-testid': id });
  const words = el('div', { class: 'tname' }, el('b', {}, name));
  if (hint) words.append(el('small', {}, hint));
  row.append(words, thread(name, beads, on, pick));
  return row;
}

/** The settings in force on this device: the content defaults with the player's choices. */
function load(): Record<string, StopAct> {
  const all = Object.fromEntries(content.stops.map((s) => [s.id, s.default as StopAct]));
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>;
    for (const s of content.stops) {
      const v = kept[s.id];
      if (ACTS.some(([a]) => a === v)) all[s.id] = v as StopAct;
    }
  } catch {
    // storage blocked or the kept value spoilt: the defaults stand
  }
  return all;
}

export class Stops {
  private settings = load();
  private readonly panel: Panel;
  private readonly changed: (stops: StopSettings, pauseWords: string[]) => void;
  /** Rows under the kinds: the recap switches (V-191); `again` draws the page again. */
  more: (again: (bead?: string) => void) => HTMLElement[] = () => [];

  /** `changed` is told the settings, and the kinds set to Pause in words (for the jump tray's
   * note), at once and after each change. */
  constructor(panel: Panel, changed: (stops: StopSettings, pauseWords: string[]) => void) {
    this.panel = panel;
    this.changed = changed;
    this.tell();
  }

  private tell(): void {
    const pause = content.stops.filter((s) => this.settings[s.id] === 'pause').map((s) => s.name);
    this.changed(this.settings, pause);
  }

  /** Draws the page; `at` is the bead just set, which keeps the keyboard's focus. */
  show(at?: string): void {
    const again = (bead?: string) => this.show(bead);
    const rows = content.stops.map((s) => {
      const beads = ACTS.map(([act, name]) => ({ name, test: `stop-${s.id}-${act}` }));
      const on = ACTS.findIndex(([act]) => act === this.settings[s.id]);
      return stopRow(`stop-${s.id}`, s.name, s.hint, beads, on, (bead) => {
        this.set(s.id, ACTS[bead]![0]);
        again(beads[bead]!.test);
      });
    });
    const heads = ACTS.map(([, name]) => name.toLowerCase());
    this.panel.showView(
      'stops',
      'What stops play',
      [threadTop('', heads), ...rows, el('p', { class: 'aside' }, JUMPS), ...this.more(again)],
      { sub: SAID },
    );
    if (at) document.querySelector<HTMLElement>(`[data-testid="${at}"]`)?.focus();
  }

  private set(kind: string, act: StopAct): void {
    this.settings = { ...this.settings, [kind]: act };
    try {
      localStorage.setItem(KEY, JSON.stringify(this.settings));
    } catch {
      // storage blocked: the choice holds for this game only
    }
    this.tell();
  }
}
