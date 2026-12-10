import { clean } from './clean';
import type { Extracted } from './types';

export function fromFallback(doc: Document): Extracted {
  const title = doc.title ?? '';
  const cuts = [title.indexOf(' | '), title.indexOf(' - ')].filter((i) => i >= 0);
  const role = clean(cuts.length ? title.slice(0, Math.min(...cuts)) : title);
  return role ? { role } : {};
}
