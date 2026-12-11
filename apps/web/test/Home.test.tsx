import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../src/App';
import { RELEASES_URL } from '../src/links';
import { saveSettings } from '../src/settings';

const URL_OK = 'https://script.google.com/macros/s/abc/exec';
const client = () => ({ list: vi.fn().mockResolvedValue([]), add: vi.fn(), update: vi.fn() });

function renderAt(hash: string) {
  window.location.hash = hash;
  return render(<App makeClient={client} />);
}

afterEach(() => {
  window.location.hash = '';
});

describe('Home', () => {
  it('is the page at the site root, even before a sheet is connected', () => {
    renderAt('#/');
    expect(screen.getByRole('heading', { level: 1, name: 'Track every application in a sheet you own' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Connect your sheet' })).toBeNull();
    expect(document.title).toBe('Job Tracker · Track your job applications in your own Google Sheet');
  });

  it('points the call to action at the connect screen until a sheet is connected', async () => {
    const user = userEvent.setup();
    renderAt('#/');
    const header = screen.getByRole('banner');
    const cta = within(header).getByRole('link', { name: 'Connect your sheet' });
    expect(cta.getAttribute('href')).toBe('#/dashboard');
    await user.click(cta);
    expect(screen.getByRole('heading', { name: 'Connect your sheet' })).toBeTruthy();
  });

  it('offers the dashboard once a sheet is connected', async () => {
    saveSettings({ webAppUrl: URL_OK, ghostedAfterDays: 21 });
    const user = userEvent.setup();
    renderAt('#/');
    const cta = within(screen.getByRole('banner')).getByRole('link', { name: 'Open dashboard' });
    await user.click(cta);
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeTruthy();
  });

  it('lists the five setup steps, with the extension download from the latest release', () => {
    renderAt('#/');
    const steps = within(screen.getByRole('list', { name: 'Setup steps' })).getAllByRole('listitem');
    expect(steps.map((s) => within(s).getByRole('heading').textContent)).toEqual([
      'Get your own copy of the sheet',
      'Deploy it as a web app',
      'Copy the web app address',
      'Connect this website',
      'Install the extension',
    ]);
    const download = within(steps[4]!).getByRole('link', { name: /download the extension/i });
    expect(download.getAttribute('href')).toBe(RELEASES_URL);
    expect(download.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('jumps to a section from the header without changing the route', async () => {
    const user = userEvent.setup();
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    renderAt('#/');
    await user.click(within(screen.getByRole('banner')).getByRole('button', { name: 'Setup' }));
    expect(scroll).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2, name: 'Set it up in about 10 minutes' }));
    expect(window.location.hash).toBe('#/');
  });

  it('names every supported job site', () => {
    renderAt('#/');
    const sites = within(screen.getByRole('list', { name: 'Supported job sites' })).getAllByRole('listitem');
    expect(sites.map((s) => s.textContent)).toEqual(['LinkedIn', 'Indeed', 'Greenhouse', 'Lever', 'Workday']);
  });

  it('sends unknown routes home', () => {
    renderAt('#/nope');
    expect(screen.getByRole('heading', { level: 1, name: 'Track every application in a sheet you own' })).toBeTruthy();
  });
});
