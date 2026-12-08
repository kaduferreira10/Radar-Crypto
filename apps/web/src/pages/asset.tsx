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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card.tsx';
import { Skeleton } from '../components/ui/skeleton.tsx';
import { EmptyState, ErrorState, LoadingState, SectionTitle } from '../components/page.tsx';
import { useIsMobile } from '../lib/use-mobile.ts';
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
  DIRECTION_LABEL,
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

  if (asset.isPending) {
    return (
      <div className="flex flex-col gap-4">
        <BackLink />
        <LoadingState label={`Carregando ${symbol}…`} rows={0} />
        <Skeleton className="h-28 rounded-xl" />
        <div className="grid gap-3 md:grid-cols-3">
          <Skeleton className="h-40 rounded-xl" />
          <Skeleton className="hidden h-40 rounded-xl md:block" />
          <Skeleton className="hidden h-40 rounded-xl md:block" />
        </div>
        <Skeleton className="h-80 rounded-xl" />
      </div>
    );
  }
  if (asset.isError) {
    const notFound = asset.error instanceof ApiError && asset.error.status === 404;
    return (
      <div className="flex flex-col gap-3">
        <BackLink />
        {notFound ? (
          <EmptyState>
            <span role="alert">O ativo {symbol} não faz parte do radar.</span>
          </EmptyState>
        ) : (
          <ErrorState onRetry={() => void asset.refetch()}>
            Não foi possível carregar {symbol} ({asset.error.message}).
          </ErrorState>
        )}
      </div>
    );
  }

  const data = asset.data;
  const analysis = data.analyses[strategy];
  const levels = principal ? engineLevels(analysis?.factors ?? null, principal) : null;
  const threshold = directionThreshold(meta.data?.engine.config);

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <BackLink />
      <AssetHeader asset={data} />
      <DisclaimerNotice text={data.disclaimer} />
      {data.assetDisclaimer && <DisclaimerNotice text={data.assetDisclaimer} />}

      <section aria-label="Estratégias" className="flex flex-col gap-2">
        <SectionTitle hint="Toque numa estratégia para ver os detalhes dela.">
          Análise por estratégia
        </SectionTitle>
        <div className="grid gap-3 md:grid-cols-3">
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
        </div>
      </section>

      {analysis && <ReadingCard asset={data} strategy={strategy} analysis={analysis} />}

      {analysis?.summary && <SummaryCard summary={analysis.summary} />}

      <Card>
        <CardHeader>
          <CardTitle>
            Gráfico {principal ?? ''} · {STRATEGY_LABEL[strategy]}
          </CardTitle>
          <CardDescription>
            Timeframe principal da estratégia. Linhas tracejadas: suporte e resistência usados pelo
            motor nesta análise. As EMAs 21, 50 e 200 são calculadas no navegador só para
            visualização; os valores que entraram na análise estão na tabela de fatores.
          </CardDescription>
          <Legend />
        </CardHeader>
        <CardContent className="px-2 sm:px-5">
          {candles.isError && (
            <ErrorState onRetry={() => void candles.refetch()}>
              Não foi possível carregar os candles.
            </ErrorState>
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
          {!candles.data && !candles.isError && <Skeleton className="h-[320px] sm:h-[420px]" />}
        </CardContent>
      </Card>

      {analysis ? (
        <FactorsSection analysis={analysis} />
      ) : (
        <EmptyState>Ainda não há análise {STRATEGY_LABEL[strategy]} deste ativo.</EmptyState>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Score ao longo do tempo · {STRATEGY_LABEL[strategy]}</CardTitle>
          <CardDescription>
            De −100 (evidências alinhadas para baixa) a +100 (para alta). Linhas pontilhadas: limiar
            de direção (±{threshold}). Inclui todas as análises do histórico, também as sem direção.
          </CardDescription>
        </CardHeader>
        <CardContent className="px-2 sm:px-5">
          {history.data && history.data.items.length > 0 ? (
            <ScoreHistoryChart items={history.data.items} threshold={threshold} />
          ) : history.isPending ? (
            <>
              <p className="sr-only">Carregando histórico…</p>
              <Skeleton className="h-48 sm:h-56" />
            </>
          ) : (
            <p className="px-2 text-sm text-muted-foreground">Sem histórico.</p>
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
  const n = change === null ? 0 : Number(change);
  return (
    <Card className="flex flex-wrap items-end justify-between gap-4 p-4 sm:p-5">
      <div className="min-w-0">
        <div className="flex items-center gap-1">
          <h1 className="text-2xl font-semibold sm:text-3xl">
            {asset.baseAsset}
            <span className="text-muted-foreground">/{asset.quoteAsset}</span>
          </h1>
          <FavoriteButton
            symbol={asset.symbol}
            label={asset.baseAsset}
            assetClass={asset.assetClass}
          />
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Binance Spot · motor v{asset.engineVersion}
        </p>
      </div>
      {asset.price && (
        <div className="flex flex-col gap-1 sm:items-end">
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-semibold tabular-nums sm:text-3xl">
              {formatPrice(asset.price.last, asset.tickSize)}
            </span>
            <Badge
              variant={n > 0 ? 'bullish' : n < 0 ? 'bearish' : 'outline'}
              className="tabular-nums"
            >
              {formatChange(change)} <span className="font-normal opacity-80">24 h</span>
            </Badge>
          </div>
          <div className="text-xs text-muted-foreground sm:text-right">
            <DualTime
              iso={candleCloseIso(asset.price.candleOpenTime, '15m')}
              prefix="Fechamento 15m de"
            />
          </div>
        </div>
      )}
    </Card>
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
        'rounded-xl border bg-card p-4 text-left shadow-xs transition-[border-color,box-shadow,background-color] hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        selected && 'border-primary bg-accent/40 shadow-sm ring-1 ring-primary/20',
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
            <div className="flex flex-wrap gap-1 pt-1">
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

function signalVariant(signal: number | null) {
  if (signal === null) return 'outline' as const;
  if (signal > 0) return 'bullish' as const;
  if (signal < 0) return 'bearish' as const;
  return 'default' as const;
}

function SignalBadge({ signal }: { signal: number | null }) {
  return (
    <Badge variant={signalVariant(signal)}>
      {signalLabel(signal)}
      {signal !== null && <span className="font-normal opacity-75">({signal})</span>}
    </Badge>
  );
}

const weightText = (w: number) => w.toLocaleString('pt-BR', { maximumFractionDigits: 4 });

/** Leitura geral: contagem dos sinais dos fatores e concordância entre estratégias. */
function ReadingCard({
  asset,
  strategy,
  analysis,
}: {
  asset: Asset;
  strategy: Strategy;
  analysis: AnalysisDetail;
}) {
  const factors = analysis.factors ?? [];
  const tally = {
    up: factors.filter((f) => f.signal !== null && f.signal > 0).length,
    down: factors.filter((f) => f.signal !== null && f.signal < 0).length,
    flat: factors.filter((f) => f.signal === 0).length,
    none: factors.filter((f) => f.signal === null).length,
  };
  const directions = StrategySchema.options.map((s) => ({
    strategy: s,
    analysis: asset.analyses[s],
  }));
  const published = directions.filter((d) => d.analysis?.direction);
  const same =
    published.length === directions.length &&
    published.every((d) => d.analysis?.direction === published[0]?.analysis?.direction);
  const total = factors.length || 1;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Leitura geral · {STRATEGY_LABEL[strategy]}</CardTitle>
        <CardDescription>
          Quantos fatores desta análise apontam para cada lado. É só a contagem: o score pesa cada
          fator de forma diferente (veja os pesos na tabela de fatores).
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-5 md:grid-cols-2">
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <DirectionLabel direction={analysis.direction} status={analysis.status} />
            <StrengthBar strength={analysis.strength} direction={analysis.direction} />
          </div>
          <div aria-hidden className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-secondary">
            {(
              [
                [tally.up, 'bg-bullish-fill'],
                [tally.flat, 'bg-neutral-fill'],
                [tally.down, 'bg-bearish-fill'],
              ] as const
            ).map(([n, color]) =>
              n > 0 ? (
                <div key={color} className={color} style={{ width: `${(n / total) * 100}%` }} />
              ) : null,
            )}
          </div>
          <dl className="grid grid-cols-4 gap-2 text-sm">
            {(
              [
                ['Apontam alta', tally.up, 'text-bullish'],
                ['Apontam baixa', tally.down, 'text-bearish'],
                ['Neutros', tally.flat, 'text-foreground'],
                ['Indisponíveis', tally.none, 'text-muted-foreground'],
              ] as const
            ).map(([label, n, color]) => (
              <div key={label} className="flex flex-col">
                <dt className="text-[11px] text-muted-foreground sm:text-xs">{label}</dt>
                <dd className={cn('text-lg font-semibold tabular-nums', color)}>{n}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="flex flex-col gap-2 border-t pt-4 md:border-t-0 md:border-l md:pt-0 md:pl-5">
          <h4 className="text-xs font-semibold text-muted-foreground">
            Concordância entre estratégias
          </h4>
          <p className="text-sm">
            {same
              ? `As três estratégias apontam a mesma direção (${DIRECTION_LABEL[published[0]!.analysis!.direction!]}).`
              : published.length < 2
                ? 'Ainda não há direção publicada em estratégias suficientes para comparar.'
                : 'As estratégias divergem: horizontes diferentes podem contar histórias diferentes.'}
          </p>
          <ul className="flex flex-col divide-y rounded-lg border text-sm">
            {directions.map((d) => (
              <li key={d.strategy} className="flex items-center justify-between gap-2 px-3 py-2">
                <span className="text-muted-foreground">{STRATEGY_LABEL[d.strategy]}</span>
                {d.analysis ? (
                  <DirectionLabel
                    direction={d.analysis.direction}
                    status={d.analysis.status}
                    className="text-xs"
                  />
                ) : (
                  <span className="text-xs text-muted-foreground">sem análise</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}

function FactorsSection({ analysis }: { analysis: AnalysisDetail }) {
  const groups = groupByCategory(analysis.factors ?? []);
  const mobile = useIsMobile();
  return (
    <Card aria-label="Fatores da análise" role="region">
      <CardHeader>
        <CardTitle>Fatores da análise</CardTitle>
        <CardDescription>
          Cada fator dá um sinal de −1 a +1, multiplicado pelo peso. Fatores indisponíveis ficam
          fora da soma e reduzem a cobertura. Os valores são exatamente os usados pelo motor.
        </CardDescription>
      </CardHeader>
      {mobile ? (
        <CardContent className="flex flex-col gap-5">
          {groups.map(({ category, factors }) => (
            <section key={category} className="flex flex-col gap-2">
              <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {category === 'other' ? 'Outros' : CATEGORY_LABEL[category]}
              </h4>
              <ul className="flex flex-col gap-2">
                {factors.map((f) => (
                  <li key={`${f.id}-${f.tf}`} className="rounded-lg border p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-medium">
                          {FACTOR_INFO[f.id]?.label ?? f.id}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {f.tf} · peso {weightText(f.weight)}
                        </div>
                      </div>
                      <SignalBadge signal={f.signal} />
                    </div>
                    <details className="group mt-2 text-xs">
                      <summary className="cursor-pointer list-none text-primary select-none group-open:mb-1.5 [&::-webkit-details-marker]:hidden">
                        <span className="group-open:hidden">Ver valores usados</span>
                        <span className="hidden group-open:inline">Ocultar valores</span>
                      </summary>
                      <p className="mb-1.5 text-muted-foreground">
                        {FACTOR_INFO[f.id]?.description}
                      </p>
                      <dl className="grid grid-cols-2 gap-x-3 gap-y-1 tabular-nums">
                        {Object.entries(f.values).map(([k, v]) => (
                          <div key={k} className="contents">
                            <dt className="text-muted-foreground">{valueLabel(k)}</dt>
                            <dd className="text-right">{formatFactorValue(k, v)}</dd>
                          </div>
                        ))}
                      </dl>
                    </details>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </CardContent>
      ) : (
        <CardContent className="px-0 pb-0 sm:px-0 sm:pb-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Fator</TableHead>
                <TableHead>Timeframe</TableHead>
                <TableHead>Valores usados</TableHead>
                <TableHead>Sinal</TableHead>
                <TableHead className="text-right">Peso</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {groups.map(({ category, factors }) => [
                <TableRow key={`cat-${category}`} className="bg-secondary/30 hover:bg-secondary/30">
                  <TableCell
                    colSpan={5}
                    className="py-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                  >
                    {category === 'other' ? 'Outros' : CATEGORY_LABEL[category]}
                  </TableCell>
                </TableRow>,
                ...factors.map((f) => (
                  <TableRow key={`${f.id}-${f.tf}`}>
                    <TableCell className="max-w-80">
                      <div className="font-medium">{FACTOR_INFO[f.id]?.label ?? f.id}</div>
                      <div className="text-xs text-muted-foreground">
                        {FACTOR_INFO[f.id]?.description}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{f.tf}</Badge>
                    </TableCell>
                    <TableCell className="text-xs tabular-nums">
                      {Object.entries(f.values).map(([k, v]) => (
                        <div key={k}>
                          <span className="text-muted-foreground">{valueLabel(k)}:</span>{' '}
                          {formatFactorValue(k, v)}
                        </div>
                      ))}
                    </TableCell>
                    <TableCell>
                      <SignalBadge signal={f.signal} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {weightText(f.weight)}
                    </TableCell>
                  </TableRow>
                )),
              ])}
            </TableBody>
          </Table>
        </CardContent>
      )}
    </Card>
  );
}

function Legend() {
  const items = [
    ['EMA 21', 'bg-[#2563eb]'],
    ['EMA 50', 'bg-[#d97706]'],
    ['EMA 200', 'bg-[#7c3aed]'],
    ['Suporte (motor)', 'h-0 border-t-2 border-dashed border-[#087f5b]'],
    ['Resistência (motor)', 'h-0 border-t-2 border-dashed border-[#b42318]'],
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
