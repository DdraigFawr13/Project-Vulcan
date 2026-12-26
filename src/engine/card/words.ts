// A card's templates filled (Phase 8P Slice 2, V-392).
export type Fields = Record<string, string>;

export const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** `{key}` filled from `fields`; a key starting with a capital fills its field capitalised. */
export const fillCard = (text: string, fields: Fields): string =>
  text.replace(/\{(\w+)\}/g, (_, key: string) => {
    const v = fields[key] ?? fields[key.charAt(0).toLowerCase() + key.slice(1)] ?? '';
    return key.charAt(0) === key.charAt(0).toUpperCase() ? cap(v) : v;
  });
