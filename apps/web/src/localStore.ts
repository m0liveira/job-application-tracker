import { useEffect, useSyncExternalStore } from 'react';

/**
 * A value kept in localStorage under one key, shared by every component that reads it
 * (same tab through listeners, other tabs through the `storage` event).
 */
export interface LocalStore<T> {
  get(): T;
  set(value: T): void;
  use(): [T, (value: T) => void];
}

function readRaw(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    // Storage can be blocked (private mode, sandboxed iframes): behave as if empty.
    return null;
  }
}

export function createLocalStore<T>(key: string, parse: (raw: string | null) => T, serialize: (value: T) => string): LocalStore<T> {
  const listeners = new Set<() => void>();
  let cache: { raw: string | null; value: T } | null = null;
  // Set when a write fails (blocked storage, quota): this page view keeps using the value.
  let memory: { value: T } | null = null;

  const get = () => {
    if (memory) return memory.value;
    const raw = readRaw(key);
    if (!cache || cache.raw !== raw) cache = { raw, value: parse(raw) };
    return cache.value;
  };

  const set = (value: T) => {
    try {
      localStorage.setItem(key, serialize(value));
      memory = null;
    } catch {
      memory = { value };
    }
    listeners.forEach((l) => l());
  };

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  function use(): [T, (value: T) => void] {
    const value = useSyncExternalStore(subscribe, get, get);
    useEffect(() => {
      const onStorage = (e: StorageEvent) => {
        if (e.key === key || e.key === null) listeners.forEach((l) => l());
      };
      window.addEventListener('storage', onStorage);
      return () => window.removeEventListener('storage', onStorage);
    }, []);
    return [value, set];
  }

  return { get, set, use };
}
