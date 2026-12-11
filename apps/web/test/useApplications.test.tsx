import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TrackerError, type Application, type TrackerClient } from '@jat/shared';
import { App } from '../src/App';
import { ApplicationsProvider } from '../src/data/ApplicationsProvider';
import { ClientProvider, useClient } from '../src/data/ClientContext';
import { canEdit, useApplications } from '../src/data/useApplications';
import { saveSettings } from '../src/settings';

const URL_OK = 'https://script.google.com/macros/s/abc/exec';
const URL_2 = 'https://script.google.com/macros/s/def/exec';

const row = (id: string, over: Partial<Application> = {}): Application => ({
  id, company: `Co ${id}`, role: 'Dev', link: '', source: '', location: '', salary_range: '',
  date_applied: '2026-12-01', status: 'Applied', interview_stage: '', follow_up_date: '',
  reply_date: '', notes: '', furthest_status: 'Applied', ...over,
});

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

function fake(rows: Application[] = [row('a'), row('b')]): TrackerClient & { list: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn> } {
  return { list: vi.fn().mockResolvedValue(rows), add: vi.fn(), update: vi.fn() } as never;
}

function setup(client: TrackerClient) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ClientProvider client={client}>
      <ApplicationsProvider>{children}</ApplicationsProvider>
    </ClientProvider>
  );
  return renderHook(() => useApplications(), { wrapper });
}

describe('useApplications', () => {
  it('loads rows on mount and flips initialLoad after the first load', async () => {
    const client = fake();
    const { result } = setup(client);
    expect(result.current.loading).toBe(true);
    expect(result.current.initialLoad).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.rows.map((r) => r.id)).toEqual(['a', 'b']);
    expect(result.current.initialLoad).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('never collapses rows without a unique id, and refuses to edit them without a call', async () => {
    const client = fake([row('', { company: 'One' }), row('', { company: 'Two' }), row('a'), row('a', { company: 'Copy' })]);
    const { result } = setup(client);
    await waitFor(() => expect(result.current.loading).toBe(false));
    const rows = result.current.rows;
    expect(rows.map((r) => r.company)).toEqual(['One', 'Two', 'Co a', 'Copy']);
    expect(new Set(rows.map((r) => r.id)).size).toBe(4);
    expect(rows[2].id).toBe('a');
    expect(rows.map(canEdit)).toEqual([false, false, true, false]);
    await act(async () => {
      await expect(result.current.edit(rows[3].id, { kind: 'setStatus', status: 'Offer' })).rejects.toMatchObject({ code: 'not_found' });
    });
    expect(client.update).not.toHaveBeenCalled();
    expect(result.current.rows[2].status).toBe('Applied');
  });

  it('exposes a schema_mismatch on load and ends initialLoad', async () => {
    const client = fake();
    client.list.mockRejectedValue(new TrackerError('schema_mismatch'));
    const { result } = setup(client);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error?.code).toBe('schema_mismatch');
    expect(result.current.initialLoad).toBe(false);
  });

  it('wraps unknown load failures as server and clearError clears', async () => {
    const client = fake();
    client.list.mockRejectedValue(new Error('boom'));
    const { result } = setup(client);
    await waitFor(() => expect(result.current.error?.code).toBe('server'));
    act(() => result.current.clearError());
    expect(result.current.error).toBeNull();
  });

  it('keeps rows visible during a refresh and after a failed one', async () => {
    const client = fake();
    const { result } = setup(client);
    await waitFor(() => expect(result.current.loading).toBe(false));
    const d = deferred<Application[]>();
    client.list.mockReturnValueOnce(d.promise);
    let p!: Promise<void>;
    act(() => { p = result.current.refresh(); });
    expect(result.current.loading).toBe(true);
    expect(result.current.rows).toHaveLength(2);
    await act(async () => { d.reject(new TrackerError('network')); await p; });
    expect(result.current.rows).toHaveLength(2);
    expect(result.current.error?.code).toBe('network');
    expect(result.current.loading).toBe(false);
  });

  it('shows an edit before update resolves, then takes the server row', async () => {
    const client = fake();
    const d = deferred<Application>();
    client.update.mockReturnValue(d.promise);
    const { result } = setup(client);
    await waitFor(() => expect(result.current.loading).toBe(false));
    let p!: Promise<void>;
    act(() => { p = result.current.edit('a', { kind: 'setStatus', status: 'Interviewing' }); });
    expect(result.current.rows[0]!.status).toBe('Interviewing');
    expect(result.current.rows[0]!.furthest_status).toBe('Interviewing');
    expect(client.update).toHaveBeenCalledWith('a', expect.objectContaining({ status: 'Interviewing' }));
    await act(async () => { d.resolve(row('a', { status: 'Interviewing', notes: 'from server' })); await p; });
    expect(result.current.rows[0]!.notes).toBe('from server');
  });

  it('restores the exact previous row, sets error and re-throws when update rejects', async () => {
    const client = fake();
    client.update.mockRejectedValue(new TrackerError('network'));
    const { result } = setup(client);
    await waitFor(() => expect(result.current.loading).toBe(false));
    const before = result.current.rows[0];
    await act(async () => {
      await expect(result.current.edit('a', { kind: 'setStatus', status: 'Offer' })).rejects.toMatchObject({ code: 'network' });
    });
    expect(result.current.rows[0]).toBe(before);
    expect(result.current.error?.code).toBe('network');
  });

  it('does nothing for a no-op edit', async () => {
    const client = fake([row('a', { reply_date: '2026-12-02' })]);
    const { result } = setup(client);
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => { await result.current.edit('a', { kind: 'replyReceived' }); });
    expect(client.update).not.toHaveBeenCalled();
  });

  it('reports bad_request without a network call when planEdit throws', async () => {
    const client = fake();
    const { result } = setup(client);
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => {
      await expect(result.current.edit('a', { kind: 'markApplied' })).rejects.toMatchObject({ code: 'bad_request' });
    });
    expect(result.current.error?.code).toBe('bad_request');
    expect(client.update).not.toHaveBeenCalled();
  });

  it('keeps concurrent edits to different rows independent', async () => {
    const client = fake();
    const da = deferred<Application>();
    const db = deferred<Application>();
    client.update.mockImplementation((id: string) => (id === 'a' ? da.promise : db.promise));
    const { result } = setup(client);
    await waitFor(() => expect(result.current.loading).toBe(false));
    let pa!: Promise<void>, pb!: Promise<void>;
    act(() => {
      pa = result.current.edit('a', { kind: 'setStatus', status: 'Screening' });
      pb = result.current.edit('b', { kind: 'setStatus', status: 'Offer' });
    });
    await act(async () => { db.reject(new TrackerError('server')); await pb.catch(() => {}); });
    expect(result.current.rows[0]!.status).toBe('Screening');
    expect(result.current.rows[1]!.status).toBe('Applied');
    await act(async () => { da.resolve(row('a', { status: 'Screening' })); await pa; });
    expect(result.current.rows.map((r) => r.status)).toEqual(['Screening', 'Applied']);
  });
});

