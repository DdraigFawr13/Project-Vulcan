// A hidden tab pauses, so no game time passes unseen, and resumes at its speed when shown again.
import type { Speed, ToWorker } from '../worker/index.ts';
import type { SpeedState } from './speed.ts';

export class HiddenTab {
  /** The speed to go back to, while the tab is hidden. */
  private was: Speed | undefined;
  private readonly pace: SpeedState;
  private readonly send: (message: ToWorker) => void;
  private readonly autosave: () => void;
  private readonly running: () => boolean;

  constructor(
    pace: SpeedState,
    send: (message: ToWorker) => void,
    autosave: () => void,
    running: () => boolean,
  ) {
    this.pace = pace;
    this.send = send;
    this.autosave = autosave;
    this.running = running;
  }

  /** The page's visibility changed. */
  changed = (): void => {
    if (document.hidden && this.was === undefined) {
      // The standby copies are written as they come; ask for a fresh autosave too, which lands if
      // the tab is only switched away.
      this.autosave();
      this.was = this.pace.speed;
      if (this.pace.speed !== 0 || this.pace.skipping) this.send({ type: 'setSpeed', speed: 0 });
    } else if (!document.hidden && this.was !== undefined) {
      if (this.running() && this.was !== 0) this.send({ type: 'setSpeed', speed: this.was });
      this.was = undefined;
    }
  };

  /** A loaded world starts paused, even if the tab was hidden while it loaded. */
  loaded(): void {
    if (this.was !== undefined) this.was = 0;
  }
}
