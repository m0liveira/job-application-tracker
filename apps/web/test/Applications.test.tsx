import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createHashRouter, RouterProvider } from 'react-router';
import type { Application } from '@jat/shared';
import { ApplicationsProvider } from '../src/data/ApplicationsProvider';
import { ClientProvider } from '../src/data/ClientContext';
import { ToastProvider } from '../src/components/ui/Toast';
import { Applications } from '../src/pages/Applications';
import { saveSettings } from '../src/settings';
import { app, fakeClient, FIXTURE_ROWS, type FakeClient } from './fixtures';

const ROWS: Application[] = [
  ...FIXTURE_ROWS.map((r) =>
    r.id === 'A' ? { ...r, link: 'https://jobs.example/acme', location: 'Lisbon, PT', salary_range: 'EUR 40k' } : r,
  ),
  app({ id: 'H', company: 'Acme Corp', role: 'ACME tools', date_applied: '2026-12-05' }),
];

function renderAt(hash: string, client: FakeClient = fakeClient(ROWS)) {
  window.location.hash = hash;
  const router = createHashRouter([{ path: 'applications', element: <Applications /> }]);
  render(
    <ToastProvider>
      <ClientProvider client={client}>
        <ApplicationsProvider>
          <RouterProvider router={router} />
        </ApplicationsProvider>
      </ClientProvider>
    </ToastProvider>,
  );
  client.update.mockImplementation(async (id: string, changes: Partial<Application>) => ({
    ...ROWS.find((r) => r.id === id)!,
    ...changes,
  }));
  return client;
}

const table = () => screen.findByRole('table', { name: 'Applications' });
const companies = () =>
  within(screen.getByRole('table', { name: 'Applications' }))
    .getAllByRole('row')
    .slice(1)
    .map((tr) => within(tr).getAllByRole('cell')[0]!.textContent);
const query = () => new URLSearchParams(window.location.hash.split('?')[1] ?? '');

beforeEach(() => {
  // These tests are about the list: keep the old Applied rows Applied (ghosting on load has its own tests).
  saveSettings({ webAppUrl: 'https://script.google.com/macros/s/abc/exec', ghostedAfterDays: 365 });
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 10, 12));
});

afterEach(() => {
  vi.useRealTimers();
  window.location.hash = '';
});

