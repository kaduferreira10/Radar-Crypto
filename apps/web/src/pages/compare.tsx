import { StrategySchema, type Interval, type Strategy } from '@cryptoradar/core';
import { useQueries, useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import type * as React from 'react';
import { Link, useSearchParams } from 'react-router';
import { DirectionLabel, StrengthBar } from '../components/direction.tsx';
import { DisclaimerNotice, useMeta } from '../components/notices.tsx';
import { EmptyState, PageHeader } from '../components/page.tsx';
import { Card } from '../components/ui/card.tsx';
import { Tabs, TabsList, TabsTrigger } from '../components/ui/tabs.tsx';
import {
  publishesDirection,
  relativeToBtc,
  riskContext,
  toBars,
  volumeContext,
} from '../lib/analytics.ts';
import { api, type Asset } from '../lib/api.ts';
import { formatChange, formatPrice, STATUS_LABEL, STRATEGY_LABEL } from '../lib/format.ts';
import { paramOf, STRATEGY_PARAM, strategyFromParam } from '../lib/params.ts';
import { usePreferences } from '../lib/preferences.ts';
import { CANDLE_LIMIT, useRadar } from '../lib/queries.ts';
import { cn } from '../lib/utils.ts';

const MAX_ASSETS = 4;

const pct = (n: number | null | undefined, signed = false) =>
  n == null
    ? '—'
    : `${signed && n > 0 ? '+' : ''}${n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;

/** Comparação lado a lado: as mesmas leituras publicadas, sem ranking nem veredito. */
export function ComparePage() {
  const [params, setParams] = useSearchParams();
  const prefs = usePreferences();
  const strategy = strategyFromParam(
    params.get('estrategia'),
    prefs.defaultStrategy ?? 'SWING_TRADE',
  );
  const symbols = (params.get('ativos') ?? '')
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter((s, i, arr) => /^[A-Z0-9]{2,20}$/.test(s) && arr.indexOf(s) === i)
    .slice(0, MAX_ASSETS);
  const meta = useMeta();
  const interval = meta.data?.strategies.find((s) => s.id === strategy)?.principal as
    Interval | undefined;
  const radar = useRadar(strategy, 'CRYPTO');

  const setSymbols = (list: readonly string[]) => {
    const next = new URLSearchParams(params);
    if (list.length) next.set('ativos', list.join(','));
    else next.delete('ativos');
    setParams(next, { replace: true });
  };

  const assets = useQueries({
    queries: symbols.map((symbol) => ({
      queryKey: ['asset', symbol],
      queryFn: ({ signal }: { signal: AbortSignal }) => api.asset(symbol, signal),
    })),
  });
  const candles = useQueries({
    queries: symbols.map((symbol) => ({
      queryKey: ['candles', symbol, interval],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        api.candles(symbol, interval!, CANDLE_LIMIT, signal),
      enabled: interval !== undefined,
    })),
  });
  const btc = useQuery({
    queryKey: ['candles', 'BTCUSDT', interval],
    queryFn: ({ signal }) => api.candles('BTCUSDT', interval!, CANDLE_LIMIT, signal),
    enabled: interval !== undefined && symbols.length > 0,
  });
  const btcBars = btc.data ? toBars(btc.data.items) : null;

  const options = (radar.data?.items ?? []).filter((i) => !symbols.includes(i.symbol));

  const columns = symbols.map((symbol, i) => {
    const asset = assets[i]?.data ?? null;
    const bars = candles[i]?.data ? toBars(candles[i].data.items) : null;
    return {
      symbol,
      asset,
      error: assets[i]?.isError ?? false,
      risk: bars ? riskContext(bars) : null,
      volume: bars ? volumeContext(bars) : null,
      relative: bars && btcBars && symbol !== 'BTCUSDT' ? relativeToBtc(bars, btcBars) : null,
    };
  });

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <PageHeader
        title="Comparar"
        description={`Até ${MAX_ASSETS} ativos lado a lado: as leituras das três estratégias e o mesmo contexto histórico. Não há ranking nem veredito: a comparação é sua.`}
      />
      {meta.data && <DisclaimerNotice text={meta.data.disclaimer} />}

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <label className="flex flex-col gap-1.5 text-sm md:flex-row md:items-center md:gap-2">
          <span className="font-medium">Adicionar ativo</span>
          <select
            value=""
            disabled={symbols.length >= MAX_ASSETS || options.length === 0}
            onChange={(e) => e.target.value && setSymbols([...symbols, e.target.value])}
            className="h-10 rounded-lg border border-input bg-card px-3 text-sm shadow-xs disabled:opacity-50"
          >
            <option value="">
              {symbols.length >= MAX_ASSETS
                ? `Limite de ${MAX_ASSETS} ativos`
                : 'Escolha uma criptomoeda…'}
            </option>
            {options.map((o) => (
              <option key={o.symbol} value={o.symbol}>
                {o.baseAsset} ({o.symbol})
              </option>
            ))}
          </select>
        </label>
        <Tabs
          value={strategy}
          onValueChange={(v) => {
            const next = new URLSearchParams(params);
            next.set('estrategia', paramOf(STRATEGY_PARAM, v as Strategy));
            setParams(next, { replace: true });
          }}
        >
          <TabsList aria-label="Estratégia do contexto" className="w-full md:w-auto">
            {StrategySchema.options.map((s) => (
              <TabsTrigger key={s} value={s} className="flex-1 md:flex-none">
                {STRATEGY_LABEL[s]}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      {symbols.length === 0 ? (
        <EmptyState>
          Escolha até {MAX_ASSETS} criptomoedas para ver lado a lado. Também dá para abrir a
          comparação pelo botão “Comparar” na página de um ativo.
        </EmptyState>
      ) : (
        <Card className="overflow-hidden">
          <div className="relative w-full overflow-x-auto">
            <table aria-label="Comparação de ativos" className="w-full text-sm">
              <thead className="bg-secondary/50">
                <tr className="border-b">
                  <th className="sticky left-0 z-10 w-40 min-w-32 bg-secondary px-4 py-3 text-left text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                    Medida
                  </th>
                  {columns.map((c) => (
                    <th key={c.symbol} className="min-w-40 px-3 py-3 text-left">
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          to={`/ativo/${c.symbol}?estrategia=${paramOf(STRATEGY_PARAM, strategy)}`}
                          className="font-semibold hover:underline"
                        >
                          {c.asset?.baseAsset ?? c.symbol}
                        </Link>
                        <button
                          type="button"
                          aria-label={`Tirar ${c.symbol} da comparação`}
                          onClick={() => setSymbols(symbols.filter((s) => s !== c.symbol))}
                          className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
                        >
                          <X aria-hidden className="size-4" />
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <Group label="Preço" span={columns.length} />
                <Row label="Último (fech. 15m)">
                  {columns.map((c) => (
                    <Cell key={c.symbol} loading={!c.asset && !c.error} error={c.error}>
                      {c.asset?.price ? formatPrice(c.asset.price.last, c.asset.tickSize) : '—'}
                    </Cell>
                  ))}
                </Row>
                <Row label="Variação 24 h">
                  {columns.map((c) => {
                    const ch = c.asset?.price?.change24hPercent ?? null;
                    return (
                      <Cell key={c.symbol} loading={!c.asset && !c.error} error={c.error}>
                        <span className={toneClass(ch === null ? null : Number(ch))}>
                          {formatChange(ch)}
                        </span>
                      </Cell>
                    );
                  })}
                </Row>
                <Group label="Leitura do radar" span={columns.length} />
                {StrategySchema.options.map((s) => (
                  <Row key={s} label={STRATEGY_LABEL[s]} highlight={s === strategy}>
                    {columns.map((c) => (
                      <Cell key={c.symbol} loading={!c.asset && !c.error} error={c.error}>
                        {c.asset && <Reading asset={c.asset} strategy={s} />}
                      </Cell>
                    ))}
                  </Row>
                ))}
                <Group label={`Contexto histórico · ${interval ?? ''}`} span={columns.length} />
                {(
                  [
                    [
                      'Variação na janela',
                      (c) => pct(c.risk?.change, true),
                      (c) => c.risk?.change ?? null,
                    ],
                    ['Volatilidade por candle', (c) => pct(c.risk?.volatility), null],
                    ['ATR (14) / preço', (c) => pct(c.risk?.atrPercent), null],
                    ['Maior queda (drawdown)', (c) => pct(c.risk?.maxDrawdown), null],
                    [
                      'Desempenho contra o BTC',
                      (c) =>
                        c.symbol === 'BTCUSDT'
                          ? 'referência'
                          : c.relative
                            ? pct(c.relative.relativeChange, true).replace('%', ' p.p.')
                            : '—',
                      (c) => c.relative?.relativeChange ?? null,
                    ],
                    [
                      'Beta contra o BTC',
                      (c) =>
                        c.symbol === 'BTCUSDT'
                          ? '1,00'
                          : c.relative?.beta != null
                            ? c.relative.beta.toLocaleString('pt-BR', {
                                maximumFractionDigits: 2,
                                minimumFractionDigits: 2,
                              })
                            : '—',
                      null,
                    ],
                    [
                      'Volume do último candle',
                      (c) =>
                        c.volume
                          ? `${c.volume.ratio.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}× a mediana`
                          : '—',
                      null,
                    ],
                  ] as const satisfies readonly [
                    string,
                    (c: (typeof columns)[number]) => string,
                    ((c: (typeof columns)[number]) => number | null) | null,
                  ][]
                ).map(([label, text, toneOf]) => (
                  <Row key={label} label={label}>
                    {columns.map((c) => (
                      <Cell key={c.symbol} loading={!c.risk && !c.error} error={c.error}>
                        <span className={cn('tabular-nums', toneOf && toneClass(toneOf(c)))}>
                          {text(c)}
                        </span>
                      </Cell>
                    ))}
                  </Row>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      <p className="text-xs text-muted-foreground">
        O contexto histórico usa os últimos 90 candles fechados do timeframe principal da estratégia
        escolhida, calculado no navegador; não entra no score.
      </p>
    </div>
  );
}

function Reading({ asset, strategy }: { asset: Asset; strategy: Strategy }) {
  const a = asset.analyses[strategy];
  if (!a) return <span className="text-xs text-muted-foreground">Sem análise ainda.</span>;
  if (!publishesDirection(asset.assetClass)) {
    return (
      <span className="text-xs text-muted-foreground">
        Dados brutos · cobertura {a.coverage ?? '—'}%
      </span>
    );
  }
  return (
    <div className="flex flex-col gap-1">
      <DirectionLabel direction={a.direction} status={a.status} className="text-sm" />
      <StrengthBar strength={a.strength} direction={a.direction} score={a.score} />
      <span className="text-[11px] text-muted-foreground">
        Cobertura {a.coverage ?? '—'}%
        {a.status !== 'COMPLETE' ? ` · ${STATUS_LABEL[a.status]}` : ''}
      </span>
    </div>
  );
}

function toneClass(n: number | null) {
  return n === null ? undefined : n > 0 ? 'text-bullish' : n < 0 ? 'text-bearish' : undefined;
}

function Group({ label, span }: { label: string; span: number }) {
  return (
    <tr className="border-b bg-secondary/30">
      <th
        colSpan={span + 1}
        scope="colgroup"
        className="px-4 py-2 text-left text-xs font-semibold tracking-wide text-muted-foreground uppercase"
      >
        {label}
      </th>
    </tr>
  );
}

function Row({
  label,
  highlight,
  children,
}: {
  label: string;
  highlight?: boolean;
  children: React.ReactNode;
}) {
  return (
    <tr className={cn('border-b last:border-0', highlight && 'bg-accent/30')}>
      <th
        scope="row"
        className={cn(
          'sticky left-0 z-10 px-4 py-3 text-left text-xs font-medium text-muted-foreground',
          highlight ? 'bg-accent' : 'bg-card',
        )}
      >
        {label}
      </th>
      {children}
    </tr>
  );
}

function Cell({
  loading,
  error,
  children,
}: {
  loading: boolean;
  error: boolean;
  children: React.ReactNode;
}) {
  return (
    <td className="px-3 py-3 align-middle">
      {error ? (
        <span className="text-xs text-destructive">Não carregou</span>
      ) : loading ? (
        <span className="block h-4 w-20 animate-pulse rounded bg-secondary" />
      ) : (
        children
      )}
    </td>
  );
}
