import { describe, expect, it } from 'vitest';
import { extractJob } from '../src/extract';
import type { SiteExtractor } from '../src/extract';

const mk = (title: string, ld?: object): Document => {
  const d = document.implementation.createHTMLDocument(title);
  if (ld) {
    const s = d.createElement('script');
    s.type = 'application/ld+json';
    s.textContent = JSON.stringify(ld);
    d.head.appendChild(s);
  }
  return d;
};
const site = (extract: SiteExtractor['extract']): SiteExtractor => ({ matches: () => true, extract });

describe('extractJob', () => {
  it('falls back to the title', () => {
    expect(extractJob(mk('Backend Dev | Acme Careers'), 'https://x.com/j')).toEqual({ role: 'Backend Dev' });
    expect(extractJob(mk('Backend Dev - Acme'), 'https://x.com/j')).toEqual({ role: 'Backend Dev' });
    expect(extractJob(mk('  '), 'https://x.com/j')).toEqual({});
  });
  it('survives a throwing site extractor', () => {
    const d = mk('t', { '@type': 'JobPosting', title: 'Dev', hiringOrganization: 'Y' });
    const s = site(() => { throw new Error('boom'); });
    expect(extractJob(d, 'https://x.com/j', [s])).toEqual({ role: 'Dev', company: 'Y' });
  });
  it('prefers site over JSON-LD, and merges per field', () => {
    const d = mk('t', { '@type': 'JobPosting', title: 'Dev', hiringOrganization: 'Y' });
    const s = site(() => ({ company: 'X', location: '  ' }));
    expect(extractJob(d, 'https://x.com/j', [s])).toEqual({ company: 'X', role: 'Dev' });
  });
  it('skips sites on an invalid url', () => {
    const s = site(() => ({ company: 'X' }));
    expect(extractJob(mk('A | B'), 'not a url', [s])).toEqual({ role: 'A' });
  });
  it('tolerates a non-string field from a site extractor', () => {
    const d = mk('t', { '@type': 'JobPosting', title: 'Dev', hiringOrganization: 'Y' });
    const s = site(() => ({ company: 42, role: null, location: {} }) as never);
    expect(extractJob(d, 'https://x.com/j', [s])).toEqual({ role: 'Dev', company: 'Y' });
  });
});