describe('Applications', () => {
  it('lists every row newest first, Saved (no date) last, with the count', async () => {
    renderAt('#/applications');
    await table();
    expect(companies()).toEqual(['Acme Corp', 'Globex', 'Wayne', 'Hooli', 'Umbrella', 'Initech', 'Acme', 'Stark']);
    expect(screen.getByText('8 applications')).toBeTruthy();
  });

  it('renders the company as the posting link opening in a new tab', async () => {
    renderAt('#/applications');
    await table();
    const link = screen.getByRole('link', { name: 'Acme' });
    expect(link.getAttribute('href')).toBe('https://jobs.example/acme');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('shows dates as "2 Dec", a dash when blank, and the secondary line', async () => {
    renderAt('#/applications');
    await table();
    const acme = screen.getByRole('row', { name: /^Acme Backend Engineer/ });
    const cells = within(acme).getAllByRole('cell');
    expect(cells[3]!.textContent).toBe('1 Nov');
    expect(cells[4]!.textContent).toBe('—');
    expect(within(acme).getByTitle('Lisbon, PT · EUR 40k')).toBeTruthy();
  });

  it('searches company and role case-insensitively and writes the search to the URL', async () => {
    renderAt('#/applications');
    await table();
    const user = userEvent.setup();
    await user.type(screen.getByRole('searchbox', { name: 'Search applications' }), 'acm');
    // Filtering is instant; the URL follows after the debounce.
    expect(companies()).toEqual(['Acme Corp', 'Acme']);
    expect(screen.getByText('2 of 8 applications')).toBeTruthy();
    await waitFor(() => expect(query().get('q')).toBe('acm'));
  });

  const tab = (name: string) => screen.getByRole('tab', { name: new RegExp(`^${name} \\d`) });
  const tabLabels = () => screen.getAllByRole('tab').map((t) => t.textContent);

  it('has an All tab and one per status, each with its count', async () => {
    renderAt('#/applications');
    await table();
    expect(tabLabels()).toEqual([
      'All 8', 'Saved 1', 'Applied 3', 'Screening 0', 'Interviewing 1', 'Offer 0', 'Accepted 0', 'Rejected 2', 'Withdrawn 1', 'Ghosted 0',
    ]);
    expect(tab('All').getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tabpanel', { name: /^All/ })).toBeTruthy();
    expect(screen.queryByRole('combobox', { name: 'Status' })).toBeNull();
  });

  it('shows one status per tab and keeps it in the URL', async () => {
    renderAt('#/applications');
    await table();
    const user = userEvent.setup();
    await user.click(tab('Rejected'));
    expect(companies()).toEqual(['Wayne', 'Initech']);
    expect(query().get('status')).toBe('Rejected');
    expect(tab('Rejected').getAttribute('aria-selected')).toBe('true');
    await user.click(tab('All'));
    expect(companies()).toHaveLength(8);
    expect(query().get('status')).toBeNull();
  });

  it('moves between tabs with the arrow keys, Home and End, with one tab stop', async () => {
    renderAt('#/applications?status=Applied');
    await table();
    const user = userEvent.setup();
    expect(screen.getAllByRole('tab').filter((t) => t.tabIndex === 0)).toEqual([tab('Applied')]);
    tab('Applied').focus();
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(tab('Screening'));
    expect(query().get('status')).toBe('Screening');
    await user.keyboard('{End}');
    expect(document.activeElement).toBe(tab('Ghosted'));
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(tab('All'));
    await user.keyboard('{ArrowLeft}');
    expect(document.activeElement).toBe(tab('Ghosted'));
    await user.keyboard('{Home}');
    expect(document.activeElement).toBe(tab('All'));
    expect(query().get('status')).toBeNull();
  });

  it('counts only what the search and source let through', async () => {
    renderAt('#/applications?source=Indeed');
    await table();
    expect(tabLabels()).toEqual([
      'All 2', 'Saved 0', 'Applied 0', 'Screening 0', 'Interviewing 1', 'Offer 0', 'Accepted 0', 'Rejected 0', 'Withdrawn 1', 'Ghosted 0',
    ]);
  });

  it('reads filters from the URL on load', async () => {
    renderAt('#/applications?status=Applied');
    await table();
    expect(companies()).toEqual(['Acme Corp', 'Globex', 'Acme']);
    expect(tab('Applied').getAttribute('aria-selected')).toBe('true');
  });

  it('an empty tab says so and offers the full list', async () => {
    renderAt('#/applications?status=Offer');
    await screen.findByText('No Offer applications');
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Show all' }));
    expect(companies()).toHaveLength(8);
    expect(query().toString()).toBe('');
  });

  it('offers the distinct sources and filters by one', async () => {
    renderAt('#/applications');
    await table();
    const user = userEvent.setup();
    const source = screen.getByRole('combobox', { name: 'Source' });
    expect(
      within(source)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['All sources', 'Greenhouse', 'Indeed', 'LinkedIn']);
    await user.selectOptions(source, 'Indeed');
    expect(companies()).toEqual(['Hooli', 'Umbrella']);
  });

  it('sorts by company', async () => {
    renderAt('#/applications?sort=company');
    await table();
    expect(companies()).toEqual(['Acme', 'Acme Corp', 'Globex', 'Hooli', 'Initech', 'Stark', 'Umbrella', 'Wayne']);
  });

  it('shows an empty state with "Clear filters" that resets everything', async () => {
    renderAt('#/applications?status=Offer&q=zzz&sort=company');
    await screen.findByText('No applications match these filters');
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(companies()).toHaveLength(8);
    expect((screen.getByRole('searchbox', { name: 'Search applications' }) as HTMLInputElement).value).toBe('');
    expect(tab('All').getAttribute('aria-selected')).toBe('true');
    expect(query().toString()).toBe('');
  });

  it('points to the extension when there are no applications at all', async () => {
    renderAt('#/applications', fakeClient([]));
    expect(await screen.findByText('Save your first application with the browser extension')).toBeTruthy();
  });

  it('renders rows without a unique id each with their own data, and keeps them read-only', async () => {
    const client = fakeClient([
      app({ id: '', company: 'Typed One', role: 'Dev', date_applied: '2026-12-03' }),
      app({ id: '', company: 'Typed Two', role: 'QA', date_applied: '2026-12-02' }),
      app({ id: 'X', company: 'Original', role: 'SRE', date_applied: '2026-12-01' }),
      app({ id: 'X', company: 'Pasted copy', role: 'SRE', date_applied: '2026-11-30' }),
    ]);
    renderAt('#/applications', client);
    await table();
    expect(companies()).toEqual(['Typed One', 'Typed Two', 'Original', 'Pasted copy']);
    expect(screen.getByText('QA')).toBeTruthy();
    for (const name of ['Typed One', 'Typed Two', 'Pasted copy']) {
      expect((screen.getByRole('button', { name: new RegExp(`Actions for ${name}`) }) as HTMLButtonElement).disabled).toBe(true);
    }
    expect((screen.getByRole('button', { name: 'Actions for Original' }) as HTMLButtonElement).disabled).toBe(false);
  });

  describe('details', () => {
    const details = (name: string) => screen.findByRole('dialog', { name });

    it('opens when a row is clicked, keeps it in the URL, and closes with Esc', async () => {
      renderAt('#/applications');
      await table();
      const user = userEvent.setup();
      await user.click(screen.getByText('Platform Engineer'));
      const dialog = await details('Umbrella');
      expect(query().get('app')).toBe('D');
      expect(within(dialog).getByText('Interviewing')).toBeTruthy();
      expect(within(dialog).getByText('Indeed')).toBeTruthy();
      expect(within(dialog).getByText(/15 Nov/)).toBeTruthy();
      expect(within(dialog).getByText(/4 days after applying/)).toBeTruthy();
      await user.keyboard('{Escape}');
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(query().get('app')).toBeNull();
    });

    it('opens from "View details" in the row menu and gives focus back to the menu button', async () => {
      renderAt('#/applications');
      await table();
      const user = userEvent.setup();
      await user.click(screen.getByRole('button', { name: 'Actions for Hooli' }));
      await user.click(screen.getByRole('menuitem', { name: 'View details' }));
      const dialog = await details('Hooli');
      await user.click(within(dialog).getByRole('button', { name: 'Close' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(document.activeElement?.getAttribute('aria-label')).toBe('Actions for Hooli');
    });

    it('opens straight from a link, with every field and the posting', async () => {
      renderAt('#/applications?app=A');
      const dialog = await details('Acme');
      expect(within(dialog).getByText('Backend Engineer')).toBeTruthy();
      expect(within(dialog).getByText('Lisbon, PT')).toBeTruthy();
      expect(within(dialog).getByText('EUR 40k')).toBeTruthy();
      expect(within(dialog).getByRole('link', { name: /Open posting/ }).getAttribute('href')).toBe('https://jobs.example/acme');
    });

    it('the company link still opens the posting, not the details', async () => {
      renderAt('#/applications');
      await table();
      const link = screen.getByRole('link', { name: /^Acme$/ });
      link.addEventListener('click', (e) => e.preventDefault()); // jsdom can't open tabs
      await userEvent.setup().click(link);
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(query().get('app')).toBeNull();
    });

    it('edits made in the details show there straight away', async () => {
      const client = renderAt('#/applications?app=D');
      const dialog = await details('Umbrella');
      const user = userEvent.setup();
      await user.click(within(dialog).getByRole('button', { name: 'Actions for Umbrella' }));
      expect(within(dialog).queryByRole('menuitem', { name: 'View details' })).toBeNull();
      await user.click(within(dialog).getByRole('menuitem', { name: 'Change status…' }));
      await user.click(within(screen.getByRole('dialog', { name: 'Change status' })).getByRole('button', { name: /Offer/ }));
      expect(client.update).toHaveBeenCalledWith('D', { status: 'Offer' });
      expect(within(dialog).getByText('Offer')).toBeTruthy();
    });

    it('drops an id that is not in the sheet', async () => {
      renderAt('#/applications?app=nope');
      await table();
      await waitFor(() => expect(query().get('app')).toBeNull());
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });

  it('changes status through RowActions, which calls edit', async () => {
    const client = renderAt('#/applications');
    await table();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Actions for Umbrella' }));
    await user.click(screen.getByRole('menuitem', { name: 'Change status…' }));
    await user.click(within(screen.getByRole('dialog', { name: 'Change status' })).getByRole('button', { name: /Offer/ }));
    expect(client.update).toHaveBeenCalledWith('D', { status: 'Offer' });
    const row = screen.getByRole('row', { name: /^Umbrella/ });
    expect(within(row).getByText('Offer')).toBeTruthy();
  });

  it('keeps an edited row visible until the filters change', async () => {
    const client = renderAt('#/applications?status=Applied');
    await table();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Actions for Globex' }));
    await user.click(screen.getByRole('menuitem', { name: 'Change status…' }));
    await user.click(within(screen.getByRole('dialog', { name: 'Change status' })).getByRole('button', { name: /Interviewing/ }));
    await waitFor(() => expect(client.update).toHaveBeenCalledWith('B', { status: 'Interviewing', reply_date: '2026-12-10' }));
    // No longer Applied, but it stays under the cursor.
    expect(companies()).toEqual(['Acme Corp', 'Globex', 'Acme']);
    expect(within(screen.getByRole('row', { name: /^Globex/ })).getByText('Interviewing')).toBeTruthy();

    await user.selectOptions(screen.getByRole('combobox', { name: 'Sort' }), 'company');
    expect(companies()).toEqual(['Acme', 'Acme Corp']);
  });

  it('"/" focuses the search, but not while typing in a field', async () => {
    renderAt('#/applications');
    await table();
    const user = userEvent.setup();
    const search = screen.getByRole('searchbox', { name: 'Search applications' });
    await user.keyboard('/');
    expect(document.activeElement).toBe(search);
    expect((search as HTMLInputElement).value).toBe('');
    await user.keyboard('/');
    expect((search as HTMLInputElement).value).toBe('/');
  });

  it('shows skeleton rows while loading', async () => {
    const client = fakeClient(ROWS);
    let resolve!: (rows: Application[]) => void;
    client.list.mockReturnValue(new Promise((r) => (resolve = r)));
    renderAt('#/applications', client);
    expect(screen.getByRole('status', { name: 'Loading applications' })).toBeTruthy();
    await act(async () => resolve(ROWS));
    expect(await table()).toBeTruthy();
  });
});
