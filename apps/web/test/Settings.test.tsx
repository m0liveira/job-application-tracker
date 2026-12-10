import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { Settings } from '../src/pages/Settings';
import { ClientFactoryProvider } from '../src/client';
import { ToastProvider } from '../src/components/ui/Toast';
import { loadSettings, saveSettings } from '../src/settings';

const URL_OK = 'https://script.google.com/macros/s/AKfycbx1234567890abcdefghijklmnop/exec';

function setup() {
  saveSettings({ webAppUrl: URL_OK, ghostedAfterDays: 21 });
  const user = userEvent.setup();
  render(
    <ClientFactoryProvider value={vi.fn()}>
      <ToastProvider>
        <MemoryRouter>
          <Settings />
        </MemoryRouter>
      </ToastProvider>
    </ClientFactoryProvider>,
  );
  return { user };
}

describe('Settings', () => {
  it('masks the URL to its first 30 characters', () => {
    setup();
    expect(screen.getByText(`${URL_OK.slice(0, 30)}…`)).toBeTruthy();
    expect(screen.queryByText(URL_OK)).toBeNull();
  });

  it('Disconnect asks for confirmation, then clears webAppUrl', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Disconnect' }));
    expect(loadSettings().webAppUrl).toBe(URL_OK);
    await user.click(screen.getByRole('button', { name: 'Yes, disconnect' }));
    expect(loadSettings()).toEqual({ webAppUrl: null, ghostedAfterDays: 21 });
  });

  it('Disconnect can be cancelled', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Disconnect' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(loadSettings().webAppUrl).toBe(URL_OK);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Disconnect' }));
  });

  it('persists a new ghosted-after value', async () => {
    const { user } = setup();
    const input = screen.getByLabelText(/ghosted after/i);
    await user.clear(input);
    await user.type(input, '30');
    expect(loadSettings().ghostedAfterDays).toBe(21);
    await user.tab();
    expect(loadSettings().ghostedAfterDays).toBe(30);
  });

  it.each(['0', '-2', '2.5'])('rejects %s with an inline error', async (value) => {
    const { user } = setup();
    const input = screen.getByLabelText(/ghosted after/i);
    await user.clear(input);
    await user.type(input, value);
    await user.tab();
    expect(screen.getByText(/whole number of 1 or more/i)).toBeTruthy();
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(loadSettings().ghostedAfterDays).toBe(21);
  });

  it('saves the ghosted-after value on Enter', async () => {
    const { user } = setup();
    const input = screen.getByLabelText(/ghosted after/i);
    await user.clear(input);
    await user.type(input, '14{Enter}');
    expect(loadSettings().ghostedAfterDays).toBe(14);
  });

  it('switches the theme', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('radio', { name: 'Dark' }));
    expect(localStorage.getItem('jat.theme')).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });
});
