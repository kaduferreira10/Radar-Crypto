import { INFORMATIONAL_DISCLAIMER } from '@cryptoradar/core';
import { Radar } from 'lucide-react';
import { NavLink, Outlet } from 'react-router';
import { cn } from '../lib/utils.ts';
import { useMeta, WorkerStaleBanner } from './notices.tsx';

const navClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'rounded-md px-3 py-1.5 text-sm transition-colors hover:bg-accent',
    isActive ? 'bg-accent text-foreground' : 'text-muted-foreground',
  );

export function Layout() {
  const meta = useMeta();
  return (
    <div className="flex min-h-dvh flex-col">
      <WorkerStaleBanner />
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <NavLink to="/" className="flex items-center gap-2 font-semibold">
            <Radar aria-hidden className="size-5 text-primary" />
            CryptoRadar
          </NavLink>
          <nav aria-label="Principal" className="flex gap-1">
            <NavLink to="/" end className={navClass}>
              Radar
            </NavLink>
            <NavLink to="/metodologia" className={navClass}>
              Metodologia
            </NavLink>
            <NavLink to="/preferencias" className={navClass}>
              Preferências
            </NavLink>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        <Outlet />
      </main>
      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-4 text-xs text-muted-foreground">
          <p>{meta.data?.disclaimer ?? INFORMATIONAL_DISCLAIMER}</p>
          <p>
            Dados de mercado: Binance (candles fechados). Gráficos:{' '}
            <a
              href="https://www.tradingview.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-foreground"
            >
              TradingView Lightweight Charts™
            </a>
            .{meta.data ? ` Motor de análise v${meta.data.engine.version}.` : ''}
          </p>
        </div>
      </footer>
    </div>
  );
}
