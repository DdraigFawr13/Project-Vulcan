// How much of the view the bar at the top and the band at the bottom cover: the camera keeps the
// map clear of both, and the sheets and map buttons sit clear of them (`--bar-h`, `--foot-h`).
import type { Renderer } from '../render/index.ts';

export function keepClear(renderer: Renderer, hud: HTMLElement, bar: HTMLElement): void {
  const foot = hud.querySelector<HTMLElement>('.lower')!;
  const seen = new ResizeObserver(() => {
    renderer.setInsets(bar.offsetHeight, foot.offsetHeight);
    hud.style.setProperty('--bar-h', `${bar.offsetHeight}px`);
    hud.style.setProperty('--foot-h', `${foot.offsetHeight}px`);
  });
  seen.observe(bar);
  seen.observe(foot);
}
