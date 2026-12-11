import { describe, expect, it, vi } from 'vitest';
import { createClient, isWebAppUrl, TrackerError, TRACKER_ERROR_MESSAGES } from '../src/api';
import { app } from './fixtures';
import { SCHEMA_VERSION } from '../src/schema';

const URL_ = 'https://script.google.com/macros/s/AKfycbx123/exec';

function fakeFetch(body: string, status = 200) {
  const calls: { input: string; init?: RequestInit }[] = [];
  const impl = (async (input: any, init?: RequestInit) => {
    calls.push({ input: String(input), init });
    return new Response(body, { status });
  }) as unknown as typeof fetch;
  return { impl, calls };
}

async function codeOf(p: Promise<unknown>) {
  try {
    await p;
  } catch (e) {
    expect(e).toBeInstanceOf(TrackerError);
    return (e as TrackerError).code;
  }
  throw new Error('did not reject');
}

describe('createClient', () => {
  it('list GETs ?action=list and returns rows', async () => {
    const rows = [app({ id: 'A' })];
    const f = fakeFetch(JSON.stringify({ ok: true, data: { schemaVersion: SCHEMA_VERSION, rows } }));
    expect(await createClient(URL_, f.impl).list()).toEqual(rows);
    expect(f.calls[0].input).toBe(`${URL_}?action=list`);
    expect(f.calls[0].init?.method ?? 'GET').toBe('GET');
  });

  it('rejects schema mismatch', async () => {
    const f = fakeFetch(JSON.stringify({ ok: true, data: { schemaVersion: SCHEMA_VERSION - 1, rows: [] } }));
    expect(await codeOf(createClient(URL_, f.impl).list())).toBe('schema_mismatch');
  });

  it('treats an HTML body as not_tracker', async () => {
    const f = fakeFetch('<!DOCTYPE html><html>Sign in</html>');
    expect(await codeOf(createClient(URL_, f.impl).list())).toBe('not_tracker');
  });

  it('treats a non-JSON error status body as not_tracker', async () => {
    const f = fakeFetch('Not found', 404);
    expect(await codeOf(createClient(URL_, f.impl).list())).toBe('not_tracker');
  });

  it('maps fetch rejection on a web app address to unreachable_script', async () => {
    const impl = (async () => {
      throw new TypeError('Failed to fetch');
    }) as unknown as typeof fetch;
    expect(await codeOf(createClient(URL_, impl).list())).toBe('unreachable_script');
    expect(await codeOf(createClient(URL_, impl).add({} as any))).toBe('unreachable_script');
  });

  it('maps fetch rejection to network when the browser is offline', async () => {
    const impl = (async () => {
      throw new TypeError('Failed to fetch');
    }) as unknown as typeof fetch;
    vi.stubGlobal('navigator', { onLine: false });
    try {
      expect(await codeOf(createClient(URL_, impl).list())).toBe('network');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('maps fetch rejection on a non web app address to network', async () => {
    const impl = (async () => {
      throw new TypeError('Failed to fetch');
    }) as unknown as typeof fetch;
    expect(await codeOf(createClient('https://example.com/x', impl).list())).toBe('network');
  });

  it('has a friendly unreachable_script message', () => {
    expect(TRACKER_ERROR_MESSAGES.unreachable_script).toMatch(/Who has access/);
    expect(TRACKER_ERROR_MESSAGES.unreachable_script).toMatch(/\/exec/);
  });

  it('add POSTs text/plain with the JSON body', async () => {
    const row = { ...app(), id: undefined } as any;
    const f = fakeFetch(JSON.stringify({ ok: true, data: app({ id: 'N' }) }));
    const res = await createClient(URL_, f.impl).add(row, { force: true });
    expect(res.id).toBe('N');
    expect(f.calls[0].input).toBe(URL_);
    expect(f.calls[0].init?.method).toBe('POST');
    expect(f.calls[0].init?.headers).toEqual({ 'Content-Type': 'text/plain;charset=utf-8' });
    expect(f.calls[0].init?.body).toBe(JSON.stringify({ action: 'add', row, force: true }));
  });

  it('omits force when undefined', async () => {
    const row = {} as any;
    const f = fakeFetch(JSON.stringify({ ok: true, data: app() }));
    await createClient(URL_, f.impl).add(row);
    expect(f.calls[0].init?.body).toBe(JSON.stringify({ action: 'add', row }));
  });

  it('update POSTs id and changes', async () => {
    const f = fakeFetch(JSON.stringify({ ok: true, data: app({ id: 'U' }) }));
    await createClient(URL_, f.impl).update('U', { notes: 'hi' });
    expect(f.calls[0].init?.body).toBe(JSON.stringify({ action: 'update', id: 'U', changes: { notes: 'hi' } }));
  });

  it('surfaces duplicate with existing', async () => {
    const f = fakeFetch(
      JSON.stringify({ ok: false, error: { code: 'duplicate', message: 'x', existing: app({ id: 'Z' }) } }),
    );
    try {
      await createClient(URL_, f.impl).add({} as any);
      throw new Error('did not reject');
    } catch (e) {
      expect(e).toBeInstanceOf(TrackerError);
      expect((e as TrackerError).code).toBe('duplicate');
      expect((e as TrackerError).existing?.id).toBe('Z');
    }
  });

  it('maps unknown server codes to server', async () => {
    const f = fakeFetch(JSON.stringify({ ok: false, error: { code: 'weird', message: 'boom' } }), 500);
    expect(await codeOf(createClient(URL_, f.impl).update('a', {}))).toBe('server');
  });

  it('maps not_found and bad_request through', async () => {
    const f = fakeFetch(JSON.stringify({ ok: false, error: { code: 'not_found', message: 'm' } }));
    expect(await codeOf(createClient(URL_, f.impl).update('a', {}))).toBe('not_found');
  });

  it('treats JSON non-objects as not_tracker', async () => {
    const f = fakeFetch('42');
    expect(await codeOf(createClient(URL_, f.impl).list())).toBe('not_tracker');
  });
});

describe('isWebAppUrl', () => {
  it('accepts exec urls', () => {
    expect(isWebAppUrl('https://script.google.com/macros/s/AKfycbx123/exec')).toBe(true);
    expect(isWebAppUrl('https://script.google.com/macros/a/example.com/s/AKfycbx123/exec')).toBe(true);
  });
  it('rejects others', () => {
    expect(isWebAppUrl('https://docs.google.com/spreadsheets/d/1abc/edit')).toBe(false);
    expect(isWebAppUrl('https://script.google.com/macros/s/AKfycbx123/dev')).toBe(false);
    expect(isWebAppUrl('not a url')).toBe(false);
  });
});

describe('messages', () => {
  it('pins not_tracker and schema_mismatch', () => {
    expect(TRACKER_ERROR_MESSAGES.not_tracker).toBe(
      "This address isn't a Job Tracker web app. Copy the Web app URL from Deploy → Manage deployments.",
    );
    expect(TRACKER_ERROR_MESSAGES.schema_mismatch).toBe(
      "Your sheet's script is out of date. Follow the update steps in the README.",
    );
  });
});
