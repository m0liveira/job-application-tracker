import type { Application } from '../src/schema';

export function app(overrides: Partial<Application> = {}): Application {
  return {
    id: '',
    company: '',
    role: '',
    link: '',
    source: 'LinkedIn',
    location: '',
    salary_range: '',
    date_applied: '',
    status: 'Applied',
    interview_stage: '',
    follow_up_date: '',
    reply_date: '',
    notes: '',
    furthest_status: 'Applied',
    ...overrides,
  };
}
