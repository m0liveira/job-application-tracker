import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TrackerError, type Application, type TrackerClient } from '@jat/shared';
import { App } from '../src/App';
import { ApplicationsProvider } from '../src/data/ApplicationsProvider';
import { ClientProvider, useClient } from '../src/data/ClientContext';
import { useApplications } from '../src/data/useApplications';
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
    window.location.hash = '#/';
    saveSettings({ webAppUrl: URL_OK, ghostedAfterDays: 21 });
    const client = fake();
    const user = userEvent.setup();
    render(<App makeClient={() => client} />);
    await waitFor(() => expect(client.list).toHaveBeenCalledTimes(1));
    const button = await screen.findByRole('button', { name: 'Refresh' });
    await user.click(button);
    await waitFor(() => expect(client.list).toHaveBeenCalledTimes(2));
  });

  it('shares one fetch across tabs', async () => {
    window.location.hash = '#/';
    saveSettings({ webAppUrl: URL_OK, ghostedAfterDays: 21 });
    const client = fake();
    const user = userEvent.setup();
    render(<App makeClient={() => client} />);
    await user.click(screen.getByRole('link', { name: 'Applications' }));
    await screen.findByRole('heading', { name: 'Applications' });
    expect(client.list).toHaveBeenCalledTimes(1);
  });
});
