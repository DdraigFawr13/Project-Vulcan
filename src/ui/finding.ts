// Finding people on the map (Morgan, 2026-10-25): a figure in the band moves the camera to that
// person, on their level; the person whose sheet is open wears a ring on the map. The view only: nothing here selects,
// orders or moves anyone (V-015, V-041).
import type { Renderer, Tapped } from '../render/index.ts';
import type { PersonView } from '../worker/index.ts';
import { el } from './dom.ts';
import type { Panel } from './panel.ts';
import type { SheetDeps } from './sheets.ts';

export function finding(
  renderer: Renderer,
  panel: Panel,
  level: (z: number) => void,
): Pick<SheetDeps, 'find' | 'follow' | 'focus' | 'showOn'> & {
  /** Whom a decision card is about: found over the card and ringed. With none, or one not on the
   * map, the ring goes back to `open`, whose page is open, if any. A dragon is found, not ringed. */
  about(id: number | undefined, below: number | undefined, open: number | undefined): void;
} {
  const find = (id: number, below = panel.below()): void => {
    const at = renderer.placeOf(id);
    if (!at) return;
    level(at.z);
    renderer.focus(at.x, at.y, below);
    renderer.follow(id, true);
  };
  return {
    find: (id) => find(id),
    about: (id, below, open) => {
      if (id !== undefined && renderer.placeOf(id)) return find(id, below);
      renderer.follow(open);
      const beast = id === undefined ? undefined : renderer.animalPlace(id);
      if (!beast) return;
      level(0);
      // It stands by its feet: its middle is a tile and a half up.
      renderer.focus(beast.x, beast.y - 1.5, below ?? 0);
    },
    showOn: (p: PersonView) => {
      // On a wide screen the map is in view beside the page; the buried and the taken are not on it.
      if (innerWidth > 640 || !renderer.placeOf(p.id)) return [];
      const attrs = { type: 'button', class: 'pin', 'data-testid': 'show-person' };
      const b = el('button', attrs, 'Show');
      b.addEventListener('click', () => (panel.close(), find(p.id)));
      return [b];
    },
    follow: (id, pulse) => renderer.follow(id, pulse),
    // A place on the surface, clear of a low sheet (Show the hall, 6D Slice 4); a tall page closes.
    focus: (x, y) => {
      if (panel.covers()) panel.close();
      level(0);
      renderer.focus(x, y, panel.below());
    },
  };
}

/** What a low sheet is about: outlined on the map, and its picture for the page. An item's page
 * has a picture alone; the tile it was opened from keeps its outline. */
export function tapped(
  renderer: Renderer,
  of: Tapped | { frame: string } | undefined,
): HTMLElement | undefined {
  if (!of || of === 'reeve' || !('frame' in of)) renderer.mark(of);
  return of && renderer.picture(of);
}
