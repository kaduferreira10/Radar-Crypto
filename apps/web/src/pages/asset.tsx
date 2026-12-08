import { StrategySchema, type Strategy } from '@cryptoradar/core';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft } from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router';
import { CandleChart, ScoreHistoryChart } from '../components/charts.tsx';
import { DirectionLabel, StrengthBar } from '../components/direction.tsx';
import { DisclaimerNotice, useMeta } from '../components/notices.tsx';
import { FavoriteButton } from '../components/favorite.tsx';
import { SummaryCard } from '../components/summary.tsx';
import { DualTime } from '../components/time.tsx';
import { Badge } from '../components/ui/badge.tsx';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card.tsx';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table.tsx';
import { ApiError, api, type AnalysisDetail, type Asset } from '../lib/api.ts';
import {
  CATEGORY_LABEL,
  engineLevels,
  FACTOR_INFO,
  formatFactorValue,
  groupByCategory,
  signalLabel,
  valueLabel,
} from '../lib/factors.ts';
import {
  candleCloseIso,
  formatAlignment,
  formatChange,
  formatFlag,
  formatPrice,
  HORIZON_LABEL,
  STATUS_LABEL,
  STRATEGY_LABEL,
} from '../lib/format.ts';
import { paramOf, STRATEGY_PARAM, strategyFromParam } from '../lib/params.ts';
import { cn } from '../lib/utils.ts';

/** Candles pedidos à API: 150 visíveis + aquecimento da EMA 200 (450 barras). */
const CANDLE_LIMIT = 600;
const HISTORY_LIMIT = 500;

