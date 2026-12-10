import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { TrackerClient } from '@jat/shared';
import { useClientFactory } from '../client';
import { useSettings } from '../settings';

const TrackerClientContext = createContext<TrackerClient | null>(null);

/**
 * The single place a TrackerClient is built: from `settings.webAppUrl` through the factory in
 * `client.tsx`, memoised on the URL. Tests pass `client` to inject a fake.
 */
export function ClientProvider({ client, children }: { client?: TrackerClient; children: ReactNode }) {
  const [{ webAppUrl }] = useSettings();
  const makeClient = useClientFactory();
  const built = useMemo(() => (client || !webAppUrl ? null : makeClient(webAppUrl)), [client, webAppUrl, makeClient]);
  const value = client ?? built;
  return <TrackerClientContext.Provider value={value}>{children}</TrackerClientContext.Provider>;
}

/** The client for the stored web app URL. Only valid below a ClientProvider while connected. */
export function useClient(): TrackerClient {
  const client = useContext(TrackerClientContext);
  if (!client) throw new Error('useClient needs a ClientProvider and a stored web app URL');
  return client;
}
