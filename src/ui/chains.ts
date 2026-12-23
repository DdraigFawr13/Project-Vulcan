// Where a "why?" chain opens, and how an open one outlasts a page drawn again (8U Slice 5).

/** What holds the chain of the tapped "why?" `button`: its own line when it has one, else what holds
 * chains (`data-chains`), else the button's parent. */
export function chainHost(button: HTMLElement): HTMLElement {
  return (
    button.closest<HTMLElement>(`[data-line="${button.dataset['why']}"]`) ??
    button.closest<HTMLElement>('[data-chains]') ??
    button.parentElement!
  );
}

/** Runs `draw`, which draws `box` again, then hangs each chain that was open in it back under the
 * same "why?", when that is still there. */
export function keepChains(box: ParentNode, draw: () => void): void {
  const open = [...box.querySelectorAll<HTMLElement>('.chain')];
  draw();
  for (const chain of open) {
    if (box.contains(chain)) continue;
    const button = box.querySelector<HTMLElement>(`button[data-why="${chain.dataset['for']}"]`);
    if (button) chainHost(button).append(chain);
  }
}
