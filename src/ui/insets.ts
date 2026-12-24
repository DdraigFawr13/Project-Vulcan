// How much of the view the bar at the top and the band at the bottom cover: the camera keeps the
// map clear of both, and the sheets and map buttons sit clear of them (`--bar-h`, `--foot-h`).
import type { Renderer } from '../render/index.ts';

export function keepClear(renderer: Renderer, hud: HTMLElement, bar: HTMLElement): void {
  const foot = hud.querySelector<HTMLElement>('.lower')!;
  const seen = new ResizeObserver(() => {
    // The band is whole cloth: across the full view, nothing under it needs drawing.
    const shut = foot.offsetWidth >= hud.offsetWidth ? foot.offsetHeight : 0;
    renderer.setInsets(bar.offsetHeight, foot.offsetHeight, shut);
    hud.style.setProperty('--bar-h', `${bar.offsetHeight}px`);
    hud.style.setProperty('--foot-h', `${foot.offsetHeight}px`);
  });
  seen.observe(bar);
  seen.observe(foot);
}
