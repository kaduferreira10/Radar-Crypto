import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { lazy, Suspense } from 'react';
import { BrowserRouter, MemoryRouter, Route, Routes } from 'react-router';
import { SNAPSHOT_MODE } from './lib/api.ts';
import { Layout } from './components/layout.tsx';
import { NotFoundPage } from './pages/not-found.tsx';
import { RadarPage } from './pages/radar.tsx';

// Páginas carregadas sob demanda: o Lightweight Charts só baixa na página do ativo.
const AssetPage = lazy(() => import('./pages/asset.tsx').then((m) => ({ default: m.AssetPage })));
const MethodologyPage = lazy(() =>
  import('./pages/methodology.tsx').then((m) => ({ default: m.MethodologyPage })),
);
const PreferencesPage = lazy(() =>
  import('./pages/preferences.tsx').then((m) => ({ default: m.PreferencesPage })),
);
const AdminPage = lazy(() => import('./pages/admin.tsx').then((m) => ({ default: m.AdminPage })));
const loading = (
  <p role="status" className="text-sm text-muted-foreground">
    Carregando…
  </p>
);

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Os dados mudam no fechamento de candle; 30 s de frescor acompanha o cache da API.
        staleTime: 30_000,
        retry: (count, error) => count < 2 && !('status' in error && error.status === 404),
      },
    },
  });
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<RadarPage />} />
        <Route
          path="ativo/:symbol"
          element={
            <Suspense fallback={loading}>
              <AssetPage />
            </Suspense>
          }
        />
        <Route
          path="metodologia"
          element={
            <Suspense fallback={loading}>
              <MethodologyPage />
            </Suspense>
          }
        />
        <Route
          path="preferencias"
          element={
            <Suspense fallback={loading}>
              <PreferencesPage />
            </Suspense>
          }
        />
        <Route
          path="admin"
          element={
            <Suspense fallback={loading}>
              <AdminPage />
            </Suspense>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export function App({ queryClient = createQueryClient() }: { queryClient?: QueryClient }) {
  return (
    <QueryClientProvider client={queryClient}>
      {SNAPSHOT_MODE ? (
        // A demonstração roda dentro de um frame sem URL própria: navegação em memória.
        <MemoryRouter>
          <AppRoutes />
        </MemoryRouter>
      ) : (
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      )}
    </QueryClientProvider>
  );
}
