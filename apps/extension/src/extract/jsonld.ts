import { clean } from './clean';
import type { Extracted } from './types';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

function findPosting(node: unknown): Obj | null {
  if (Array.isArray(node)) {
    for (const n of node) {
      const f = findPosting(n);
      if (f) return f;
    }
    return null;
  }
  if (!isObj(node)) return null;
  const t = node['@type'];
  if (t === 'JobPosting' || (Array.isArray(t) && t.includes('JobPosting'))) return node;
  return findPosting(node['@graph']);
}

const decoder = (doc: Document) => {
  const ta = doc.createElement('textarea');
  return (s: string): string => {
    if (!s.includes('&')) return s;
    ta.innerHTML = s;
    return ta.value;
  };
};

export function fromJsonLd(doc: Document): Extracted {
  let posting: Obj | null = null;
  for (const el of Array.from(doc.querySelectorAll('script[type="application/ld+json"]'))) {
    try {
      posting = findPosting(JSON.parse(el.textContent ?? ''));
    } catch {
      continue;
    }
    if (posting) break;
  }
  if (!posting) return {};

  const decode = decoder(doc);
  const text = (v: unknown): string => (typeof v === 'string' ? clean(decode(clean(v))) : '');
  const nameOf = (v: unknown): string => (isObj(v) ? text(v.name) : text(v));

  const out: Extracted = {};
  const role = text(posting.title);
  if (role) out.role = role;
  const company = nameOf(posting.hiringOrganization);
  if (company) out.company = company;
  const location = locationOf(posting, text, nameOf);
  if (location) out.location = location;
  const salary = salaryOf(posting, text);
  if (salary) out.salary_range = salary;
  return out;
}

function locationOf(p: Obj, text: (v: unknown) => string, nameOf: (v: unknown) => string): string {
  const first = Array.isArray(p.jobLocation) ? p.jobLocation[0] : p.jobLocation;
  const address = isObj(first) ? first.address : undefined;
  let loc = '';
  if (typeof address === 'string') loc = text(address);
  else if (isObj(address)) {
    const parts: string[] = [];
    for (const part of [text(address.addressLocality), text(address.addressRegion), nameOf(address.addressCountry)]) {
      if (part && !parts.includes(part)) parts.push(part);
    }
    loc = parts.join(', ');
  }
  if (loc) return loc;
  const types = ([] as unknown[]).concat(p.jobLocationType ?? []);
  return types.some((t) => typeof t === 'string' && t.toUpperCase() === 'TELECOMMUTE') ? 'Remote' : '';
}

function salaryOf(p: Obj, text: (v: unknown) => string): string {
  const base = p.baseSalary;
  if (!isObj(base)) return '';
  const currency = text(base.currency) || text(p.salaryCurrency);
  const v = base.value;
  const num = (n: unknown): number | undefined => {
    const x = typeof n === 'string' && n.trim() !== '' ? Number(n) : n;
    return typeof x === 'number' && Number.isFinite(x) ? x : undefined;
  };
  const fmt = (n: number) => n.toLocaleString('en-US');
  let min: number | undefined;
  let max: number | undefined;
  let unit = text(base.unitText);
  if (isObj(v)) {
    const single = num(v.value);
    min = num(v.minValue) ?? single;
    max = num(v.maxValue) ?? (num(v.minValue) === undefined ? undefined : single);
    unit = text(v.unitText) || unit;
  } else {
    min = num(v);
  }
  if (min === undefined && max !== undefined) [min, max] = [max, undefined];
  if (min === undefined) return '';
  const amount = max !== undefined && max !== min ? `${fmt(min)}–${fmt(max)}` : fmt(min);
  return [currency, amount].filter(Boolean).join(' ') + (unit ? ` / ${unit.toLowerCase()}` : '');
}
