import { describe, expect, it } from 'vitest';
import { fromJsonLd } from '../src/extract/jsonld';
import { clean } from '../src/extract/clean';

const docWith = (...blocks: string[]): Document => {
  const d = document.implementation.createHTMLDocument('t');
  for (const b of blocks) {
    const s = d.createElement('script');
    s.type = 'application/ld+json';
    s.textContent = b;
    d.head.appendChild(s);
  }
  return d;
};
const posting = (extra: object = {}) => ({ '@type': 'JobPosting', title: 'Dev', ...extra });

describe('clean', () => {
  it('collapses whitespace and handles nullish', () => {
    expect(clean('  Senior   Engineer \n')).toBe('Senior Engineer');
    expect(clean('a\u00a0b')).toBe('a b');
    expect(clean(null)).toBe('');
    expect(clean(undefined)).toBe('');
  });
});

describe('fromJsonLd', () => {
  it('reads a full posting', () => {
    const d = docWith(JSON.stringify(posting({
      title: '  Senior   Engineer \n',
      hiringOrganization: { name: 'Acme' },
      jobLocation: { address: { addressLocality: 'Lisbon', addressCountry: 'PT' } },
      baseSalary: { currency: 'EUR', value: { minValue: 40000, maxValue: 55000, unitText: 'YEAR' } },
    })));
    expect(fromJsonLd(d)).toEqual({
      role: 'Senior Engineer', company: 'Acme', location: 'Lisbon, PT', salary_range: 'EUR 40,000–55,000 / year',
    });
  });
  it('finds postings in @graph and top-level arrays', () => {
    expect(fromJsonLd(docWith(JSON.stringify({ '@graph': [{ '@type': 'WebSite' }, posting()] }))).role).toBe('Dev');
    expect(fromJsonLd(docWith(JSON.stringify([{ '@type': 'Org' }, posting()]))).role).toBe('Dev');
    expect(fromJsonLd(docWith(JSON.stringify(posting({ '@type': ['Thing', 'JobPosting'] })))).role).toBe('Dev');
  });
  it('accepts a string organization', () => {
    expect(fromJsonLd(docWith(JSON.stringify(posting({ hiringOrganization: 'Acme' })))).company).toBe('Acme');
  });
  it('maps TELECOMMUTE to Remote', () => {
    expect(fromJsonLd(docWith(JSON.stringify(posting({ jobLocationType: 'TELECOMMUTE' })))).location).toBe('Remote');
    expect(fromJsonLd(docWith(JSON.stringify(posting({ jobLocationType: ['telecommute'] })))).location).toBe('Remote');
  });
  it('handles location arrays, string addresses, country objects and duplicates', () => {
    const loc = (jobLocation: unknown) => fromJsonLd(docWith(JSON.stringify(posting({ jobLocation })))).location;
    expect(loc([{ address: 'Berlin, DE' }, { address: 'x' }])).toBe('Berlin, DE');
    expect(loc({ address: { addressLocality: 'Paris', addressRegion: 'Paris', addressCountry: { name: 'France' } } })).toBe('Paris, France');
  });
  it('formats a single salary value', () => {
    const d = docWith(JSON.stringify(posting({ baseSalary: { currency: 'EUR', value: 50000, } })));
    expect(fromJsonLd(d).salary_range).toBe('EUR 50,000');
    const d2 = docWith(JSON.stringify(posting({ baseSalary: { currency: 'EUR', value: { value: 50000, unitText: 'YEAR' } } })));
    expect(fromJsonLd(d2).salary_range).toBe('EUR 50,000 / year');
    const d3 = docWith(JSON.stringify(posting({ salaryCurrency: 'USD', baseSalary: { value: { minValue: 1, unitText: 'HOUR' } } })));
    expect(fromJsonLd(d3).salary_range).toBe('USD 1 / hour');
    const d4 = docWith(JSON.stringify(posting({ baseSalary: { value: { minValue: 1000, maxValue: 2000 } } })));
    expect(fromJsonLd(d4).salary_range).toBe('1,000–2,000');
  });
  it('skips broken JSON blocks', () => {
    expect(fromJsonLd(docWith('{broken', JSON.stringify(posting()))).role).toBe('Dev');
  });
  it('decodes HTML entities', () => {
    expect(fromJsonLd(docWith(JSON.stringify(posting({ hiringOrganization: { name: 'A &amp; B' } })))).company).toBe('A & B');
  });
  it('returns {} when nothing is found', () => {
    expect(fromJsonLd(docWith())).toEqual({});
  });
  it('accepts numeric strings in salaries', () => {
    const d = docWith(JSON.stringify(posting({ baseSalary: { currency: 'EUR', value: { minValue: '40000', maxValue: '55000.00', unitText: 'YEAR' } } })));
    expect(fromJsonLd(d).salary_range).toBe('EUR 40,000–55,000 / year');
    const d2 = docWith(JSON.stringify(posting({ baseSalary: { currency: 'EUR', value: '50000' } })));
    expect(fromJsonLd(d2).salary_range).toBe('EUR 50,000');
  });
});
