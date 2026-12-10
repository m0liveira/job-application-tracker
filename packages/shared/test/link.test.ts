import { describe, expect, it, vi } from 'vitest';
import { canonicalizeLink, detectSource, isIndeed, isWorkday } from '../src/link';

describe('canonicalizeLink', () => {
  it('rewrites LinkedIn search URLs to the job view URL', () => {
    expect(canonicalizeLink('https://www.linkedin.com/jobs/search/?currentJobId=123&keywords=dev')).toBe('https://www.linkedin.com/jobs/view/123/');
  });
  it('strips tracking from LinkedIn view URLs', () => {
    expect(canonicalizeLink('https://www.linkedin.com/jobs/view/123/?trk=abc&refId=x')).toBe('https://www.linkedin.com/jobs/view/123/');
  });
  it('rewrites LinkedIn country subdomains to www', () => {
    expect(canonicalizeLink('https://pt.linkedin.com/jobs/view/123/?trk=x')).toBe('https://www.linkedin.com/jobs/view/123/');
    expect(canonicalizeLink('https://uk.linkedin.com/jobs/search/?currentJobId=123')).toBe('https://www.linkedin.com/jobs/view/123/');
    expect(canonicalizeLink('https://linkedin.com/jobs/view/backend-engineer-at-acme-123')).toBe('https://www.linkedin.com/jobs/view/123/');
  });
  it('rewrites an Indeed search page with vjk to the viewjob URL', () => {
    expect(canonicalizeLink('https://pt.indeed.com/jobs?q=dev&l=Lisboa&vjk=ab12&from=searchOnHP')).toBe('https://pt.indeed.com/viewjob?jk=ab12');
    expect(canonicalizeLink('https://www.indeed.com/q-dev-jobs.html?vjk=ab12')).toBe('https://www.indeed.com/viewjob?jk=ab12');
    expect(canonicalizeLink('https://pt.indeed.com/viewjob?jk=ab12&vjk=zz')).toBe('https://pt.indeed.com/viewjob?jk=ab12');
  });
  it('drops tracking params on Indeed', () => {
    expect(canonicalizeLink('https://pt.indeed.com/viewjob?jk=ab12&from=serp&tk=zz')).toBe('https://pt.indeed.com/viewjob?jk=ab12');
  });
  it('drops tracking params and hash on Lever', () => {
    expect(canonicalizeLink('https://jobs.lever.co/acme/uuid?utm_source=x&lever-source=y#apply')).toBe('https://jobs.lever.co/acme/uuid');
  });
  it('keeps meaningful params on Greenhouse', () => {
    expect(canonicalizeLink('https://boards.greenhouse.io/acme/jobs/1?gh_src=abc&gh_jid=1')).toBe('https://boards.greenhouse.io/acme/jobs/1?gh_jid=1');
  });
  it('keeps other params in original order', () => {
    expect(canonicalizeLink('https://x.com/j?b=2&utm_x=1&a=1')).toBe('https://x.com/j?b=2&a=1');
  });
  it('returns invalid input trimmed and unchanged', () => {
    expect(canonicalizeLink('  not a url ')).toBe('not a url');
  });
});

describe('without a URL global (the Apps Script runtime)', () => {
  it('canonicalises and detects the source the same way', () => {
    vi.stubGlobal('URL', undefined);
    vi.stubGlobal('URLSearchParams', undefined);
    try {
      expect(canonicalizeLink('https://pt.linkedin.com/jobs/search/?currentJobId=123&trk=x')).toBe('https://www.linkedin.com/jobs/view/123/');
      expect(canonicalizeLink('https://pt.indeed.com/jobs?q=dev&vjk=ab12')).toBe('https://pt.indeed.com/viewjob?jk=ab12');
      expect(canonicalizeLink('HTTPS://Jobs.Lever.co/acme/uuid?utm_source=x&b=a%20b#apply')).toBe('https://jobs.lever.co/acme/uuid?b=a%20b');
      expect(canonicalizeLink('https://x.com')).toBe('https://x.com/');
      expect(canonicalizeLink('  not a url ')).toBe('not a url');
      expect(detectSource('https://uk.indeed.com/viewjob?jk=1')).toBe('Indeed');
      expect(detectSource('https://www.careers.acme.com/x')).toBe('careers.acme.com');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('detectSource', () => {
  it('detects known sites', () => {
    expect(detectSource('https://www.linkedin.com/jobs/view/1/')).toBe('LinkedIn');
    expect(detectSource('https://uk.indeed.com/viewjob?jk=1')).toBe('Indeed');
    expect(detectSource('https://indeed.co.uk/viewjob?jk=1')).toBe('Indeed');
    expect(detectSource('https://job-boards.greenhouse.io/acme/jobs/1')).toBe('Greenhouse');
    expect(detectSource('https://jobs.lever.co/acme/1')).toBe('Lever');
    expect(detectSource('https://acme.wd5.myworkdayjobs.com/en-US/careers/job/1')).toBe('Workday');
    expect(detectSource('https://acme.myworkdaysite.com/x')).toBe('Workday');
  });
  it('falls back to hostname without www', () => {
    expect(detectSource('https://www.careers.acme.com/x')).toBe('careers.acme.com');
  });
  it('returns empty string for invalid URLs', () => {
    expect(detectSource('nope')).toBe('');
  });
  it('exports matcher helpers', () => {
    expect(isIndeed('pt.indeed.com')).toBe(true);
    expect(isWorkday('a.myworkdaysite.com')).toBe(true);
    expect(isIndeed('example.com')).toBe(false);
  });
});
