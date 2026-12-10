import type { ReactNode } from 'react';
import { useClient } from './ClientContext';
import { ApplicationsContext, useApplicationsState } from './useApplications';

/** Mount once while connected: every page reads the same rows through useApplications(). */
export function ApplicationsProvider({ children }: { children: ReactNode }) {
  const api = useApplicationsState(useClient());
  return <ApplicationsContext.Provider value={api}>{children}</ApplicationsContext.Provider>;
}
