import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TrackerError, TRACKER_ERROR_MESSAGES, type Application } from '@jat/shared';
import { MemoryRouter } from 'react-router';
import { ApplicationsProvider } from '../src/data/ApplicationsProvider';
import { ClientProvider } from '../src/data/ClientContext';
import { ToastProvider } from '../src/components/ui/Toast';
import { Dashboard } from '../src/pages/Dashboard';
import { saveSettings } from '../src/settings';
import { app, fakeClient, FIXTURE_ROWS, type FakeClient } from './fixtures';

/** Interaction tests on Acme (39 days, past the default 21) keep it Applied: ghosting has its own tests. */
const noAutoGhost = () => saveSettings({ webAppUrl: 'https://script.google.com/macros/s/abc/exec', ghostedAfterDays: 365 });

function renderDashboard(client: FakeClient = fakeClient()) {
  render(
    <MemoryRouter initialEntries={['/dashboard']}>
    <ToastProvider>
      <ClientProvider client={client}>
        <ApplicationsProvider>
          <Dashboard />
        </ApplicationsProvider>
      </ClientProvider>
    </ToastProvider>
    </MemoryRouter>,
  );
  return client;
}

/** The accessible (final) value of a stat tile; the visible digits may still be counting up. */
const statValue = (name: string) => screen.getByRole('group', { name }).querySelector('.sr-only')?.textContent;

