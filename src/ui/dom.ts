// The one DOM helper the page's panels share.

/** A new element with attributes and its text, or one child element. */
export const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  text: string | Node = '',
): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  if (typeof text === 'string') node.textContent = text;
  else node.append(text);
  return node;
};

/** A "why?" button that opens the chain behind line `id` (the panel's click handler reads it). */
export const whyButton = (id: number | string): HTMLElement =>
  el('button', { type: 'button', class: 'why', 'data-why': String(id) }, 'why?');

/** A key and value list; a row's third entry, when given, is the line its "why?" opens. */
export function kvList(rows: readonly (readonly (string | number | undefined)[])[]): HTMLElement {
  const list = el('dl', { class: 'kv' });
  for (const [key, value, why] of rows) {
    const dd = el('dd', {}, String(value ?? ''));
    if (why) dd.append(' ', whyButton(why));
    list.append(el('dt', {}, String(key ?? '')), dd);
  }
  return list;
}