describe('overlapping edits and refresh', () => {
  it('edit 1 failing keeps edit 2 and reverts only edit 1; calls run in order', async () => {
    const client = fake();
    const d1 = deferred<Application>();
    const d2 = deferred<Application>();
    client.update.mockImplementationOnce(() => d1.promise).mockImplementationOnce(() => d2.promise);
    const { result } = setup(client);
    await waitFor(() => expect(result.current.loading).toBe(false));
    let p1!: Promise<void>, p2!: Promise<void>;
    act(() => {
      p1 = result.current.edit('a', { kind: 'setStatus', status: 'Screening' });
      p2 = result.current.edit('a', { kind: 'setText', field: 'notes', value: 'hi' });
    });
    expect(result.current.rows[0]).toMatchObject({ status: 'Screening', notes: 'hi' });
    // Edit 2 waits for edit 1 to settle.
    expect(client.update).toHaveBeenCalledTimes(1);
    const failed = p1.catch((e) => e);
    await act(async () => { d1.reject(new TrackerError('network')); await failed; });
    expect(result.current.rows[0]).toMatchObject({ status: 'Applied', notes: 'hi' });
    expect(client.update).toHaveBeenCalledTimes(2);
    await act(async () => { d2.resolve(row('a', { notes: 'hi' })); await p2; });
    expect(result.current.rows[0]).toMatchObject({ status: 'Applied', notes: 'hi' });
  });

  it('never lets an older response overwrite a newer one for the same row', async () => {
    const client = fake();
    const d1 = deferred<Application>();
    const d2 = deferred<Application>();
    client.update.mockImplementationOnce(() => d1.promise).mockImplementationOnce(() => d2.promise);
    const { result } = setup(client);
    await waitFor(() => expect(result.current.loading).toBe(false));
    let p1!: Promise<void>, p2!: Promise<void>;
    act(() => {
      p1 = result.current.edit('a', { kind: 'setStatus', status: 'Screening' });
      p2 = result.current.edit('a', { kind: 'setStatus', status: 'Interviewing' });
    });
    await act(async () => { d1.resolve(row('a', { status: 'Screening' })); await p1; });
    expect(result.current.rows[0]!.status).toBe('Interviewing');
    await act(async () => { d2.resolve(row('a', { status: 'Interviewing' })); await p2; });
    expect(result.current.rows[0]!.status).toBe('Interviewing');
  });

  it('keeps a pending edit visible when a refresh resolves, and rolls back to fresh data on failure', async () => {
    const client = fake();
    const d = deferred<Application>();
    client.update.mockReturnValue(d.promise);
    const { result } = setup(client);
    await waitFor(() => expect(result.current.loading).toBe(false));
    let p!: Promise<void>;
    act(() => { p = result.current.edit('a', { kind: 'setStatus', status: 'Offer' }); });
    client.list.mockResolvedValueOnce([row('a', { notes: 'fresh' }), row('b')]);
    await act(async () => { await result.current.refresh(); });
    expect(result.current.rows[0]).toMatchObject({ status: 'Offer', notes: 'fresh' });
    const failed = p.catch((e) => e);
    await act(async () => { d.reject(new TrackerError('server')); await failed; });
    expect(result.current.rows[0]).toMatchObject({ status: 'Applied', notes: 'fresh' });
  });
});

