import { INFORMATIONAL_DISCLAIMER } from '@cryptoradar/core';
import {
  Activity,
  BookOpen,
  Columns3,
  Database,
  Ellipsis,
  Radar,
  SlidersHorizontal,
  Target,
  type LucideIcon,
} from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router';
import { cn } from '../lib/utils.ts';
import { useMeta, WorkerStaleBanner } from './notices.tsx';

interface NavItem {
  to: string;
  label: string;
  Icon: LucideIcon;
  end: boolean;
  /** Secundário: no celular e em telas médias fica dentro de "Mais". */
  secondary?: boolean;
}

export const NAV: readonly NavItem[] = [
  { to: '/', label: 'Radar', Icon: Radar, end: true },
  { to: '/mudancas', label: 'Mudanças', Icon: Activity, end: false },
  { to: '/comparar', label: 'Comparar', Icon: Columns3, end: false },
  { to: '/calibracao', label: 'Calibração', Icon: Target, end: false },
  { to: '/metodologia', label: 'Metodologia', Icon: BookOpen, end: false, secondary: true },
  { to: '/dados', label: 'Dados abertos', Icon: Database, end: false, secondary: true },
  {
    to: '/preferencias',
    label: 'Preferências',
    Icon: SlidersHorizontal,
    end: false,
    secondary: true,
  },
];
const MORE: NavItem = { to: '/mais', label: 'Mais', Icon: Ellipsis, end: false };

/** Compromissos verificáveis (só o que é verdade hoje). */
export const TRUST_POINTS = [
  'Grátis',
  'Sem cadastro',
  'Sem anúncios',
  'Não pedimos chaves de API',
  'Metodologia pública',
  'Histórico imutável',
] as const;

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
          <nav aria-label="Principal" className="hidden gap-0.5 md:flex">
            {[...NAV, MORE].map(({ to, label, end, secondary }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    'rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors lg:px-3',
                    secondary && 'hidden lg:block',
                    to === MORE.to && 'lg:hidden',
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
      <main
        id="conteudo"
        className="mx-auto w-full max-w-6xl flex-1 px-4 pt-4 pb-24 sm:pt-6 md:pb-10"
      >
        <Outlet />
      </main>
      <footer className="border-t bg-card/60 pb-20 md:pb-0">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs leading-relaxed text-muted-foreground">
          <ul
            aria-label="Compromissos"
            className="flex flex-wrap gap-x-2 gap-y-1 font-medium text-foreground"
          >
            {TRUST_POINTS.map((t, i) => (
              <li key={t} className="flex items-center gap-2">
                {i > 0 && (
                  <span aria-hidden className="text-muted-foreground">
                    ·
                  </span>
                )}
                {t}
              </li>
            ))}
          </ul>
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
          <p className="flex gap-3">
            <Link to="/termos" className="underline underline-offset-2 hover:text-foreground">
              Termos de uso
            </Link>
            <Link to="/privacidade" className="underline underline-offset-2 hover:text-foreground">
              Política de privacidade
            </Link>
          </p>
        </div>
      </footer>
      <nav
        aria-label="Principal (celular)"
        className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <ul className="mx-auto grid max-w-md grid-cols-5">
          {[...NAV.filter((n) => !n.secondary), MORE].map(({ to, label, Icon, end }) => (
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
