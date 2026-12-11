import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TrackerError } from '@jat/shared';
import { MemoryRouter } from 'react-router';
import { ApplicationsProvider } from '../src/data/ApplicationsProvider';
import { ClientProvider } from '../src/data/ClientContext';
import { useApplications } from '../src/data/useApplications';
import { ToastProvider } from '../src/components/ui/Toast';
import { Dashboard } from '../src/pages/Dashboard';
import { saveSettings } from '../src/settings';
import { app, fakeClient, type FakeClient } from './fixtures';

let api: ReturnType<typeof useApplications> | null = null;
function Spy() {
  api = useApplications();
  return null;
}

function renderDashboard(client: FakeClient) {
  render(
    <MemoryRouter initialEntries={['/dashboard']}>
    <ToastProvider>
      <ClientProvider client={client}>
        <ApplicationsProvider>
          <Spy />
          <Dashboard />
        </ApplicationsProvider>
      </ClientProvider>
    </ToastProvider>
    </MemoryRouter>,
  );
}

const loaded = () => screen.findByRole('group', { name: 'Applications' });
const ghostCalls = (client: FakeClient) => client.update.mock.calls.filter(([, c]) => c.status === 'Ghosted');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 10, 12));
});

afterEach(() => {
  vi.useRealTimers();
  api = null;
});

describe('Ghosting on load', () => {
  it('marks Applied rows past the setting as Ghosted and takes them out of Awaiting reply', async () => {
    const client = fakeClient();
    renderDashboard(client);
    await loaded();
    await waitFor(() => expect(client.update).toHaveBeenCalledWith('A', { status: 'Ghosted' }));
    expect(ghostCalls(client)).toHaveLength(1);
    const awaiting = screen.getByRole('region', { name: /Awaiting reply/ });
    await waitFor(() => expect(within(awaiting).queryByText('Acme')).toBeNull());
    expect(within(awaiting).getByText('Globex')).toBeTruthy();
    expect(api!.rows.find((r) => r.id === 'A')).toMatchObject({ status: 'Ghosted' });
    expect(screen.getByRole('group', { name: 'Ghosted' }).querySelector('.sr-only')?.textContent).toBe('1');
  });

  it('uses the ghosted-after setting', async () => {
    saveSettings({ webAppUrl: 'https://script.google.com/macros/s/abc/exec', ghostedAfterDays: 60 });
    const client = fakeClient();
    renderDashboard(client);
    await loaded();
    await act(async () => {});
    expect(ghostCalls(client)).toHaveLength(0);
  });

  it('tries a failing row once per load, not in a loop, and again after a refresh', async () => {
    const client = fakeClient();
    client.update.mockRejectedValue(new TrackerError('server'));
    renderDashboard(client);
    await loaded();
    await waitFor(() => expect(ghostCalls(client)).toHaveLength(1));
    await act(async () => {});
    expect(ghostCalls(client)).toHaveLength(1);
    await act(async () => api!.refresh());
    await waitFor(() => expect(ghostCalls(client)).toHaveLength(2));
  });
});

describe('A late reply on a ghosted application', () => {
  it('offers "Back to Applied", which records the reply and the status', async () => {
    const ghost = app({
      id: 'X', company: 'Quiet Co', role: 'Designer', status: 'Ghosted', furthest_status: 'Ghosted',
      date_applied: '2026-10-01', follow_up_date: '2026-12-09',
    });
    const client = fakeClient([ghost]);
    renderDashboard(client);
    await loaded();
    const user = userEvent.setup();
    const followUps = screen.getByRole('region', { name: /Follow-ups due/ });
    expect(within(followUps).getByText('Ghosted')).toBeTruthy();
    await user.click(within(followUps).getByRole('button', { name: /Actions for Quiet Co/ }));
    await user.click(screen.getByRole('menuitem', { name: 'Reply received…' }));
    const dialog = screen.getByRole('dialog', { name: 'Reply received — new status?' });
    expect(within(dialog).queryByRole('button', { name: /Keep as/ })).toBeNull();
    await user.click(within(dialog).getByRole('button', { name: 'Back to Applied' }));
    await waitFor(() => expect(client.update).toHaveBeenCalledTimes(2));
    expect(client.update.mock.calls).toEqual([
      ['X', { reply_date: '2026-12-10' }],
      ['X', { status: 'Applied' }],
    ]);
  });
});
