import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { extractJob } from '../src/extract';
import { SITES } from '../src/extract/sites';

const load = (name: string): Document =>
  new DOMParser().parseFromString(readFileSync(join(__dirname, 'fixtures', `${name}.html`), 'utf8'), 'text/html');

describe('site extractors', () => {
  it('reads LinkedIn', () => {
    expect(extractJob(load('linkedin'), 'https://www.linkedin.com/jobs/view/123', SITES)).toEqual({
      role: 'Senior Backend Engineer', company: 'Acme', location: 'Lisbon, Portugal', salary_range: '€40K/yr - €55K/yr',
    });
  });
  it('reads Indeed', () => {
    expect(extractJob(load('indeed'), 'https://pt.indeed.com/viewjob?jk=abc', SITES)).toEqual({
      role: 'Backend Developer', company: 'Acme', location: 'Lisbon, Lisboa', salary_range: '€40,000 - €55,000 a year',
    });
  });
  it('ignores a job-type-only Indeed salary block', () => {
    const d = load('indeed');
    d.querySelector('#salaryInfoAndJobType')!.innerHTML = '<span>Full-time</span>';
    expect(extractJob(d, 'https://pt.indeed.com/viewjob?jk=abc', SITES)).not.toHaveProperty('salary_range');
    d.querySelector('#salaryInfoAndJobType')!.innerHTML = '<span> - Full-time</span>';
    expect(extractJob(d, 'https://pt.indeed.com/viewjob?jk=abc', SITES)).not.toHaveProperty('salary_range');
  });
  it('reads Greenhouse and strips "at "', () => {
    expect(extractJob(load('greenhouse'), 'https://boards.greenhouse.io/acme/jobs/1', SITES)).toEqual({
      role: 'Platform Engineer', company: 'Acme', location: 'Berlin, Germany',
    });
  });
  it('takes the Greenhouse job-board company from the path', () => {
    expect(extractJob(load('greenhouse-board'), 'https://job-boards.greenhouse.io/acme/jobs/1', SITES)).toEqual({
      role: 'Platform Engineer', company: 'Acme', location: 'Remote, Europe',
    });
  });
  it('reads Lever', () => {
    expect(extractJob(load('lever'), 'https://jobs.lever.co/acme/1', SITES)).toEqual({
      role: 'Data Engineer', company: 'Acme', location: 'Madrid, Spain',
    });
  });
  it('reads Workday', () => {
    expect(extractJob(load('workday'), 'https://acme.wd5.myworkdayjobs.com/en-US/Careers/job/X_1', SITES)).toEqual({
      role: 'Software Engineer II', company: 'Acme', location: 'Dublin, Ireland',
    });
  });
  it('matches nothing on an unrelated host', () => {
    const u = new URL('https://example.com/jobs/1');
    expect(SITES.some((s) => s.matches(u))).toBe(false);
  });
});
