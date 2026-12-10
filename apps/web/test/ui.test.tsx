import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { STATUSES } from '@jat/shared';
import { StatusBadge } from '../src/components/ui/StatusBadge';
import { Menu } from '../src/components/ui/Menu';
import { ToastProvider, useToast } from '../src/components/ui/Toast';

describe('StatusBadge', () => {
  it.each(STATUSES)('renders the text label for %s', (status) => {
    render(<StatusBadge status={status} />);
    expect(screen.getByText(status)).toBeTruthy();
  });

  it('marks Withdrawn with a dashed border so it differs from Saved', () => {
    const { container } = render(<StatusBadge status="Withdrawn" />);
    expect((container.firstChild as HTMLElement).className).toContain('border-dashed');
  });
});

function MenuFixture({ onSelect = vi.fn() }: { onSelect?: (v: string) => void }) {
  return (
    <Menu
      label="Row actions"
      items={[
        { label: 'Reply received', onSelect: () => onSelect('reply') },
        { label: 'Set follow-up', onSelect: () => onSelect('follow') },
        { label: 'Edit notes', onSelect: () => onSelect('notes') },
      ]}
    >
      {(props) => (
        <button type="button" {...props}>
          Actions
        </button>
      )}
    </Menu>
  );
}

describe('Menu', () => {
  it('opens with ArrowDown, moves with the arrow keys and wraps', async () => {
    const user = userEvent.setup();
    render(<MenuFixture />);
    const trigger = screen.getByRole('button', { name: 'Actions' });
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    trigger.focus();
    await user.keyboard('{ArrowDown}');
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('menu', { name: 'Row actions' })).toBeTruthy();
    expect(document.activeElement?.textContent).toBe('Reply received');
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement?.textContent).toBe('Set follow-up');
    await user.keyboard('{ArrowUp}{ArrowUp}');
    expect(document.activeElement?.textContent).toBe('Edit notes');
    await user.keyboard('{Home}');
    expect(document.activeElement?.textContent).toBe('Reply received');
    await user.keyboard('{End}');
    expect(document.activeElement?.textContent).toBe('Edit notes');
  });

  it('Enter selects the focused item, closes and returns focus to the trigger', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<MenuFixture onSelect={onSelect} />);
    const trigger = screen.getByRole('button', { name: 'Actions' });
    await user.click(trigger);
    expect(document.activeElement?.textContent).toBe('Reply received');
    await user.keyboard('{ArrowDown}{Enter}');
    expect(onSelect).toHaveBeenCalledWith('follow');
    expect(onSelect).toHaveBeenCalledOnce();
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('Escape closes and returns focus to the trigger', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<MenuFixture onSelect={onSelect} />);
    const trigger = screen.getByRole('button', { name: 'Actions' });
    await user.click(trigger);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(trigger);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('closes on an outside click', async () => {
    const user = userEvent.setup();
    render(
      <div>
        <MenuFixture />
        <p>Outside</p>
      </div>,
    );
    await user.click(screen.getByRole('button', { name: 'Actions' }));
    await user.click(screen.getByText('Outside'));
    expect(screen.queryByRole('menu')).toBeNull();
  });
});

function ToastFixture({ onRetry = vi.fn() }: { onRetry?: () => void }) {
  const toast = useToast();
  return (
    <button
      type="button"
      onClick={() => toast({ message: "Couldn't save — change undone", action: { label: 'Retry', onClick: onRetry } })}
    >
      Fire
    </button>
  );
}

function renderToasts(onRetry?: () => void) {
  render(
    <ToastProvider>
      <ToastFixture onRetry={onRetry} />
    </ToastProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Fire' }));
}

const message = () => screen.queryByText("Couldn't save — change undone");

describe('Toast', () => {
  it('auto-dismisses after 5 seconds', () => {
    vi.useFakeTimers();
    try {
      renderToasts();
      expect(message()).toBeTruthy();
      act(() => vi.advanceTimersByTime(4900));
      expect(message()).toBeTruthy();
      act(() => vi.advanceTimersByTime(100));
      // Exit animation, then removal.
      act(() => vi.advanceTimersByTime(300));
      expect(message()).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('pauses while hovered and resumes with the remaining time', () => {
    vi.useFakeTimers();
    try {
      renderToasts();
      act(() => vi.advanceTimersByTime(3000));
      fireEvent.mouseEnter(screen.getByRole('region', { name: 'Notifications' }));
      act(() => vi.advanceTimersByTime(10_000));
      expect(message()).toBeTruthy();
      fireEvent.mouseLeave(screen.getByRole('region', { name: 'Notifications' }));
      act(() => vi.advanceTimersByTime(1900));
      expect(message()).toBeTruthy();
      act(() => vi.advanceTimersByTime(400));
      expect(message()).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('runs the action and dismisses the toast', () => {
    vi.useFakeTimers();
    try {
      const onRetry = vi.fn();
      renderToasts(onRetry);
      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
      expect(onRetry).toHaveBeenCalledOnce();
      act(() => vi.advanceTimersByTime(300));
      expect(message()).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('Menu highlight', () => {
  it('moves the highlight instantly on arrow keys (no background transition, §6 rule 5)', async () => {
    const user = userEvent.setup();
    render(<MenuFixture />);
    screen.getByRole('button', { name: 'Actions' }).focus();
    await user.keyboard('{ArrowDown}');
    for (const item of screen.getAllByRole('menuitem')) {
      expect(item.className).not.toMatch(/transition/);
    }
  });
});

describe('Toast pause', () => {
  it('resumes auto-dismiss after the focused toast is dismissed with the keyboard', () => {
    vi.useFakeTimers();
    try {
      renderToasts();
      fireEvent.click(screen.getByRole('button', { name: 'Fire' }));
      expect(screen.getAllByText("Couldn't save — change undone")).toHaveLength(2);
      const dismiss = screen.getAllByRole('button', { name: 'Dismiss notification' })[0]!;
      act(() => dismiss.focus());
      fireEvent.click(dismiss);
      act(() => vi.advanceTimersByTime(300));
      expect(screen.getAllByText("Couldn't save — change undone")).toHaveLength(1);
      act(() => vi.advanceTimersByTime(5300));
      expect(message()).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('resumes after Retry removes the focused toast', () => {
    vi.useFakeTimers();
    try {
      renderToasts();
      fireEvent.click(screen.getByRole('button', { name: 'Fire' }));
      const retry = screen.getAllByRole('button', { name: 'Retry' })[1]!;
      act(() => retry.focus());
      fireEvent.click(retry);
      act(() => vi.advanceTimersByTime(300));
      act(() => vi.advanceTimersByTime(5300));
      expect(message()).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});
