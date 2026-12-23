// Words in the content files that name a page by its old name (8U Slice 4). A save opens only with
// the content it was made with, so the files keep their words until something else changes them; the
// hash is taken before this, and the next change to one of these files moves its new words in.
const NOW: readonly (readonly [string, string])[] = [
  ['It is built through the Build sheet.', 'It is built under Stores, Building.'],
  ['on the Build sheet', 'under Stores, Building'],
  ['to the Build sheet', 'to Stores, Building'],
  ['the arms the Stock sheet asks for', 'the arms the Stores ask for'],
  ['as the Stock sheet asks', 'as the Stores ask'],
  ['on the Stock sheet', 'under Stores, Goods'],
];

/** Any page called by its old name: none may be left once `renamed` has read the content. */
export const OLD_NAME = /\b(Build|Stock|Work|Asks|Laws) sheet\b/;

const inText = (text: string): string =>
  OLD_NAME.test(text) ? NOW.reduce((t, [was, is]) => t.replaceAll(was, is), text) : text;

/** `value` with every old page name in its texts made the new one. */
export function renamed<T>(value: T): T {
  if (typeof value === 'string') return inText(value) as T;
  if (Array.isArray(value)) return value.map(renamed) as T;
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, renamed(v)])) as T;
}