describe('ClientProvider', () => {
  it('builds one client per URL and reloads with cleared rows when the URL changes', async () => {
    const clients: Record<string, ReturnType<typeof fake>> = {
      [URL_OK]: fake([row('a')]),
      [URL_2]: fake([row('z')]),
    };
    const makeClient = vi.fn((url: string) => clients[url]!);
    saveSettings({ webAppUrl: URL_OK, ghostedAfterDays: 21 });
    function Probe() {
      const { rows } = useApplications();
      return <p data-testid="ids">{rows.map((r) => r.id).join(',')}</p>;
    }
    const { rerender } = render(
      <ClientProviderFactory makeClient={makeClient}><Probe /></ClientProviderFactory>,
    );
    await waitFor(() => expect(screen.getByTestId('ids').textContent).toBe('a'));
    rerender(<ClientProviderFactory makeClient={makeClient}><Probe /></ClientProviderFactory>);
    expect(makeClient).toHaveBeenCalledTimes(1);
    const d = deferred<Application[]>();
    clients[URL_2]!.list.mockReturnValueOnce(d.promise);
    act(() => saveSettings({ webAppUrl: URL_2, ghostedAfterDays: 21 }));
    await waitFor(() => expect(screen.getByTestId('ids').textContent).toBe(''));
    await act(async () => d.resolve([row('z')]));
    expect(screen.getByTestId('ids').textContent).toBe('z');
    expect(makeClient).toHaveBeenCalledWith(URL_2);
  });

  it('useClient throws without a client', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useClient())).toThrow();
    spy.mockRestore();
  });
});

import { ClientFactoryProvider, type ClientFactory } from '../src/client';
function ClientProviderFactory({ makeClient, children }: { makeClient: ClientFactory; children: ReactNode }) {
  return (
    <ClientFactoryProvider value={makeClient}>
      <ClientProvider>
        <ApplicationsProvider>{children}</ApplicationsProvider>
      </ClientProvider>
    </ClientFactoryProvider>
  );
}

describe('Root wiring', () => {
  it('Refresh calls list() again and the button is enabled once connected', async () => {
    window.location.hash = '#/dashboard';
    saveSettings({ webAppUrl: URL_OK, ghostedAfterDays: 21 });
    const client = fake();
    const user = userEvent.setup();
    render(<App makeClient={() => client} />);
    await waitFor(() => expect(client.list).toHaveBeenCalledTimes(1));
    const button = await screen.findByRole('button', { name: 'Refresh' });
    expect((button as HTMLButtonElement).disabled).toBe(false);
    const d = deferred<Application[]>();
    client.list.mockReturnValueOnce(d.promise);
    await user.click(button);
    await waitFor(() => expect(client.list).toHaveBeenCalledTimes(2));
    const busy = screen.getByRole('button', { name: 'Refreshing' }) as HTMLButtonElement;
    expect(busy.disabled).toBe(true);
    expect(busy.getAttribute('aria-busy')).toBe('true');
    await act(async () => d.resolve([row('a')]));
    expect((await screen.findByRole('button', { name: 'Refresh' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('shares one fetch across tabs', async () => {
    window.location.hash = '#/dashboard';
    saveSettings({ webAppUrl: URL_OK, ghostedAfterDays: 21 });
    const client = fake();
    const user = userEvent.setup();
    render(<App makeClient={() => client} />);
    await user.click(screen.getByRole('link', { name: 'Applications' }));
    await screen.findByRole('heading', { name: 'Applications' });
    expect(client.list).toHaveBeenCalledTimes(1);
  });
});
