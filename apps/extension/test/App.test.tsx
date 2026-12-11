import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createClient, TrackerError, TRACKER_ERROR_MESSAGES } from '@jat/shared';
import type { Application, TrackerClient } from '@jat/shared';
import { App, type PopupDeps } from '../src/popup/App';
import { DASHBOARD_URL } from '../src/popup/config';

const URL_OK = 'https://script.google.com/macros/s/abc/exec';
const JOB = 'https://www.linkedin.com/jobs/view/123/?trk=abc';
const TODAY = '2026-12-10';

function row(over: Partial<Application> = {}): Application {
  return {
    id: 'r1', company: 'Acme', role: 'Backend Engineer', link: 'https://www.linkedin.com/jobs/view/123/', source: 'LinkedIn',
    location: '', salary_range: '', date_applied: '2026-12-02', status: 'Applied', interview_stage: '',
    follow_up_date: '', reply_date: '', notes: '', furthest_status: 'Applied', ...over,
  };
}

function fakeClient(over: Partial<TrackerClient> = {}): TrackerClient {
  return {
    list: vi.fn(async () => []),
    add: vi.fn(async (r) => ({ ...r, id: 'new', furthest_status: r.status })),
    update: vi.fn(),
    ...over,
  } as TrackerClient;
}

function setup(
  opts: { stored?: string | null; client?: TrackerClient; makeClient?: PopupDeps['makeClient']; tab?: Awaited<ReturnType<PopupDeps['getTabInfo']>> } = {},
) {
  const client = opts.client ?? fakeClient();
  const deps: PopupDeps = {
    getTabInfo: vi.fn(async () =>
      opts.tab ?? {
        url: JOB,
        extracted: { company: 'Acme', role: 'Backend Engineer', location: 'Lisbon, PT', salary_range: 'EUR 40,000–55,000 / year' },
      },
    ),
    storage: { get: vi.fn(async () => (opts.stored === undefined ? URL_OK : opts.stored)), set: vi.fn(async () => {}) },
    makeClient: opts.makeClient ?? vi.fn(() => client),
    today: () => TODAY,
    close: vi.fn(),
  };
  const user = userEvent.setup();
  render(<App deps={deps} />);
  return { deps, client, user };
}

