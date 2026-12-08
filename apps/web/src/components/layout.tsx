import { INFORMATIONAL_DISCLAIMER } from '@cryptoradar/core';
import { BookOpen, Radar, SlidersHorizontal, type LucideIcon } from 'lucide-react';
import { NavLink, Outlet } from 'react-router';
import { cn } from '../lib/utils.ts';
import { useMeta, WorkerStaleBanner } from './notices.tsx';

const NAV: readonly { to: string; label: string; Icon: LucideIcon; end: boolean }[] = [
  { to: '/', label: 'Radar', Icon: Radar, end: true },
  { to: '/metodologia', label: 'Metodologia', Icon: BookOpen, end: false },
  { to: '/preferencias', label: 'Preferências', Icon: SlidersHorizontal, end: false },
];

/** Marca: radar estilizado em Emerald. */
function Logo() {
  return (
    <NavLink
      to="/"
      className="flex items-center gap-2 rounded-md font-semibold tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
        <Radar aria-hidden className="size-4" />
      </span>
      CryptoRadar
    </NavLink>
  );
}

export function Layout() {
  const meta = useMeta();
  return (
    <div className="flex min-h-dvh flex-col">
      <WorkerStaleBanner />
      <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur-md supports-[backdrop-filter]:bg-background/70">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4">
          <Logo />
          {/* Computador e tablet: navegação no topo. Celular: barra inferior. */}
          <nav aria-label="Principal" className="hidden gap-1 md:flex">
            {NAV.map(({ to, label, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    'rounded-lg px-3 py-1.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-accent text-accent-foreground'
                      : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                  )
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
          <span className="text-xs text-muted-foreground md:hidden">Binance Spot</span>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-4 pb-24 sm:pt-6 md:pb-10">
        <Outlet />
      </main>
      <footer className="border-t bg-card/60 pb-20 md:pb-0">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs leading-relaxed text-muted-foreground">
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
      <nav
        aria-label="Principal (celular)"
        className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <ul className="mx-auto grid max-w-md grid-cols-3">
          {NAV.map(({ to, label, Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    'flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors',
                    isActive ? 'text-primary' : 'text-muted-foreground',
                  )
                }
              >
                <Icon aria-hidden className="size-5" />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
