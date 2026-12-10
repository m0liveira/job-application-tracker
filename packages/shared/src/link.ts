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

interface Link {
  /** Lower-cased, e.g. 'https:'. */
  protocol: string;
  /** Lower-cased host name, without port or credentials. */
  hostname: string;
  /** Lower-cased host with any port. */
  host: string;
  /** Path as written, '/' when empty. */
  pathname: string;
  /** Decoded query pairs, in order. */
  params: [string, string][];
}

const LINK_RE = /^([a-z][a-z0-9+.-]*:)\/\/([^/?#\s]+)([^?#\s]*)(?:\?([^#]*))?(?:#.*)?$/i;

function decode(s: string): string {
  try {
    return decodeURIComponent(s.replace(/\+/g, ' '));
  } catch {
    return s;
  }
}

/**
 * A small URL parser. Apps Script has no URL global, and the server's duplicate check must
 * canonicalise exactly like the extension, so both use this instead of `new URL()`.
 */
function parse(url: string): Link | null {
  const m = LINK_RE.exec(url.trim());
  if (!m) return null;
  const host = m[2].slice(m[2].lastIndexOf('@') + 1).toLowerCase();
  if (!host) return null;
  const params = (m[4] ?? '')
    .split('&')
    .filter((p) => p !== '')
    .map((p): [string, string] => {
      const i = p.indexOf('=');
      return i < 0 ? [decode(p), ''] : [decode(p.slice(0, i)), decode(p.slice(i + 1))];
    });
  return { protocol: m[1].toLowerCase(), hostname: host.replace(/:\d*$/, ''), host, pathname: m[3] || '/', params };
}

const param = (u: Link, name: string): string | null => u.params.find(([k]) => k === name)?.[1] ?? null;

function isTracking(name: string): boolean {
  return TRACKING.some((re) => re.test(name)) || TRACKING_NAMES.has(name.toLowerCase());
}

export function canonicalizeLink(url: string): string {
  const u = parse(url);
  if (!u) return url.trim();
  const host = u.hostname;

  if (isLinkedIn(host)) {
    const id = param(u, 'currentJobId') ?? /\/jobs\/view\/(?:[^/?#]*-)?(\d+)/.exec(u.pathname)?.[1];
    // Country subdomains (pt., uk.) show the same job: always use www.
    if (id && /^\d+$/.test(id)) return `https://www.linkedin.com/jobs/view/${id}/`;
  }

  if (isIndeed(host)) {
    // A search page with a job open in the side panel carries it as vjk; jk on viewjob wins.
    const jk = param(u, 'jk') || param(u, 'vjk');
    if (jk) return `https://${host}/viewjob?jk=${encodeURIComponent(jk)}`;
  }

  const query = u.params
    .filter(([k]) => !isTracking(k))
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');
  return `${u.protocol}//${u.host}${u.pathname}${query ? `?${query}` : ''}`;
}

export function detectSource(url: string): string {
  const u = parse(url);
  if (!u) return '';
  const host = u.hostname;
  return SOURCE_RULES.find((r) => r.match(host))?.name ?? host.replace(/^www\./, '');
}
