import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { createClient, TrackerError, TRACKER_ERROR_MESSAGES, type TrackerClient } from '@jat/shared';
import { Connect } from '../src/pages/Connect';
import { ClientFactoryProvider, type ClientFactory } from '../src/client';
import { loadSettings, saveSettings } from '../src/settings';

const URL_OK = 'https://script.google.com/macros/s/abc/exec';

function fakeClient(list: TrackerClient['list'] = vi.fn(async () => [])): TrackerClient {
  return { list, add: vi.fn(), update: vi.fn() } as unknown as TrackerClient;
}

function setup(makeClient: ClientFactory = vi.fn(() => fakeClient())) {
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <ClientFactoryProvider value={makeClient}>
        <Connect />
      </ClientFactoryProvider>
    </MemoryRouter>,
  );
  return { user, makeClient, input: screen.getByLabelText(/web app url/i) };
}

describe('Connect', () => {
  it('shows the headline and links to the README setup section', () => {
    setup();
    expect(screen.getByRole('heading', { name: 'Connect your sheet' })).toBeTruthy();
    const link = screen.getByRole('link', { name: /setup guide/i });
    expect(link.getAttribute('href')).toBe('https://github.com/m0liveira/job-application-tracker#setup');
    expect(screen.getByRole('link', { name: 'What is Job Tracker?' }).getAttribute('href')).toBe('/');
  });

  it('rejects a spreadsheet URL with the not_tracker message, without any fetch', async () => {
    const fetchSpy = vi.fn();
    const makeClient = vi.fn((url: string) => createClient(url, fetchSpy as unknown as typeof fetch));
    const { user, input } = setup(makeClient);
    await user.type(input, 'https://docs.google.com/spreadsheets/d/abc/edit');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(TRACKER_ERROR_MESSAGES.not_tracker)).toBeTruthy();
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(makeClient).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(loadSettings().webAppUrl).toBeNull();
  });

  it('shows the unreachable_script message when the browser cannot open the script', async () => {
    const fetchImpl = (async () => {
      throw new TypeError('Failed to fetch');
    }) as unknown as typeof fetch;
    const { user, input } = setup(vi.fn((url: string) => createClient(url, fetchImpl)));
    await user.type(input, URL_OK);
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(TRACKER_ERROR_MESSAGES.unreachable_script)).toBeTruthy();
    expect(screen.queryByText(/Failed to fetch/)).toBeNull();
  });

  it('saves the settings after a successful list()', async () => {
    saveSettings({ webAppUrl: null, ghostedAfterDays: 30 });
    const client = fakeClient();
    const { user, input, makeClient } = setup(vi.fn(() => client));
    await user.type(input, `  ${URL_OK} `);
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await vi.waitFor(() => expect(loadSettings()).toEqual({ webAppUrl: URL_OK, ghostedAfterDays: 30 }));
    expect(makeClient).toHaveBeenCalledWith(URL_OK);
    expect(client.list).toHaveBeenCalledOnce();
  });

  it('Test reports success without saving', async () => {
    const client = fakeClient(vi.fn(async () => [{} as never, {} as never]));
    const { user, input } = setup(vi.fn(() => client));
    await user.type(input, URL_OK);
    await user.click(screen.getByRole('button', { name: 'Test' }));
    expect(await screen.findByText(/connected.*2 applications/i)).toBeTruthy();
    expect(loadSettings().webAppUrl).toBeNull();
  });

  it('shows the shared message for a failed list(), never err.message', async () => {
    const client = fakeClient(vi.fn(async () => Promise.reject(new TrackerError('schema_mismatch', 'raw server text'))));
    const { user, input } = setup(vi.fn(() => client));
    await user.type(input, URL_OK);
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(TRACKER_ERROR_MESSAGES.schema_mismatch)).toBeTruthy();
    expect(screen.queryByText('raw server text')).toBeNull();
    expect(loadSettings().webAppUrl).toBeNull();
  });
});
