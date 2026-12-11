import { useState } from 'react';
import { createHashRouter, Navigate, Outlet, RouterProvider, type RouteObject } from 'react-router';
import { ClientFactoryProvider, defaultClientFactory, type ClientFactory } from './client';
import { ApplicationsProvider } from './data/ApplicationsProvider';
import { ClientProvider } from './data/ClientContext';
import { useApplications } from './data/useApplications';
import { Shell } from './components/shell/Shell';
import { ToastProvider } from './components/ui/Toast';
import { Applications } from './pages/Applications';
import { Connect } from './pages/Connect';
import { Dashboard } from './pages/Dashboard';
import { Home } from './pages/Home';
import { Settings } from './pages/Settings';
import { useSettings } from './settings';
import { useTheme } from './theme';

/** Applies the theme on every page, the home page included. */
function Themed() {
  useTheme();
  return <Outlet />;
}

/** Every app route shows Connect until a web app URL is stored. */
function Root() {
  const [settings] = useSettings();
  if (!settings.webAppUrl) return <Connect />;
  return (
    <ClientProvider>
      <ApplicationsProvider>
        <ConnectedShell />
      </ApplicationsProvider>
    </ClientProvider>
  );
}

function ConnectedShell() {
  const { refresh, loading } = useApplications();
  return (
    <Shell onRefresh={() => void refresh()} refreshing={loading}>
      <Outlet />
    </Shell>
  );
}

export const routes: RouteObject[] = [
  {
    element: <Themed />,
    children: [
      { index: true, element: <Home /> },
      {
        element: <Root />,
        children: [
          { path: 'dashboard', element: <Dashboard /> },
          { path: 'applications', element: <Applications /> },
          { path: 'settings', element: <Settings /> },
        ],
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
];

export function App({ makeClient = defaultClientFactory }: { makeClient?: ClientFactory }) {
  // Hash routing: GitHub Pages has no SPA fallback for deep links.
  const [router] = useState(() => createHashRouter(routes));
  return (
    <ClientFactoryProvider value={makeClient}>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </ClientFactoryProvider>
  );
}