describe('App', () => {
  it('shows the setup panel when no web app URL is stored', async () => {
    setup({ stored: null });
    expect(await screen.findByRole('heading', { name: /connect your sheet/i })).toBeTruthy();
    expect(screen.getByLabelText(/web app url/i)).toBeTruthy();
  });

  it('rejects a spreadsheet URL with the not_tracker message without calling fetch', async () => {
    const fetchSpy = vi.fn();
    const makeClient = vi.fn((url: string) => createClient(url, fetchSpy as unknown as typeof fetch));
    const { user } = setup({ stored: null, makeClient });
    await user.type(await screen.findByLabelText(/web app url/i), 'https://docs.google.com/spreadsheets/d/abc/edit');
    await user.click(screen.getByRole('button', { name: /test connection/i }));
    expect(await screen.findByText(TRACKER_ERROR_MESSAGES.not_tracker)).toBeTruthy();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(makeClient).not.toHaveBeenCalled();
  });

  it('shows the unreachable_script message when the script cannot be opened', async () => {
    const fetchImpl = (async () => {
      throw new TypeError('Failed to fetch');
    }) as unknown as typeof fetch;
    const { user } = setup({ stored: null, makeClient: vi.fn((url: string) => createClient(url, fetchImpl)) });
    await user.type(await screen.findByLabelText(/web app url/i), URL_OK);
    await user.click(screen.getByRole('button', { name: /test connection/i }));
    expect(await screen.findByText(TRACKER_ERROR_MESSAGES.unreachable_script)).toBeTruthy();
  });

  it('saves the URL after a successful test connection and continues to the preview', async () => {
    const { user, deps, client } = setup({ stored: null });
    await user.type(await screen.findByLabelText(/web app url/i), URL_OK);
    await user.click(screen.getByRole('button', { name: /test connection/i }));
    expect(await screen.findByDisplayValue('Acme')).toBeTruthy();
    expect(client.list).toHaveBeenCalled();
    expect(deps.storage.set).toHaveBeenCalledWith(URL_OK);
  });

  it('fills the preview from the stored URL and extracted data', async () => {
    setup();
    expect(((await screen.findByLabelText('Company')) as HTMLInputElement).value).toBe('Acme');
    expect((screen.getByLabelText('Role') as HTMLInputElement).value).toBe('Backend Engineer');
    expect((screen.getByLabelText('Location') as HTMLInputElement).value).toBe('Lisbon, PT');
    expect((screen.getByLabelText('Salary') as HTMLInputElement).value).toBe('EUR 40,000–55,000 / year');
    expect((screen.getByLabelText('Applied on') as HTMLInputElement).value).toBe(TODAY);
    expect(screen.getByText('LinkedIn')).toBeTruthy();
    expect(screen.getByTitle('https://www.linkedin.com/jobs/view/123/')).toBeTruthy();
  });

  it('shows the duplicate notice when Save returns a duplicate error, and Save anyway forces', async () => {
    const add = vi
      .fn()
      .mockRejectedValueOnce(new TrackerError('duplicate', 'raw server text', row()))
      .mockResolvedValueOnce(row({ id: 'r2' }));
    const { user } = setup({ client: fakeClient({ add }) });
    await screen.findByDisplayValue('Acme');
    await user.click(screen.getByRole('button', { name: /^save$/i }));
    expect(await screen.findByText(/already in your tracker/i)).toBeTruthy();
    expect(screen.getByText(/applied 2 Dec/)).toBeTruthy();
    expect(screen.queryByText('raw server text')).toBeNull();
    await user.click(screen.getByRole('button', { name: /save anyway/i }));
    expect(add).toHaveBeenLastCalledWith(expect.objectContaining({ company: 'Acme' }), { force: true });
    expect(await screen.findByText(/saved to your tracker/i)).toBeTruthy();
  });

  it('shows the duplicate notice before Save when the list already has the job', async () => {
    const client = fakeClient({ list: vi.fn(async () => [row({ status: 'Saved', date_applied: '' })]) });
    setup({ client });
    expect(await screen.findByText(/already in your tracker/i)).toBeTruthy();
    expect(screen.getByText(/saved$/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /save anyway/i })).toBeTruthy();
  });

  it('keeps the form and offers Retry on a network error, then shows the saved state', async () => {
    const add = vi.fn().mockRejectedValueOnce(new TrackerError('network', 'TypeError: failed')).mockResolvedValueOnce(row());
    const { user } = setup({ client: fakeClient({ add }) });
    await screen.findByDisplayValue('Acme');
    await user.click(screen.getByRole('button', { name: /^save$/i }));
    expect(await screen.findByText(TRACKER_ERROR_MESSAGES.network)).toBeTruthy();
    expect(screen.getByDisplayValue('Acme')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /retry/i }));
    expect(await screen.findByText(/saved to your tracker/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: /open dashboard/i }).getAttribute('href')).toBe(DASHBOARD_URL);
  });

  it('submits on Enter in a field and saves edited values', async () => {
    const { user, client } = setup();
    const company = await screen.findByLabelText('Company');
    await user.clear(company);
    await user.type(company, 'Globex{Enter}');
    await waitFor(() => expect(client.add).toHaveBeenCalledWith(expect.objectContaining({ company: 'Globex', status: 'Applied' }), undefined));
  });

  it('saves as Saved with no date after switching the toggle', async () => {
    const { user, client } = setup();
    await screen.findByDisplayValue('Acme');
    await user.click(screen.getByRole('radio', { name: 'Saved' }));
    await user.click(screen.getByRole('button', { name: /^save$/i }));
    await waitFor(() =>
      expect(client.add).toHaveBeenCalledWith(expect.objectContaining({ status: 'Saved', date_applied: '' }), undefined),
    );
  });

  it.each(['schema_mismatch', 'not_tracker'] as const)('shows a %s list failure as a banner and disables Save', async (code) => {
    const client = fakeClient({ list: vi.fn(async () => { throw new TrackerError(code, 'raw text'); }) });
    setup({ client });
    expect(await screen.findByText(TRACKER_ERROR_MESSAGES[code])).toBeTruthy();
    expect(screen.queryByText('raw text')).toBeNull();
    expect((screen.getByRole('button', { name: /^save$/i }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByDisplayValue('Acme')).toBeTruthy();
  });

  it('shows an unreachable_script list failure but still lets Save try', async () => {
    const client = fakeClient({ list: vi.fn(async () => { throw new TrackerError('unreachable_script'); }) });
    const { user } = setup({ client });
    expect(await screen.findByText(TRACKER_ERROR_MESSAGES.unreachable_script)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /^save$/i }));
    await waitFor(() => expect(client.add).toHaveBeenCalled());
  });

  it('keeps a network list failure silent and non-blocking', async () => {
    const client = fakeClient({ list: vi.fn(async () => { throw new TrackerError('network'); }) });
    const { user } = setup({ client });
    await screen.findByDisplayValue('Acme');
    await waitFor(() => expect(client.list).toHaveBeenCalled());
    expect(screen.queryByRole('alert')).toBeNull();
    await user.click(screen.getByRole('button', { name: /^save$/i }));
    await waitFor(() => expect(client.add).toHaveBeenCalled());
  });

  it('lets the link and source be edited and saves them', async () => {
    const { user, client } = setup();
    const link = (await screen.findByLabelText('Link')) as HTMLInputElement;
    expect(link.value).toBe('https://www.linkedin.com/jobs/view/123/');
    const source = screen.getByLabelText('Source') as HTMLInputElement;
    expect(source.value).toBe('LinkedIn');
    await user.clear(link);
    await user.type(link, 'https://jobs.lever.co/acme/9?utm_source=x');
    await user.clear(source);
    await user.type(source, 'Referral');
    await user.click(screen.getByRole('button', { name: /^save$/i }));
    await waitFor(() =>
      expect(client.add).toHaveBeenCalledWith(
        expect.objectContaining({ link: 'https://jobs.lever.co/acme/9', source: 'Referral' }),
        undefined,
      ),
    );
  });

  it('re-runs the duplicate check when the link is edited', async () => {
    const existing = row({ link: 'https://jobs.lever.co/acme/9' });
    const client = fakeClient({ list: vi.fn(async () => [existing]) });
    const { user } = setup({ client });
    const link = (await screen.findByLabelText('Link')) as HTMLInputElement;
    await waitFor(() => expect(client.list).toHaveBeenCalled());
    expect(screen.queryByText(/already in your tracker/i)).toBeNull();
    await user.clear(link);
    await user.type(link, 'https://jobs.lever.co/acme/9?lever-source=x');
    expect(await screen.findByText(/already in your tracker/i)).toBeTruthy();
    await user.clear(link);
    await user.type(link, 'https://jobs.lever.co/acme/10');
    await waitFor(() => expect(screen.queryByText(/already in your tracker/i)).toBeNull());
    expect(screen.getByRole('button', { name: /^save$/i })).toBeTruthy();
  });

  it('closes the window on Escape', async () => {
    const { user, deps } = setup();
    await screen.findByDisplayValue('Acme');
    await user.keyboard('{Escape}');
    expect(deps.close).toHaveBeenCalled();
  });

  it('shows an empty preview with the tab URL when extraction failed', async () => {
    setup({ tab: { url: 'https://example.com/job', extracted: null } });
    expect(await screen.findByTitle('https://example.com/job')).toBeTruthy();
    expect((screen.getByLabelText('Company') as HTMLInputElement).value).toBe('');
    expect(screen.getByText('example.com')).toBeTruthy();
  });
});
