// Finding people on the map (Morgan, 2026-10-25): a figure in the band moves the camera to that
// person, on their level; the person whose sheet is open wears a ring on the map. The view only: nothing here selects,
// orders or moves anyone (V-015, V-041).
import type { Renderer } from '../render/index.ts';
import type { PersonView } from '../worker/index.ts';
import { el } from './dom.ts';
import type { Panel } from './panel.ts';
import type { SheetDeps } from './sheets.ts';

export function finding(
  renderer: Renderer,
  panel: Panel,
  level: (z: number) => void,
): Pick<SheetDeps, 'find' | 'follow' | 'focus' | 'showOn'> {
  const find = (id: number): void => {
    const at = renderer.placeOf(id);
    if (!at) return;
    level(at.z);
    renderer.focus(at.x, at.y, panel.below());
    renderer.follow(id, true);
  };
  return {
    find,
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
