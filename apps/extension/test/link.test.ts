import { describe, expect, it } from 'vitest';
import { canonicalizeLink, detectSource, isIndeed, isWorkday } from '../src/link';

describe('canonicalizeLink', () => {
  it('rewrites LinkedIn search URLs to the job view URL', () => {
    expect(canonicalizeLink('https://www.linkedin.com/jobs/search/?currentJobId=123&keywords=dev')).toBe('https://www.linkedin.com/jobs/view/123/');
  });
  it('strips tracking from LinkedIn view URLs', () => {
    expect(canonicalizeLink('https://www.linkedin.com/jobs/view/123/?trk=abc&refId=x')).toBe('https://www.linkedin.com/jobs/view/123/');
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
