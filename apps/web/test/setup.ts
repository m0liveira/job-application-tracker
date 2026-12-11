import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// jsdom has no modal dialogs. Mimic the browser: showModal opens, close fires `close`,
// and Esc fires a cancelable `cancel` that closes unless prevented.
if (typeof HTMLDialogElement !== 'undefined' && !HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
    this.addEventListener('keydown', escToCancel);
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    if (!this.open) return;
    this.open = false;
    this.removeEventListener('keydown', escToCancel);
    this.dispatchEvent(new Event('close'));
  };
}
function escToCancel(this: HTMLDialogElement, e: KeyboardEvent) {
  if (e.key !== 'Escape') return;
  if (this.dispatchEvent(new Event('cancel', { cancelable: true }))) this.close();
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  document.documentElement.classList.remove('dark');
});