export function AssetPage() {
  const symbol = (useParams().symbol ?? '').toUpperCase();
  const [params, setParams] = useSearchParams();
  const strategy = strategyFromParam(params.get('estrategia'));
  const meta = useMeta();
  const strategyMeta = meta.data?.strategies.find((s) => s.id === strategy);

  const asset = useQuery({
    queryKey: ['asset', symbol],
    queryFn: ({ signal }) => api.asset(symbol, signal),
    refetchInterval: 60_000,
  });
  const principal = strategyMeta?.principal;
  const candles = useQuery({
    queryKey: ['candles', symbol, principal],
    queryFn: ({ signal }) => api.candles(symbol, principal!, CANDLE_LIMIT, signal),
    enabled: principal !== undefined && asset.isSuccess,
    refetchInterval: 60_000,
  });
  const history = useQuery({
    queryKey: ['history', symbol, strategy],
    queryFn: ({ signal }) => api.history(symbol, strategy, HISTORY_LIMIT, signal),
    enabled: asset.isSuccess,
  });

  if (asset.isPending) return <p className="text-muted-foreground">Carregando {symbol}…</p>;
  if (asset.isError) {
    const notFound = asset.error instanceof ApiError && asset.error.status === 404;
    return (
      <div className="flex flex-col gap-3">
        <BackLink />
        <p role="alert" className={notFound ? 'text-muted-foreground' : 'text-destructive'}>
          {notFound
            ? `O ativo ${symbol} não faz parte do radar.`
            : `Não foi possível carregar ${symbol} (${asset.error.message}).`}
        </p>
      </div>
    );
  }

  const data = asset.data;
  const analysis = data.analyses[strategy];
  const levels = principal ? engineLevels(analysis?.factors ?? null, principal) : null;
  const threshold = directionThreshold(meta.data?.engine.config);

  return (
    <div className="flex flex-col gap-5">
      <BackLink />
      <AssetHeader asset={data} />
      <DisclaimerNotice text={data.disclaimer} />
      {data.assetDisclaimer && <DisclaimerNotice text={data.assetDisclaimer} />}

      <section aria-label="Estratégias" className="grid gap-3 md:grid-cols-3">
        {StrategySchema.options.map((s) => (
          <StrategyCard
            key={s}
            strategy={s}
            analysis={data.analyses[s]}
            selected={s === strategy}
            onSelect={() => {
              const next = new URLSearchParams(params);
              next.set('estrategia', paramOf(STRATEGY_PARAM, s));
              setParams(next, { replace: true });
            }}
          />
        ))}
      </section>

      {analysis?.summary && <SummaryCard summary={analysis.summary} />}

      <Card>
        <CardHeader>
          <CardTitle>
            Gráfico {principal ?? ''} · {STRATEGY_LABEL[strategy]}
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Timeframe principal da estratégia. Linhas tracejadas: suporte e resistência usados pelo
            motor nesta análise. As EMAs 21, 50 e 200 são calculadas no navegador só para
            visualização; os valores que entraram na análise estão na tabela de fatores.
          </p>
          <Legend />
        </CardHeader>
        <CardContent>
          {candles.isError && (
            <p role="alert" className="text-destructive">
              Não foi possível carregar os candles.
            </p>
          )}
          {candles.data && principal && (
            <CandleChart
              candles={candles.data.items}
              interval={principal}
              tickSize={data.tickSize}
              support={levels?.support ?? null}
              resistance={levels?.resistance ?? null}
            />
          )}
          {!candles.data && !candles.isError && (
            <div className="h-[420px] animate-pulse rounded-lg bg-muted/40" />
          )}
        </CardContent>
      </Card>

      {analysis ? (
        <FactorsTable analysis={analysis} />
      ) : (
        <p className="text-muted-foreground">
          Ainda não há análise {STRATEGY_LABEL[strategy]} deste ativo.
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Score ao longo do tempo · {STRATEGY_LABEL[strategy]}</CardTitle>
          <p className="text-xs text-muted-foreground">
            De −100 (evidências alinhadas para baixa) a +100 (para alta). Linhas pontilhadas: limiar
            de direção (±{threshold}). Inclui todas as análises do histórico, também as sem direção.
          </p>
        </CardHeader>
        <CardContent>
          {history.data && history.data.items.length > 0 ? (
            <ScoreHistoryChart items={history.data.items} threshold={threshold} />
          ) : (
            <p className="text-sm text-muted-foreground">
              {history.isPending ? 'Carregando histórico…' : 'Sem histórico.'}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function BackLink() {
  return (
    <Link
      to="/"
      className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
    >
      <ChevronLeft aria-hidden className="size-4" /> Radar
    </Link>
  );
}

function AssetHeader({ asset }: { asset: Asset }) {
  const change = asset.price?.change24hPercent ?? null;
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <div className="flex items-center gap-1">
          <h1 className="text-2xl font-semibold">
            {asset.baseAsset}
            <span className="text-muted-foreground">/{asset.quoteAsset}</span>
          </h1>
          <FavoriteButton
            symbol={asset.symbol}
            label={asset.baseAsset}
            assetClass={asset.assetClass}
          />
        </div>
        <p className="text-xs text-muted-foreground">Binance Spot · motor v{asset.engineVersion}</p>
      </div>
      {asset.price && (
        <div className="text-right">
          <div className="text-2xl font-semibold tabular-nums">
            {formatPrice(asset.price.last, asset.tickSize)}{' '}
            <span
              className={cn(
                'text-base',
                change !== null && Number(change) > 0 && 'text-bullish',
                change !== null && Number(change) < 0 && 'text-bearish',
              )}
            >
              {formatChange(change)} <span className="text-xs text-muted-foreground">24 h</span>
            </span>
          </div>
          <div className="text-xs text-muted-foreground">
            <DualTime
              iso={candleCloseIso(asset.price.candleOpenTime, '15m')}
              prefix="Fechamento 15m de"
            />
          </div>
        </div>
      )}
    </div>
  );
}

function StrategyCard({
  strategy,
  analysis,
  selected,
  onSelect,
}: {
  strategy: Strategy;
  analysis: AnalysisDetail | null;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        'rounded-xl border bg-card p-4 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        selected && 'border-primary',
      )}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-semibold">{STRATEGY_LABEL[strategy]}</span>
        {analysis && (
          <span className="text-xs text-muted-foreground">{HORIZON_LABEL[analysis.horizon]}</span>
        )}
      </div>
      {analysis ? (
        <div className="mt-3 flex flex-col gap-2 text-sm">
          <DirectionLabel direction={analysis.direction} status={analysis.status} />
          <span className="font-medium">{formatAlignment(analysis.score, analysis.direction)}</span>
          <StrengthBar strength={analysis.strength} direction={analysis.direction} />
          <span className="text-xs text-muted-foreground">
            Cobertura {analysis.coverage ?? '—'}% · {STATUS_LABEL[analysis.status]}
          </span>
          <div className="text-xs text-muted-foreground">
            <DualTime iso={analysis.asOf} prefix="Análise de" />
          </div>
          {analysis.flags.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {analysis.flags.map((f) => (
                <Badge key={f} variant={f.startsWith('sem_') ? 'outline' : 'warning'}>
                  {formatFlag(f)}
                </Badge>
              ))}
            </div>
          )}
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">Sem análise ainda.</p>
      )}
    </button>
  );
}

function FactorsTable({ analysis }: { analysis: AnalysisDetail }) {
  const groups = groupByCategory(analysis.factors ?? []);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Fatores da análise</CardTitle>
        <p className="text-xs text-muted-foreground">
          Cada fator dá um sinal de −1 a +1, multiplicado pelo peso. Fatores indisponíveis ficam
          fora da soma e reduzem a cobertura. Os valores são exatamente os usados pelo motor.
        </p>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fator</TableHead>
              <TableHead>Timeframe</TableHead>
              <TableHead>Valores usados</TableHead>
              <TableHead>Sinal</TableHead>
              <TableHead className="text-right">Peso</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {groups.map(({ category, factors }) => [
              <TableRow key={`cat-${category}`} className="hover:bg-transparent">
                <TableCell colSpan={5} className="pt-4 text-xs font-semibold text-muted-foreground">
                  {category === 'other' ? 'Outros' : CATEGORY_LABEL[category]}
                </TableCell>
              </TableRow>,
              ...factors.map((f) => (
                <TableRow key={`${f.id}-${f.tf}`}>
                  <TableCell>
                    <div className="font-medium">{FACTOR_INFO[f.id]?.label ?? f.id}</div>
                    <div className="text-xs text-muted-foreground">
                      {FACTOR_INFO[f.id]?.description}
                    </div>
                  </TableCell>
                  <TableCell>{f.tf}</TableCell>
                  <TableCell className="text-xs tabular-nums">
                    {Object.entries(f.values).map(([k, v]) => (
                      <div key={k}>
                        <span className="text-muted-foreground">{valueLabel(k)}:</span>{' '}
                        {formatFactorValue(k, v)}
                      </div>
                    ))}
                  </TableCell>
                  <TableCell
                    className={cn(
                      f.signal !== null && f.signal > 0 && 'text-bullish',
                      f.signal !== null && f.signal < 0 && 'text-bearish',
                      f.signal === null && 'text-muted-foreground',
                    )}
                  >
                    {signalLabel(f.signal)}
                    {f.signal !== null && (
                      <span className="text-xs text-muted-foreground"> ({f.signal})</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {f.weight.toLocaleString('pt-BR', { maximumFractionDigits: 4 })}
                  </TableCell>
                </TableRow>
              )),
            ])}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function Legend() {
  const items = [
    ['EMA 21', 'bg-[#7cc4fa]'],
    ['EMA 50', 'bg-[#f5c451]'],
    ['EMA 200', 'bg-[#c08bf5]'],
  ] as const;
  return (
    <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
      {items.map(([label, color]) => (
        <span key={label} className="inline-flex items-center gap-1.5">
          <span aria-hidden className={cn('h-0.5 w-4', color)} />
          {label}
        </span>
      ))}
    </div>
  );
}

/** Limiar de direção lido da configuração publicada em /v1/meta (30 na v1.0.0). */
export function directionThreshold(config: unknown): number {
  const th = (config as { thresholds?: { direction?: unknown } } | null)?.thresholds?.direction;
  return typeof th === 'number' ? th : 30;
}