const loaded = () => screen.findByRole('group', { name: 'Applications' });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 10, 12));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Dashboard', () => {
  it('shows the fixture stats in the five tiles', async () => {
    renderDashboard();
    await loaded();
    expect(statValue('Applications')).toBe('6');
    expect(statValue('Response rate')).toBe('50%');
    expect(statValue('Median reply time')).toBe('7 days');
    expect(statValue('Ghosted')).toBe('1');
    expect(statValue('Active interviews')).toBe('1');
  });

  it('lists awaiting replies oldest first with days waiting', async () => {
    noAutoGhost();
    renderDashboard();
    await loaded();
    const list = screen.getByRole('region', { name: /Awaiting reply/ });
    const items = within(list).getAllByRole('listitem');
    expect(items.map((li) => li.textContent)).toEqual([
      expect.stringContaining('Acme'),
      expect.stringContaining('Globex'),
    ]);
    expect(items[0]!.textContent).toContain('39 days');
    expect(items[1]!.textContent).toContain('9 days');
  });

  it('shows due follow-ups', async () => {
    renderDashboard();
    await loaded();
    const list = screen.getByRole('region', { name: /Follow-ups due/ });
    expect(within(list).getAllByRole('listitem').map((li) => li.textContent)).toEqual([expect.stringContaining('Umbrella')]);
  });

  it('marks a saved application as applied from the saved list', async () => {
    const client = renderDashboard();
    client.update.mockImplementation(async (id: string, changes: Partial<Application>) => ({
      ...FIXTURE_ROWS.find((r) => r.id === id)!,
      ...changes,
    }));
    await loaded();
    const user = userEvent.setup();
    const saved = screen.getByRole('region', { name: /Saved to apply/ });
    expect(within(saved).getByText('Stark')).toBeTruthy();
    await user.click(within(saved).getByRole('button', { name: 'Mark as applied' }));
    expect(client.update).toHaveBeenCalledWith('F', { status: 'Applied', date_applied: '2026-12-10' });
    // F now waits for a reply.
    await waitFor(() =>
      expect(within(screen.getByRole('region', { name: /Awaiting reply/ })).getByText('Stark')).toBeTruthy(),
    );
  });

  it('toasts, keeps the row and retries the same action when an edit fails', async () => {
    noAutoGhost();
    const client = renderDashboard();
    client.update.mockRejectedValueOnce(new TrackerError('network'));
    await loaded();
    const user = userEvent.setup();
    const saved = screen.getByRole('region', { name: /Saved to apply/ });
    await user.click(within(saved).getByRole('button', { name: 'Mark as applied' }));
    const toast = await screen.findByText(/Couldn't save — change undone/);
    expect(toast.textContent).toContain(TRACKER_ERROR_MESSAGES.network);
    expect(within(saved).getByText('Stark')).toBeTruthy();
    client.update.mockResolvedValueOnce({ ...FIXTURE_ROWS[5], status: 'Applied', date_applied: '2026-12-10' });
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(client.update).toHaveBeenCalledTimes(2);
    expect(client.update).toHaveBeenLastCalledWith('F', { status: 'Applied', date_applied: '2026-12-10' });
  });

  async function openReply() {
    noAutoGhost();
    const client = renderDashboard();
    client.update.mockImplementation(async (id: string, changes: Partial<Application>) => ({
      ...FIXTURE_ROWS.find((r) => r.id === id)!,
      ...changes,
    }));
    await loaded();
    const user = userEvent.setup();
    const awaiting = screen.getByRole('region', { name: /Awaiting reply/ });
    await user.click(within(awaiting).getByRole('button', { name: /Actions for Acme/ }));
    await user.click(screen.getByRole('menuitem', { name: 'Reply received…' }));
    return { client, user, dialog: screen.getByRole('dialog', { name: 'Reply received — new status?' }) };
  }

  it('reply received asks for the new status and sends one edit', async () => {
    const { client, user, dialog } = await openReply();
    expect(client.update).not.toHaveBeenCalled();
    // The row stays put while the user decides.
    expect(within(screen.getByRole('region', { name: /Awaiting reply/ })).getByText('Acme')).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: /Interviewing/ }));
    expect(client.update).toHaveBeenCalledOnce();
    expect(client.update).toHaveBeenCalledWith('A', { status: 'Interviewing', reply_date: '2026-12-10' });
  });

  it('reply received can keep the status as Applied', async () => {
    const { client, user, dialog } = await openReply();
    await user.click(within(dialog).getByRole('button', { name: 'Keep as Applied' }));
    expect(client.update).toHaveBeenCalledOnce();
    expect(client.update).toHaveBeenCalledWith('A', { reply_date: '2026-12-10' });
  });

  it('reply received then Withdrawn records the reply first, then the status', async () => {
    const { client, user, dialog } = await openReply();
    await user.click(within(dialog).getByRole('button', { name: /Withdrawn/ }));
    await waitFor(() => expect(client.update).toHaveBeenCalledTimes(2));
    expect(client.update.mock.calls).toEqual([
      ['A', { reply_date: '2026-12-10' }],
      ['A', { status: 'Withdrawn' }],
    ]);
  });

  it('Esc on reply received sends nothing and returns focus', async () => {
    const { client, user } = await openReply();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(client.update).not.toHaveBeenCalled();
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Actions for Acme');
  });

  it('opens the details when a needs-attention row is clicked', async () => {
    noAutoGhost();
    renderDashboard();
    await loaded();
    const user = userEvent.setup();
    await user.click(within(screen.getByRole('region', { name: /Awaiting reply/ })).getByText('Globex'));
    const dialog = await screen.findByRole('dialog', { name: 'Globex' });
    expect(within(dialog).getByText('SRE')).toBeTruthy();
  });

  it('changes status from the row actions, marking the current one', async () => {
    const client = renderDashboard();
    client.update.mockImplementation(async (id: string, changes: Partial<Application>) => ({
      ...FIXTURE_ROWS.find((r) => r.id === id)!,
      ...changes,
    }));
    await loaded();
    const user = userEvent.setup();
    const due = screen.getByRole('region', { name: /Follow-ups due/ });
    await user.click(within(due).getByRole('button', { name: /Actions for Umbrella/ }));
    await user.click(screen.getByRole('menuitem', { name: 'Change status…' }));
    const dialog = screen.getByRole('dialog', { name: 'Change status' });
    expect(within(dialog).getByRole('button', { name: /Interviewing/ }).getAttribute('aria-current')).toBe('true');
    await user.click(within(dialog).getByRole('button', { name: /Offer/ }));
    expect(client.update).toHaveBeenCalledWith('D', { status: 'Offer' });
  });

  it('sets and clears a follow-up date', async () => {
    const client = renderDashboard();
    client.update.mockImplementation(async (id: string, changes: Partial<Application>) => ({
      ...FIXTURE_ROWS.find((r) => r.id === id)!,
      ...changes,
    }));
    await loaded();
    const user = userEvent.setup();
    const awaiting = screen.getByRole('region', { name: /Awaiting reply/ });
    const trigger = within(awaiting).getByRole('button', { name: /Actions for Globex/ });
    await user.click(trigger);
    await user.click(screen.getByRole('menuitem', { name: 'Set follow-up…' }));
    const input = screen.getByLabelText('Follow-up date');
    await user.clear(input);
    await user.type(input, '2026-12-15');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(client.update).toHaveBeenCalledWith('B', { follow_up_date: '2026-12-15' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('edits interview stage and notes', async () => {
    const client = renderDashboard();
    client.update.mockImplementation(async (id: string, changes: Partial<Application>) => ({
      ...FIXTURE_ROWS.find((r) => r.id === id)!,
      ...changes,
    }));
    await loaded();
    const user = userEvent.setup();
    const due = screen.getByRole('region', { name: /Follow-ups due/ });
    await user.click(within(due).getByRole('button', { name: /Actions for Umbrella/ }));
    await user.click(screen.getByRole('menuitem', { name: 'Edit stage & notes…' }));
    await user.type(screen.getByLabelText('Interview stage'), 'Onsite');
    await user.type(screen.getByLabelText('Notes'), 'Bring laptop');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(client.update).toHaveBeenCalledWith('D', { interview_stage: 'Onsite' });
    expect(client.update).toHaveBeenCalledWith('D', { notes: 'Bring laptop' });
  });

  it('expands a list beyond five items with Show all', async () => {
    const many = Array.from({ length: 7 }, (_, i) => app({ id: `s${i}`, company: `Saved ${i}`, status: 'Saved', furthest_status: 'Saved' }));
    renderDashboard(fakeClient(many));
    await loaded();
    const user = userEvent.setup();
    const saved = screen.getByRole('region', { name: /Saved to apply/ });
    expect(within(saved).getAllByRole('listitem')).toHaveLength(5);
    await user.click(within(saved).getByRole('button', { name: 'Show all (7)' }));
    expect(within(saved).getAllByRole('listitem')).toHaveLength(7);
    // Revealed rows fade in with fill `backwards`, never `both`: a filled animation would leave a
    // stacking context that traps their ⋯ menu under the next row.
    const revealed = within(saved).getAllByRole('listitem').slice(5).map((li) => li.firstElementChild as HTMLElement);
    expect(revealed.map((el) => el.style.animationFillMode)).toEqual(['backwards', 'backwards']);
  });

  it('with zero rows, shows the empty state and leaves out the tiles and charts with nothing to show', async () => {
    renderDashboard(fakeClient([]));
    await loaded();
    expect(statValue('Applications')).toBe('0');
    expect(screen.queryByRole('group', { name: 'Response rate' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Median reply time' })).toBeNull();
    expect(screen.getByText('Save your first application with the browser extension')).toBeTruthy();
    for (const chart of ['Applications per week', 'Pipeline', 'Response rate by source']) {
      expect(screen.queryByRole('region', { name: chart })).toBeNull();
    }
  });

  it('with only saved applications, shows just the saved list and the tiles that have data', async () => {
    renderDashboard(fakeClient([FIXTURE_ROWS[5]!]));
    await loaded();
    expect(screen.queryByRole('group', { name: 'Response rate' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Response rate by source' })).toBeNull();
    expect(screen.queryByRole('region', { name: /Follow-ups due/ })).toBeNull();
    expect(screen.queryByRole('region', { name: /Awaiting reply/ })).toBeNull();
    expect(screen.getByRole('region', { name: /Saved to apply/ })).toBeTruthy();
  });

  it('leaves out an empty list and lets the one beside it take the row', async () => {
    noAutoGhost();
    renderDashboard(fakeClient(FIXTURE_ROWS.filter((r) => r.id !== 'D'))); // D is the only follow-up
    await loaded();
    expect(screen.queryByRole('region', { name: /Follow-ups due/ })).toBeNull();
    expect(screen.getByRole('region', { name: /Awaiting reply/ }).className).toContain('md:flex-1');
  });

  it('says all clear when no list has anything', async () => {
    renderDashboard(fakeClient([app({ id: 'X', company: 'Done Co', status: 'Rejected', date_applied: '2026-11-01', reply_date: '2026-11-05' })]));
    await loaded();
    expect(screen.getByText('Nothing needs you right now. Nice.')).toBeTruthy();
  });

  it('shows skeletons while the first load is in flight', async () => {
    const client = fakeClient();
    let resolve!: (rows: Application[]) => void;
    client.list.mockReturnValue(new Promise((r) => (resolve = r)));
    renderDashboard(client);
    expect(screen.getByLabelText('Loading dashboard')).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Applications' })).toBeNull();
    await act(async () => resolve(FIXTURE_ROWS));
    expect(screen.queryByLabelText('Loading dashboard')).toBeNull();
  });

  it('gives every chart a text alternative', async () => {
    renderDashboard();
    await loaded();
    expect(screen.getByRole('table', { name: 'Applications per week' })).toBeTruthy();
    const pipeline = screen.getByRole('table', { name: 'Pipeline' });
    expect(pipeline.textContent).toContain('Rejected');
    expect(screen.getByRole('table', { name: 'Response rate by source' }).textContent).toContain('33%');
  });

  it('shows the schema_mismatch message with the README update link', async () => {
    const client = fakeClient();
    client.list.mockRejectedValue(new TrackerError('schema_mismatch'));
    renderDashboard(client);
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain(TRACKER_ERROR_MESSAGES.schema_mismatch);
    expect(within(alert).getByRole('link', { name: /update steps/i }).getAttribute('href')).toBe(
      'https://github.com/m0liveira/job-application-tracker#updating-the-script',
    );
  });

  it('offers Retry and Dismiss for other errors and shows the friendly message', async () => {
    const client = fakeClient();
    client.list.mockRejectedValueOnce(new TrackerError('network', 'fetch failed: ECONNRESET'));
    renderDashboard(client);
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain(TRACKER_ERROR_MESSAGES.network);
    expect(alert.textContent).not.toContain('ECONNRESET');
    const user = userEvent.setup();
    await user.click(within(alert).getByRole('button', { name: 'Retry' }));
    await loaded();
    expect(client.list).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
