export const isLinkedIn = (host: string): boolean => host === 'linkedin.com' || host.endsWith('.linkedin.com');
export const isIndeed = (host: string): boolean => host.split('.').includes('indeed');
export const isGreenhouse = (host: string): boolean => host === 'greenhouse.io' || host.endsWith('.greenhouse.io');
export const isLever = (host: string): boolean => host === 'lever.co' || host.endsWith('.lever.co');
export const isWorkday = (host: string): boolean =>
  host === 'myworkdayjobs.com' || host.endsWith('.myworkdayjobs.com') || host.endsWith('.myworkdaysite.com');

export const SOURCE_RULES: ReadonlyArray<{ name: string; match: (host: string) => boolean }> = [
  { name: 'LinkedIn', match: isLinkedIn },
  { name: 'Indeed', match: isIndeed },
  { name: 'Greenhouse', match: isGreenhouse },
  { name: 'Lever', match: isLever },
  { name: 'Workday', match: isWorkday },
];

const TRACKING = [/^utm_/i, /^trk/i];
const TRACKING_NAMES = new Set(['refid', 'trackingid', 'gh_src', 'lever-source', 'source', 'ref', 'from']);

function parse(url: string): URL | null {
  try {
    return new URL(url.trim());
  } catch {
    return null;
  }
}

function isTracking(name: string): boolean {
  return TRACKING.some((re) => re.test(name)) || TRACKING_NAMES.has(name.toLowerCase());
}

export function canonicalizeLink(url: string): string {
  const u = parse(url);
  if (!u) return url.trim();
  const host = u.hostname.toLowerCase();

  if (isLinkedIn(host)) {
    const id = u.searchParams.get('currentJobId') ?? /\/jobs\/view\/(?:[^/?#]*-)?(\d+)/.exec(u.pathname)?.[1];
    // Country subdomains (pt., uk.) show the same job: always use www.
    if (id && /^\d+$/.test(id)) return `https://www.linkedin.com/jobs/view/${id}/`;
  }

  if (isIndeed(host)) {
    // A search page with a job open in the side panel carries it as vjk; jk on viewjob wins.
    const jk = u.searchParams.get('jk') || u.searchParams.get('vjk');
    if (jk) return `https://${host}/viewjob?jk=${encodeURIComponent(jk)}`;
  }

  u.hash = '';
  const kept = [...u.searchParams.entries()].filter(([k]) => !isTracking(k));
  u.search = '';
  const query = kept.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
  return u.toString() + (query ? `?${query}` : '');
}

export function detectSource(url: string): string {
  const u = parse(url);
  if (!u) return '';
  const host = u.hostname.toLowerCase();
  return SOURCE_RULES.find((r) => r.match(host))?.name ?? host.replace(/^www\./, '');
}
