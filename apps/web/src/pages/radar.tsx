import {
  BRAND,
  INFORMATIONAL_DISCLAIMER,
  StrategySchema,
  TOKENIZED_STOCK_DISCLAIMER,
  type AssetClass,
  type Direction,
  type Strategy,
} from '@cryptoradar/core';
import { ArrowDown, ArrowDownRight, ArrowRight, ArrowUp, ArrowUpRight, Star } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { DirectionLabel, StrengthBar } from '../components/direction.tsx';
import { FavoriteButton } from '../components/favorite.tsx';
import { DisclaimerNotice } from '../components/notices.tsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  SectionTitle,
} from '../components/page.tsx';
import { DualTime } from '../components/time.tsx';
import { Badge } from '../components/ui/badge.tsx';
import { Button } from '../components/ui/button.tsx';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card.tsx';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table.tsx';
import { Tabs, TabsList, TabsTrigger } from '../components/ui/tabs.tsx';
import { marketBreadth, publishesDirection, type Breadth } from '../lib/analytics.ts';
import type { RadarItem } from '../lib/api.ts';
import {
  candleCloseIso,
  DIRECTION_LABEL,
  formatChange,
  formatFlag,
  formatLocal,
  formatPrice,
  formatUtc,
  HORIZON_LABEL,
  STATUS_LABEL,
  STRATEGY_LABEL,
} from '../lib/format.ts';
import {
  assetClassFromParam,
  ASSET_CLASS_PARAM,
  directionFromParam,
  DIRECTION_PARAM,
  paramOf,
  STRATEGY_PARAM,
  strategyFromParam,
} from '../lib/params.ts';
import { isFavorite, usePreferences } from '../lib/preferences.ts';
import { useAllRadars, useRadar } from '../lib/queries.ts';
import { useIsMobile } from '../lib/use-mobile.ts';
import { cn } from '../lib/utils.ts';

/** Ordenação da lista (?ordem=). Os sem direção ficam sempre no fim. */
const SORTS = {
  alinhamento: 'Alinhamento',
  variacao: 'Variação 24 h',
  cobertura: 'Cobertura',
  nome: 'Nome',
} as const;
type SortKey = keyof typeof SORTS;

function sortItems(items: readonly RadarItem[], key: SortKey): RadarItem[] {
  const change = (i: RadarItem) =>
    i.price?.change24hPercent != null ? Number(i.price.change24hPercent) : -Infinity;
  const list = [...items];
  if (key === 'variacao') list.sort((a, b) => change(b) - change(a));
  else if (key === 'cobertura') list.sort((a, b) => (b.coverage ?? -1) - (a.coverage ?? -1));
  else if (key === 'nome') list.sort((a, b) => a.baseAsset.localeCompare(b.baseAsset));
  // "alinhamento": a ordem da API (maior alinhamento primeiro).
  return list;
}

const assetHref = (symbol: string, strategy: Strategy) =>
  `/ativo/${symbol}?estrategia=${paramOf(STRATEGY_PARAM, strategy)}`;

