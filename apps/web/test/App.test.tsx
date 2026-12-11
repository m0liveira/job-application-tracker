import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../src/App';
import { saveSettings } from '../src/settings';

const URL_OK = 'https://script.google.com/macros/s/abc/exec';

describe('App', () => {
  it('shows Connect on every route while no URL is stored', () => {
    window.location.hash = '#/settings';
    render(<App makeClient={vi.fn()} />);
    expect(screen.getByRole('heading', { name: 'Connect your sheet' })).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Main' })).toBeNull();
  });

  it('shows the shell once connected, and the theme toggle names the current mode', async () => {
    window.location.hash = '#/dashboard';
    saveSettings({ webAppUrl: URL_OK, ghostedAfterDays: 21 });
    const user = userEvent.setup();
    render(<App makeClient={() => ({ list: vi.fn().mockResolvedValue([]), add: vi.fn(), update: vi.fn() })} />);
    expect(screen.getByRole('link', { name: 'Dashboard' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeTruthy();
    await screen.findByRole('button', { name: 'Refresh' });

    await user.click(screen.getByRole('button', { name: 'Theme: System' }));
    expect(screen.getByRole('button', { name: 'Theme: Light' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Theme: Light' }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(screen.getByRole('button', { name: 'Theme: Dark' })).toBeTruthy();

    await user.click(screen.getByRole('link', { name: 'Applications' }));
    expect(screen.getByRole('heading', { name: 'Applications' })).toBeTruthy();
    await user.click(screen.getByRole('link', { name: 'Settings' }));
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeTruthy();
  });
});
