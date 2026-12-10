import { clean } from './clean';
import { fromFallback } from './fallback';
import { fromJsonLd } from './jsonld';
import type { Extracted, SiteExtractor } from './types';

export type { Extracted, SiteExtractor } from './types';
export { clean } from './clean';
export { fromJsonLd } from './jsonld';
export { fromFallback } from './fallback';

const FIELDS = ['company', 'role', 'location', 'salary_range'] as const;

const safe = (fn: () => Extracted): Extracted => {
  try {
    return fn() ?? {};
  } catch {
    return {};
  }
};

export function extractJob(doc: Document, url: string, sites: SiteExtractor[] = []): Extracted {
  let u: URL | null = null;
  try {
    u = new URL(url);
  } catch {
    u = null;
  }
  const parsed = u;
  const sources: Extracted[] = [];
  if (parsed) {
    sources.push(safe(() => sites.find((s) => s.matches(parsed))?.extract(doc, parsed) ?? {}));
  }
  sources.push(safe(() => fromJsonLd(doc)), safe(() => fromFallback(doc)));

  const out: Extracted = {};
  for (const f of FIELDS) {
    for (const src of sources) {
      const raw: unknown = src[f];
      const v = clean(typeof raw === 'string' ? raw : '');
      if (v) {
        out[f] = v;
        break;
      }
    }
  }
  return out;
}
