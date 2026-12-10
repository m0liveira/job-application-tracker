import { SCHEMA_VERSION } from './schema';
import type { Application, EditableField, NewApplication } from './schema';

export type TrackerErrorCode =
  | 'network'
  | 'unreachable_script'
  | 'not_tracker'
  | 'schema_mismatch'
  | 'duplicate'
  | 'not_found'
  | 'bad_request'
  | 'server';

export class TrackerError extends Error {
  code: TrackerErrorCode;
  existing?: Application;

  constructor(code: TrackerErrorCode, message?: string, existing?: Application) {
    super(message ?? TRACKER_ERROR_MESSAGES[code]);
    this.name = 'TrackerError';
    this.code = code;
    if (existing) this.existing = existing;
  }
}

export const TRACKER_ERROR_MESSAGES: Record<TrackerErrorCode, string> = {
  network: "Couldn't reach your sheet. Check your connection and try again.",
  unreachable_script:
    "Couldn't open your tracker script. Check “Who has access” is set to Anyone and that you're using the latest /exec address.",
  not_tracker:
    "This address isn't a Job Tracker web app. Copy the Web app URL from Deploy → Manage deployments.",
  schema_mismatch: "Your sheet's script is out of date. Follow the update steps in the README.",
  duplicate: 'You already have an application for this job.',
  not_found: "That application couldn't be found in your sheet.",
  bad_request: "Your sheet couldn't accept that change. Check the details and try again.",
  server: 'Something went wrong in your sheet. Try again in a moment.',
};

export function isWebAppUrl(url: string): boolean {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  return (
    u.protocol === 'https:' &&
    u.hostname === 'script.google.com' &&
    /^\/macros(\/a\/[^/]+)?\/s\/[^/]+\/exec$/.test(u.pathname)
  );
}

export interface TrackerClient {
  list(): Promise<Application[]>;
  add(row: NewApplication, opts?: { force?: boolean }): Promise<Application>;
  update(id: string, changes: Partial<Pick<Application, EditableField>>): Promise<Application>;
}

const SERVER_CODES = ['duplicate', 'not_found', 'bad_request'] as const;

const isOffline = (): boolean => typeof navigator !== 'undefined' && navigator.onLine === false;

/**
 * A rejected fetch while online, on a real web app address, almost always means Google answered with a
 * login page or a 404 that the browser blocked (CORS): the access setting or the deployment is wrong.
 */
function unreachableCode(e: unknown, input: string): TrackerErrorCode {
  return e instanceof TypeError && !isOffline() && isWebAppUrl(input) ? 'unreachable_script' : 'network';
}

async function send(fetchImpl: typeof fetch, input: string, init?: RequestInit): Promise<unknown> {
  let text: string;
  try {
    const res = await fetchImpl(input, init);
    text = await res.text();
  } catch (e) {
    throw new TrackerError(unreachableCode(e, input));
  }
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new TrackerError('not_tracker');
  }
  if (typeof body !== 'object' || body === null || typeof (body as { ok?: unknown }).ok !== 'boolean') {
    throw new TrackerError('not_tracker');
  }
  const r = body as { ok: boolean; data?: unknown; error?: { code?: string; message?: string; existing?: Application } };
  if (r.ok) return r.data;
  const err = r.error ?? {};
  const code = (SERVER_CODES as readonly string[]).includes(err.code ?? '')
    ? (err.code as TrackerErrorCode)
    : 'server';
  throw new TrackerError(code, err.message || undefined, err.existing);
}

export function createClient(url: string, fetchImpl: typeof fetch = fetch): TrackerClient {
  const post = (payload: object) =>
    send(fetchImpl, url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    });

  return {
    async list() {
      const u = new URL(url);
      u.searchParams.set('action', 'list');
      const data = (await send(fetchImpl, u.toString(), { method: 'GET' })) as
        | { schemaVersion?: number; rows?: Application[] }
        | undefined;
      if (!data || data.schemaVersion !== SCHEMA_VERSION || !Array.isArray(data.rows)) {
        throw new TrackerError('schema_mismatch');
      }
      return data.rows;
    },
    async add(row, opts) {
      const payload: { action: 'add'; row: NewApplication; force?: boolean } = { action: 'add', row };
      if (opts?.force !== undefined) payload.force = opts.force;
      return (await post(payload)) as Application;
    },
    async update(id, changes) {
      return (await post({ action: 'update', id, changes })) as Application;
    },
  };
}
