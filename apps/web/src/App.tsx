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
const ChangesPage = lazy(() =>
  import('./pages/changes.tsx').then((m) => ({ default: m.ChangesPage })),
);
const ComparePage = lazy(() =>
  import('./pages/compare.tsx').then((m) => ({ default: m.ComparePage })),
);
const CalibrationPage = lazy(() =>
  import('./pages/calibration.tsx').then((m) => ({ default: m.CalibrationPage })),
);
const OpenDataPage = lazy(() =>
  import('./pages/open-data.tsx').then((m) => ({ default: m.OpenDataPage })),
);
const TermsPage = lazy(() => import('./pages/legal.tsx').then((m) => ({ default: m.TermsPage })));
const PrivacyPage = lazy(() =>
  import('./pages/legal.tsx').then((m) => ({ default: m.PrivacyPage })),
);
const MorePage = lazy(() => import('./pages/more.tsx').then((m) => ({ default: m.MorePage })));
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
          path="mudancas"
          element={
            <Suspense fallback={loading}>
              <ChangesPage />
            </Suspense>
          }
        />
        <Route
          path="comparar"
          element={
            <Suspense fallback={loading}>
              <ComparePage />
            </Suspense>
          }
        />
        <Route
          path="calibracao"
          element={
            <Suspense fallback={loading}>
              <CalibrationPage />
            </Suspense>
          }
        />
        <Route
          path="dados"
          element={
            <Suspense fallback={loading}>
              <OpenDataPage />
            </Suspense>
          }
        />
        <Route
          path="mais"
          element={
            <Suspense fallback={loading}>
              <MorePage />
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
        <Route
          path="termos"
          element={
            <Suspense fallback={loading}>
              <TermsPage />
            </Suspense>
          }
        />
        <Route
          path="privacidade"
          element={
            <Suspense fallback={loading}>
              <PrivacyPage />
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
