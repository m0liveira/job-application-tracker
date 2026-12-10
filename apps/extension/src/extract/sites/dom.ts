import { clean } from '../clean';

/** Text of the first selector that yields non-empty text (current markup first, older markup after). */
export const firstText = (doc: Document, selectors: string[]): string => {
  for (const sel of selectors) {
    const t = clean(doc.querySelector(sel)?.textContent);
    if (t) return t;
  }
  return '';
};

/** Drop empty values so the merge falls through to JSON-LD / fallback. */
export const compact = <T extends Record<string, string>>(o: T): Partial<T> =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v)) as Partial<T>;
