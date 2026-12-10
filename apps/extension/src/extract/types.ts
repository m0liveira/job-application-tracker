import type { Application } from '@jat/shared';

export type Extracted = Partial<Pick<Application, 'company' | 'role' | 'location' | 'salary_range'>>;

export interface SiteExtractor {
  matches(url: URL): boolean;
  extract(doc: Document, url: URL): Extracted;
}
