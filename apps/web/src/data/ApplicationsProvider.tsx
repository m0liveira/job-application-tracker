import type { ReactNode } from 'react';
import { useClient } from './ClientContext';
import { useAutoGhost } from './useAutoGhost';
import { ApplicationsContext, useApplicationsState } from './useApplications';

/** Mount once while connected: every page reads the same rows through useApplications(). */
export function ApplicationsProvider({ children }: { children: ReactNode }) {
  const api = useApplicationsState(useClient());
  useAutoGhost(api);
  return <ApplicationsContext.Provider value={api}>{children}</ApplicationsContext.Provider>;
}