export function RadarPage() {
  const [params, setParams] = useSearchParams();
  const prefs = usePreferences();
  // O endereço manda; sem parâmetro, vale a preferência guardada no navegador.
  const strategy = strategyFromParam(
    params.get('estrategia'),
    prefs.defaultStrategy ?? 'SWING_TRADE',
  );
  const assetClass = assetClassFromParam(params.get('secao'), prefs.defaultAssetClass ?? 'CRYPTO');
  const directional = publishesDirection(assetClass);
  const direction = directional ? directionFromParam(params.get('direcao')) : null;
  const onlyFavorites = params.get('favoritos') === '1';
  const view = directional && params.get('visao') === 'mapa' ? 'mapa' : 'lista';
  const sort: SortKey =
    (params.get('ordem') as SortKey) in SORTS ? (params.get('ordem') as SortKey) : 'alinhamento';
  const mobile = useIsMobile();
  const stocks = assetClass === 'TOKENIZED_STOCK';

  const radar = useRadar(strategy, assetClass);
  const all = useAllRadars('CRYPTO', directional);

  const update = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const items = radar.data?.items ?? [];
  const visible = sortItems(
    items.filter(
      (i) =>
        (!direction || i.direction === direction) &&
        (!onlyFavorites || isFavorite(prefs, i.symbol)),
    ),
    sort,
  );
  // Favoritos desta seção que não estão na seleção vigente (saíram da lista).
  const outside = onlyFavorites
    ? prefs.favorites.filter(
        (f) => f.assetClass === assetClass && !items.some((i) => i.symbol === f.symbol),
      )
    : [];
  const withDirection = directional ? visible.filter((i) => i.direction !== null) : visible;
  // "Sem derivativos" em todas as linhas vira um aviso único no topo.
  const allWithoutDerivatives =
    items.length > 0 && items.every((i) => i.flags.includes('sem_derivativos'));
  const rowProps = {
    strategy,
    assetClass,
    directional,
    hiddenFlags: allWithoutDerivatives ? ['sem_derivativos'] : [],
  };
  const undirected = directional && !direction ? visible.filter((i) => i.direction === null) : [];

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <PageHeader
        title="Radar"
        description={
          <span className="hidden sm:inline">
            Onde as evidências técnicas de cada ativo estão alinhadas, por quê, e com que cobertura.
            O alinhamento vai de 0 a 100 e <strong className="text-foreground">não</strong> é
            probabilidade de alta nem de lucro.
          </span>
        }
      />
      <DisclaimerNotice text={radar.data?.disclaimer ?? INFORMATIONAL_DISCLAIMER} />

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        {/* Seções separadas: ações tokenizadas nunca entram no ranking de cripto. */}
        <Tabs
          value={assetClass}
          onValueChange={(v) => update('secao', paramOf(ASSET_CLASS_PARAM, v as AssetClass))}
        >
          <TabsList aria-label="Seção" className="w-full md:w-auto">
            <TabsTrigger value="CRYPTO" className="flex-1 md:flex-none">
              Criptomoedas
            </TabsTrigger>
            <TabsTrigger value="TOKENIZED_STOCK" className="flex-1 md:flex-none">
              Ações tokenizadas
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <Tabs
          value={strategy}
          onValueChange={(v) => update('estrategia', paramOf(STRATEGY_PARAM, v as Strategy))}
        >
          <TabsList aria-label="Estratégia" className="w-full md:w-auto">
            {StrategySchema.options.map((s) => (
              <TabsTrigger key={s} value={s} className="flex-1 md:flex-none">
                {STRATEGY_LABEL[s]}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>
      {stocks && (
        <>
          <DisclaimerNotice text={radar.data?.assetDisclaimer ?? TOKENIZED_STOCK_DISCLAIMER} />
          <p className="rounded-xl border border-dashed bg-card/60 p-3.5 text-xs leading-relaxed text-muted-foreground">
            <strong className="text-foreground">Só dados brutos.</strong> Ações tokenizadas
            representam valores mobiliários; por cautela regulatória, o {BRAND.name} não publica
            direção nem alinhamento delas, só preço, variação, cobertura e os valores de cada
            indicador. Negociadas na Binance desde junho de 2026, ainda têm pouco histórico: a
            estratégia Swing usa menos indicadores e a Position fica com dados insuficientes até
            acumular velas.
          </p>
        </>
      )}

      {directional && radar.data && items.length > 0 && (
        <MarketOverview
          items={items}
          strategy={strategy}
          horizon={radar.data.horizon}
          breadths={StrategySchema.options.map((s, i) => ({
            strategy: s,
            breadth: all[i]?.data ? marketBreadth(all[i].data.items) : null,
          }))}
          onStrategy={(s) => update('estrategia', paramOf(STRATEGY_PARAM, s))}
        />
      )}

      <section aria-labelledby="lista-ativos" className="flex flex-col gap-3">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center justify-between gap-3">
            <SectionTitle id="lista-ativos">
              Ativos{radar.data ? ` (${visible.length})` : ''}
            </SectionTitle>
            {directional && (
              <Tabs
                value={view}
                onValueChange={(v) => update('visao', v === 'mapa' ? 'mapa' : null)}
              >
                <TabsList aria-label="Visualização" className="h-9">
                  <TabsTrigger value="lista" className="h-7 text-xs">
                    Lista
                  </TabsTrigger>
                  <TabsTrigger value="mapa" className="h-7 text-xs">
                    Mapa das 3 estratégias
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            )}
          </div>
          {view === 'lista' && (
            <div
              role="group"
              aria-label="Filtros"
              className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"
            >
              {directional && (
                <>
                  <Button
                    size="sm"
                    variant="chip"
                    aria-pressed={direction === null}
                    onClick={() => update('direcao', null)}
                  >
                    Todas
                  </Button>
                  {(['BULLISH', 'BEARISH', 'NEUTRAL'] as const).map((d) => (
                    <Button
                      key={d}
                      size="sm"
                      variant="chip"
                      aria-pressed={direction === d}
                      onClick={() => update('direcao', paramOf(DIRECTION_PARAM, d))}
                    >
                      {DIRECTION_LABEL[d]}
                    </Button>
                  ))}
                </>
              )}
              <Button
                size="sm"
                variant="chip"
                aria-pressed={onlyFavorites}
                onClick={() => update('favoritos', onlyFavorites ? null : '1')}
              >
                <Star aria-hidden className={cn('size-3.5', onlyFavorites && 'fill-current')} />
                Favoritos
              </Button>
            </div>
          )}
        </div>

        {radar.data && view === 'lista' && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              {STRATEGY_LABEL[strategy]}: {HORIZON_LABEL[radar.data.horizon]} · motor v
              {radar.data.engineVersion} · {items.length} ativos
              {allWithoutDerivatives && (
                <>
                  {' · '}
                  <Badge variant="warning">Sem derivativos: análises só com Spot</Badge>
                </>
              )}
            </p>
            {mobile && visible.length > 1 && (
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                Ordenar por
                <select
                  value={sort}
                  onChange={(e) =>
                    update('ordem', e.target.value === 'alinhamento' ? null : e.target.value)
                  }
                  className="h-8 rounded-lg border border-input bg-card px-2 text-xs text-foreground"
                >
                  {Object.entries(SORTS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        )}

        {radar.isPending && <LoadingState label="Carregando radar…" rows={mobile ? 4 : 6} />}
        {radar.isError && (
          <ErrorState onRetry={() => void radar.refetch()}>
            Não foi possível carregar o radar ({radar.error.message}).
          </ErrorState>
        )}
        {view === 'mapa' && radar.data && (
          <StrategyHeatmap
            radars={all.map((r) => r.data?.items ?? null)}
            order={visible}
            current={strategy}
          />
        )}
        {view === 'lista' && radar.data && visible.length === 0 && (
          <EmptyState>
            {items.length === 0 && stocks
              ? 'Nenhuma ação tokenizada selecionada ainda.'
              : onlyFavorites && !prefs.favorites.some((f) => f.assetClass === assetClass)
                ? 'Nenhum favorito nesta seção. Toque na estrela ao lado de um ativo para marcar.'
                : 'Nenhum ativo com esse filtro.'}
          </EmptyState>
        )}
        {view === 'lista' && visible.length > 0 && mobile && (
          <div className="flex flex-col gap-2">
            <ul aria-label="Ativos" className="flex flex-col gap-2">
              {withDirection.map((item) => (
                <RadarCard key={item.symbol} item={item} {...rowProps} />
              ))}
            </ul>
            {undirected.length > 0 && (
              <>
                <p className="pt-3 text-xs text-muted-foreground">{UNDIRECTED_NOTE}</p>
                <ul aria-label="Ativos sem direção" className="flex flex-col gap-2">
                  {undirected.map((item) => (
                    <RadarCard key={item.symbol} item={item} {...rowProps} />
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
        {view === 'lista' && visible.length > 0 && !mobile && (
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <SortHead label="Ativo" sortKey="nome" sort={sort} onSort={update} />
                  {directional && <TableHead>Direção</TableHead>}
                  {directional && (
                    <SortHead
                      label="Alinhamento"
                      sortKey="alinhamento"
                      sort={sort}
                      onSort={update}
                    />
                  )}
                  <SortHead
                    label="Cobertura"
                    sortKey="cobertura"
                    sort={sort}
                    onSort={update}
                    title="Parte do peso dos fatores que tinha dados"
                  />
                  <TableHead className="text-right">Preço (fech. 15m)</TableHead>
                  <SortHead
                    label="24 h"
                    sortKey="variacao"
                    sort={sort}
                    onSort={update}
                    className="text-right"
                  />
                  <TableHead>Análise</TableHead>
                  <TableHead>Alertas</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {withDirection.map((item) => (
                  <RadarRow key={item.symbol} item={item} {...rowProps} />
                ))}
                {undirected.length > 0 && (
                  <TableRow className="bg-secondary/40 hover:bg-secondary/40">
                    <TableCell colSpan={8} className="py-2.5 text-xs text-muted-foreground">
                      {UNDIRECTED_NOTE}
                    </TableCell>
                  </TableRow>
                )}
                {undirected.map((item) => (
                  <RadarRow key={item.symbol} item={item} {...rowProps} />
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
      </section>

      {radar.data && outside.length > 0 && (
        <section aria-label="Favoritos fora da seleção atual" className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold">Fora da seleção atual</h2>
          <p className="text-xs text-muted-foreground">
            Favoritos que saíram da lista acompanhada. Não recebem análises novas, mas a página e o
            histórico continuam disponíveis.
          </p>
          <ul className="flex flex-wrap gap-2">
            {outside.map((f) => (
              <li
                key={f.symbol}
                className="flex items-center gap-1 rounded-lg border bg-card py-1 pr-3 pl-1 shadow-xs"
              >
                <FavoriteButton symbol={f.symbol} label={f.symbol} assetClass={f.assetClass} />
                <Link to={`/ativo/${f.symbol}`} className="text-sm font-medium hover:underline">
                  {f.symbol}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function SortHead({
  label,
  sortKey,
  sort,
  onSort,
  className,
  title,
}: {
  label: string;
  sortKey: SortKey;
  sort: SortKey;
  onSort: (key: string, value: string | null) => void;
  className?: string;
  title?: string;
}) {
  const active = sort === sortKey;
  return (
    <TableHead
      className={className}
      title={title}
      aria-sort={active ? (sortKey === 'nome' ? 'ascending' : 'descending') : 'none'}
    >
      <button
        type="button"
        onClick={() => onSort('ordem', sortKey === 'alinhamento' ? null : sortKey)}
        className={cn(
          'inline-flex items-center gap-1 rounded uppercase hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          active && 'text-foreground',
        )}
      >
        {label}
        {active &&
          (sortKey === 'nome' ? (
            <ArrowUp aria-hidden className="size-3" />
          ) : (
            <ArrowDown aria-hidden className="size-3" />
          ))}
      </button>
    </TableHead>
  );
}

const DIRECTION_ORDER = ['BULLISH', 'NEUTRAL', 'BEARISH'] as const;
const FILL: Record<(typeof DIRECTION_ORDER)[number] | 'NONE', string> = {
  BULLISH: 'bg-bullish-fill',
  NEUTRAL: 'bg-neutral-fill',
  BEARISH: 'bg-bearish-fill',
  NONE: 'bg-secondary',
};

/**
 * Panorama: regime de mercado (amplitude nas três estratégias), contagem da
 * estratégia aberta e os maiores alinhamentos. Só contagens e ordenações dos
 * dados já publicados (nada é recalculado); destaques não são recomendações.
 */
function MarketOverview({
  items,
  strategy,
  horizon,
  breadths,
  onStrategy,
}: {
  items: readonly RadarItem[];
  strategy: Strategy;
  horizon: keyof typeof HORIZON_LABEL;
  breadths: readonly { strategy: Strategy; breadth: Breadth | null }[];
  onStrategy: (s: Strategy) => void;
}) {
  const current = marketBreadth(items);
  const top = (d: Direction) =>
    items
      .filter((i) => i.direction === d && i.strength !== null)
      .sort((a, b) => (b.strength ?? 0) - (a.strength ?? 0))
      .slice(0, 3);

  return (
    <section aria-label="Panorama" className="grid gap-3 lg:grid-cols-5">
      <Card className="lg:col-span-5">
        <CardHeader className="pb-1 sm:pb-2">
          <CardTitle>Regime de mercado</CardTitle>
          <CardDescription>
            Amplitude técnica do universo acompanhado: quantos ativos estão com evidências alinhadas
            para cada lado. Regime = 60% ou mais dos ativos com direção numa mesma leitura.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-2 sm:grid-cols-3">
            {breadths.map(({ strategy: s, breadth }) => (
              <li key={s}>
                <button
                  type="button"
                  aria-pressed={s === strategy}
                  onClick={() => onStrategy(s)}
                  className={cn(
                    'flex w-full flex-col gap-2 rounded-lg border p-3 text-left transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    s === strategy && 'border-primary bg-accent/40',
                  )}
                >
                  <span className="flex items-baseline justify-between gap-2 text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">{STRATEGY_LABEL[s]}</span>
                    {breadth ? `${breadth.total} ativos` : 'carregando…'}
                  </span>
                  <span className={cn('text-sm font-semibold', breadthColor(breadth))}>
                    {breadth?.label ?? '—'}
                  </span>
                  <BreadthBar breadth={breadth} />
                </button>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Panorama · {STRATEGY_LABEL[strategy]}</CardTitle>
          <CardDescription>
            Direção das análises mais recentes ({HORIZON_LABEL[horizon]}).
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <dl className="grid grid-cols-4 gap-2 text-center sm:text-left">
            {(
              [
                ['BULLISH', 'Em alta', 'text-bullish'],
                ['NEUTRAL', 'Neutros', 'text-foreground'],
                ['BEARISH', 'Em baixa', 'text-bearish'],
                ['NONE', 'Sem direção', 'text-muted-foreground'],
              ] as const
            ).map(([k, label, color]) => (
              <div key={k} className="flex flex-col gap-0.5">
                <dt className="flex items-center justify-center gap-1 text-[11px] whitespace-nowrap text-muted-foreground sm:justify-start sm:gap-1.5 sm:text-xs">
                  <span aria-hidden className={cn('size-2 rounded-full', FILL[k])} />
                  {label}
                </dt>
                <dd className={cn('text-lg font-semibold tabular-nums sm:text-xl', color)}>
                  {current.counts[k]}
                </dd>
              </div>
            ))}
          </dl>
          <dl className="grid grid-cols-2 gap-3 border-t pt-3 text-xs">
            <div>
              <dt className="text-muted-foreground">Variação mediana em 24 h</dt>
              <dd
                className={cn(
                  'text-sm font-semibold tabular-nums',
                  changeClass(
                    current.medianChange24h === null ? null : String(current.medianChange24h),
                  ),
                )}
              >
                {current.medianChange24h === null
                  ? '—'
                  : formatChange(current.medianChange24h.toFixed(2))}
              </dd>
            </div>
            <div title="Desvio-padrão dos scores publicados: quanto maior, mais os ativos contam histórias diferentes.">
              <dt className="text-muted-foreground">Dispersão dos scores</dt>
              <dd className="text-sm font-semibold tabular-nums">
                {current.scoreDispersion === null
                  ? '—'
                  : current.scoreDispersion.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>
      <Card className="lg:col-span-3">
        <CardHeader>
          <CardTitle>Maior alinhamento agora</CardTitle>
          <CardDescription>
            Os ativos cujas evidências mais concordam entre si em cada direção. Não é recomendação.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          {(['BULLISH', 'BEARISH'] as const).map((d) => (
            <Highlights key={d} direction={d} items={top(d)} strategy={strategy} />
          ))}
        </CardContent>
      </Card>
    </section>
  );
}

function breadthColor(b: Breadth | null) {
  if (!b) return 'text-muted-foreground';
  if (b.label === 'Amplitude de alta') return 'text-bullish';
  if (b.label === 'Amplitude de baixa') return 'text-bearish';
  return 'text-foreground';
}

function BreadthBar({ breadth }: { breadth: Breadth | null }) {
  if (!breadth || breadth.total === 0) return <span className="h-2 rounded-full bg-secondary" />;
  const segments = [...DIRECTION_ORDER, 'NONE' as const].filter((k) => breadth.counts[k] > 0);
  return (
    <span className="flex flex-col gap-1">
      <span aria-hidden className="flex h-2 gap-0.5 overflow-hidden rounded-full">
        {segments.map((k) => (
          <span
            key={k}
            className={FILL[k]}
            style={{ width: `${(breadth.counts[k] / breadth.total) * 100}%` }}
          />
        ))}
      </span>
      <span className="text-[11px] text-muted-foreground tabular-nums">
        {breadth.counts.BULLISH} alta · {breadth.counts.NEUTRAL} neutros · {breadth.counts.BEARISH}{' '}
        baixa{breadth.counts.NONE > 0 ? ` · ${breadth.counts.NONE} sem direção` : ''}
      </span>
    </span>
  );
}

function Highlights({
  direction,
  items,
  strategy,
}: {
  direction: Direction;
  items: readonly RadarItem[];
  strategy: Strategy;
}) {
  const title = direction === 'BULLISH' ? 'Em alta' : 'Em baixa';
  return (
    <div className="flex flex-col gap-1.5">
      <DirectionLabel direction={direction} status="COMPLETE" className="text-xs">
        {title}
      </DirectionLabel>
      {items.length === 0 ? (
        <p className="py-2 text-xs text-muted-foreground">Nenhum ativo nesta direção agora.</p>
      ) : (
        <ol className="flex flex-col divide-y rounded-lg border">
          {items.map((i) => (
            <li key={i.symbol}>
              <Link
                to={assetHref(i.symbol, strategy)}
                className="flex items-center justify-between gap-2 px-3 py-2 text-sm transition-colors hover:bg-secondary/50"
              >
                <span className="font-medium">{i.baseAsset}</span>
                <span className="flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
                  <span className={changeClass(i.price?.change24hPercent ?? null)}>
                    {formatChange(i.price?.change24hPercent ?? null)}
                  </span>
                  <span className="font-medium text-foreground">{i.strength}/100</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** Intensidade da célula do mapa pela força do alinhamento (cor + número + seta). */
function cellClass(item: RadarItem | undefined) {
  if (!item || item.direction === null || item.strength === null) return 'text-muted-foreground';
  if (item.direction === 'NEUTRAL') return 'bg-secondary text-foreground';
  const s = item.strength;
  const step = s >= 75 ? 4 : s >= 60 ? 3 : s >= 45 ? 2 : 1;
  const bull = [
    '',
    'bg-bullish-fill/15',
    'bg-bullish-fill/30',
    'bg-bullish-fill/45',
    'bg-bullish-fill/60',
  ];
  const bear = [
    '',
    'bg-bearish-fill/15',
    'bg-bearish-fill/30',
    'bg-bearish-fill/45',
    'bg-bearish-fill/60',
  ];
  return cn('text-foreground', item.direction === 'BULLISH' ? bull[step] : bear[step]);
}

const ARROW = { BULLISH: ArrowUpRight, BEARISH: ArrowDownRight, NEUTRAL: ArrowRight } as const;

/** Mapa ativo × estratégia: as três leituras lado a lado, sem 150 cliques. */
function StrategyHeatmap({
  radars,
  order,
  current,
}: {
  radars: readonly (readonly RadarItem[] | null)[];
  order: readonly RadarItem[];
  current: Strategy;
}) {
  const bySymbol = radars.map((items) => new Map((items ?? []).map((i) => [i.symbol, i])));
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5 text-xs text-muted-foreground">
        <span>Score com sinal (−100 a +100). Mais forte = cor mais intensa. Toque para abrir.</span>
        <span className="flex items-center gap-3">
          <Legend className="bg-bullish-fill/45">Alta</Legend>
          <Legend className="bg-secondary">Neutro</Legend>
          <Legend className="bg-bearish-fill/45">Baixa</Legend>
        </span>
      </div>
      <div className="relative w-full overflow-x-auto">
        <table aria-label="Mapa ativo × estratégia" className="w-full text-sm">
          <thead className="bg-secondary/50 text-[11px] tracking-wide text-muted-foreground uppercase">
            <tr className="border-b">
              <th className="sticky left-0 z-10 bg-secondary px-4 py-2.5 text-left font-medium">
                Ativo
              </th>
              {StrategySchema.options.map((s) => (
                <th
                  key={s}
                  className={cn(
                    'min-w-24 px-2 py-2.5 text-center font-medium',
                    s === current && 'text-foreground',
                  )}
                >
                  {STRATEGY_LABEL[s]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {order.map((row) => (
              <tr key={row.symbol} className="border-b last:border-0">
                <th
                  scope="row"
                  className="sticky left-0 z-10 bg-card px-4 py-1.5 text-left font-medium"
                >
                  {row.baseAsset}
                </th>
                {StrategySchema.options.map((s, i) => {
                  const item = bySymbol[i]?.get(row.symbol);
                  const Icon = item?.direction ? ARROW[item.direction] : null;
                  return (
                    <td key={s} className="p-1">
                      {radars[i] === null ? (
                        <span className="block h-9 animate-pulse rounded-md bg-secondary" />
                      ) : (
                        <Link
                          to={assetHref(row.symbol, s)}
                          aria-label={`${row.baseAsset} ${STRATEGY_LABEL[s]}: ${
                            item?.direction
                              ? `${DIRECTION_LABEL[item.direction]}, alinhamento ${item.strength}/100`
                              : item
                                ? `sem direção (${STATUS_LABEL[item.status]})`
                                : 'sem análise'
                          }`}
                          className={cn(
                            'flex h-9 items-center justify-center gap-1 rounded-md text-xs font-medium tabular-nums transition-shadow hover:ring-2 hover:ring-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            cellClass(item),
                          )}
                        >
                          {Icon && <Icon aria-hidden className="size-3.5" />}
                          {item?.direction && item.score !== null
                            ? `${item.score > 0 ? '+' : ''}${item.score}`
                            : '—'}
                        </Link>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function Legend({ className, children }: { className: string; children: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden className={cn('size-3 rounded-sm border', className)} />
      {children}
    </span>
  );
}

const UNDIRECTED_NOTE =
  'Sem direção publicada: os dados estão desatualizados ou as evidências não cobrem o mínimo de 60%.';

interface RowProps {
  item: RadarItem;
  strategy: Strategy;
  assetClass: AssetClass;
  /** false para ações tokenizadas: só dados brutos, sem direção nem alinhamento. */
  directional: boolean;
  /** Alertas mostrados uma vez no topo em vez de em cada linha. */
  hiddenFlags: readonly string[];
}

function Flags({ flags, hidden }: { flags: readonly string[]; hidden: readonly string[] }) {
  const shown = flags.filter((f) => !hidden.includes(f));
  if (shown.length === 0) return null;
  return (
    <div className="flex max-w-64 flex-wrap gap-1">
      {shown.map((f) => (
        <Badge key={f} variant={f.startsWith('sem_') ? 'outline' : 'warning'}>
          {formatFlag(f)}
        </Badge>
      ))}
    </div>
  );
}

function changeClass(change: string | null) {
  return cn(
    'tabular-nums',
    change !== null && Number(change) > 0 && 'text-bullish',
    change !== null && Number(change) < 0 && 'text-bearish',
  );
}

/** Celular: um cartão por ativo, com o essencial em cima e os detalhes embaixo. */
function RadarCard({ item, strategy, assetClass, directional, hiddenFlags }: RowProps) {
  const change = item.price?.change24hPercent ?? null;
  return (
    <li
      className={cn(
        'rounded-xl border bg-card p-3.5 shadow-xs',
        directional && item.direction === null && 'opacity-75',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-1">
          <FavoriteButton symbol={item.symbol} label={item.baseAsset} assetClass={assetClass} />
          <div>
            <Link to={assetHref(item.symbol, strategy)} className="font-medium hover:underline">
              {item.baseAsset}
            </Link>
            <div className="text-xs text-muted-foreground">{item.symbol}</div>
          </div>
        </div>
        <div className="text-right">
          <div className="font-medium tabular-nums">
            {item.price ? formatPrice(item.price.last, item.tickSize) : '—'}
          </div>
          <div className={cn('text-xs', changeClass(change))}>{formatChange(change)}</div>
        </div>
      </div>
      {directional && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
          <DirectionLabel direction={item.direction} status={item.status} />
          <StrengthBar strength={item.strength} direction={item.direction} score={item.score} />
        </div>
      )}
      <p
        className={cn('text-xs text-muted-foreground', directional ? 'mt-2' : 'mt-3 border-t pt-3')}
      >
        Cobertura {item.coverage === null ? '—' : `${item.coverage}%`}
        {!directional && ` · ${STATUS_LABEL[item.status]}`} · análise {formatUtc(item.asOf)} ·{' '}
        {formatLocal(item.asOf)}
      </p>
      <div className="mt-2 empty:hidden">
        <Flags flags={item.flags} hidden={hiddenFlags} />
      </div>
    </li>
  );
}

function RadarRow({ item, strategy, assetClass, directional, hiddenFlags }: RowProps) {
  const change = item.price?.change24hPercent ?? null;
  return (
    <TableRow className={cn(directional && item.direction === null && 'opacity-70')}>
      <TableCell>
        <div className="flex items-center gap-1">
          <FavoriteButton symbol={item.symbol} label={item.baseAsset} assetClass={assetClass} />
          <div>
            <Link to={assetHref(item.symbol, strategy)} className="font-medium hover:underline">
              {item.baseAsset}
            </Link>
            <div className="text-xs text-muted-foreground">{item.symbol}</div>
          </div>
        </div>
      </TableCell>
      {directional && (
        <TableCell>
          <DirectionLabel direction={item.direction} status={item.status} />
        </TableCell>
      )}
      {directional && (
        <TableCell>
          <StrengthBar strength={item.strength} direction={item.direction} score={item.score} />
        </TableCell>
      )}
      <TableCell className="whitespace-nowrap tabular-nums">
        {item.coverage === null ? '—' : `${item.coverage}%`}
        {!directional && (
          <div className="text-xs text-muted-foreground">{STATUS_LABEL[item.status]}</div>
        )}
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {item.price ? (
          <>
            <div className="font-medium">{formatPrice(item.price.last, item.tickSize)}</div>
            <div className="text-xs text-muted-foreground">
              {formatUtc(candleCloseIso(item.price.candleOpenTime, '15m'))}
            </div>
          </>
        ) : (
          '—'
        )}
      </TableCell>
      <TableCell className={cn('text-right font-medium', changeClass(change))}>
        {formatChange(change)}
      </TableCell>
      <TableCell>
        <DualTime iso={item.asOf} />
      </TableCell>
      <TableCell>
        <Flags flags={item.flags} hidden={hiddenFlags} />
      </TableCell>
    </TableRow>
  );
}
