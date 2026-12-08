import {
  INFORMATIONAL_DISCLAIMER,
  StrategySchema,
  TOKENIZED_STOCK_DISCLAIMER,
  type AssetClass,
  type Direction,
  type Strategy,
} from '@cryptoradar/core';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { DirectionLabel, StrengthBar } from '../components/direction.tsx';
import { DisclaimerNotice } from '../components/notices.tsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  SectionTitle,
} from '../components/page.tsx';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card.tsx';
import { DualTime } from '../components/time.tsx';
import { Badge } from '../components/ui/badge.tsx';
import { Button } from '../components/ui/button.tsx';
import { Tabs, TabsList, TabsTrigger } from '../components/ui/tabs.tsx';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table.tsx';
import { api, type RadarItem } from '../lib/api.ts';
import {
  candleCloseIso,
  DIRECTION_LABEL,
  formatChange,
  formatFlag,
  formatPrice,
  formatLocal,
  formatUtc,
  HORIZON_LABEL,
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
import { cn } from '../lib/utils.ts';
import { FavoriteButton } from '../components/favorite.tsx';
import { isFavorite, usePreferences } from '../lib/preferences.ts';
import { Star } from 'lucide-react';
import { useIsMobile } from '../lib/use-mobile.ts';

export function RadarPage() {
  const [params, setParams] = useSearchParams();
  const prefs = usePreferences();
  // O endereço manda; sem parâmetro, vale a preferência guardada no navegador.
  const strategy = strategyFromParam(
    params.get('estrategia'),
    prefs.defaultStrategy ?? 'SWING_TRADE',
  );
  const direction = directionFromParam(params.get('direcao'));
  const assetClass = assetClassFromParam(params.get('secao'), prefs.defaultAssetClass ?? 'CRYPTO');
  const onlyFavorites = params.get('favoritos') === '1';
  const mobile = useIsMobile();
  const stocks = assetClass === 'TOKENIZED_STOCK';

  const radar = useQuery({
    queryKey: ['radar', strategy, assetClass],
    queryFn: ({ signal }) => api.radar(strategy, assetClass, signal),
    // Preço = último fechamento de 15m; atualizado a cada 60 s (sem preço "ao vivo", F3).
    refetchInterval: 60_000,
  });

  const update = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const items = radar.data?.items ?? [];
  const visible = items.filter(
    (i) =>
      (!direction || i.direction === direction) && (!onlyFavorites || isFavorite(prefs, i.symbol)),
  );
  // Favoritos desta seção que não estão na seleção vigente (saíram da lista).
  const outside = onlyFavorites
    ? prefs.favorites.filter(
        (f) => f.assetClass === assetClass && !items.some((i) => i.symbol === f.symbol),
      )
    : [];
  const directional = visible.filter((i) => i.direction !== null);
  // "Sem derivativos" em todas as linhas vira um aviso único no topo.
  const allWithoutDerivatives =
    items.length > 0 && items.every((i) => i.flags.includes('sem_derivativos'));
  const rowProps = {
    strategy,
    assetClass,
    hiddenFlags: allWithoutDerivatives ? ['sem_derivativos'] : [],
  };
  const undirected = direction ? [] : visible.filter((i) => i.direction === null);

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <PageHeader
        title="Radar"
        description={
          <span className="hidden sm:inline">
            Quanto as evidências técnicas de cada ativo apontam na mesma direção. O alinhamento vai
            de 0 a 100 e <strong className="text-foreground">não</strong> é probabilidade de alta
            nem de lucro.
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
          <p className="text-xs leading-relaxed text-muted-foreground">
            Negociadas na Binance desde junho de 2026, essas ações ainda têm pouco histórico: a
            análise Day sai completa, a Swing usa menos indicadores (cobertura menor) e a Position
            fica com dados insuficientes até acumular velas suficientes.
          </p>
        </>
      )}

      {radar.data && items.length > 0 && (
        <MarketOverview items={items} strategy={strategy} horizon={radar.data.horizon} />
      )}

      <section aria-labelledby="lista-ativos" className="flex flex-col gap-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <SectionTitle id="lista-ativos">
            Ativos{radar.data ? ` (${visible.length})` : ''}
          </SectionTitle>
          <div
            role="group"
            aria-label="Filtrar por direção"
            className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"
          >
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
        </div>

        {radar.data && (
          <p className="text-xs text-muted-foreground">
            {STRATEGY_LABEL[strategy]}: {HORIZON_LABEL[radar.data.horizon]} · motor v
            {radar.data.engineVersion} · {items.length} ativos
            {allWithoutDerivatives && ' · sem dados de derivativos (análises só com Spot)'}
          </p>
        )}

        {radar.isPending && <LoadingState label="Carregando radar…" rows={mobile ? 4 : 6} />}
        {radar.isError && (
          <ErrorState onRetry={() => void radar.refetch()}>
            Não foi possível carregar o radar ({radar.error.message}).
          </ErrorState>
        )}
        {radar.data && visible.length === 0 && (
          <EmptyState>
            {items.length === 0 && stocks
              ? 'Nenhuma ação tokenizada selecionada ainda.'
              : onlyFavorites && !prefs.favorites.some((f) => f.assetClass === assetClass)
                ? 'Nenhum favorito nesta seção. Toque na estrela ao lado de um ativo para marcar.'
                : 'Nenhum ativo com esse filtro.'}
          </EmptyState>
        )}
        {visible.length > 0 && mobile && (
          <div className="flex flex-col gap-2">
            <ul aria-label="Ativos" className="flex flex-col gap-2">
              {directional.map((item) => (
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
        {visible.length > 0 && !mobile && (
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Ativo</TableHead>
                  <TableHead>Direção</TableHead>
                  <TableHead>Alinhamento</TableHead>
                  <TableHead title="Parte do peso dos fatores que tinha dados">Cobertura</TableHead>
                  <TableHead className="text-right">Preço (fech. 15m)</TableHead>
                  <TableHead className="text-right">24 h</TableHead>
                  <TableHead>Análise</TableHead>
                  <TableHead>Alertas</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {directional.map((item) => (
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

const DIRECTION_ORDER = ['BULLISH', 'NEUTRAL', 'BEARISH'] as const;
const FILL: Record<(typeof DIRECTION_ORDER)[number] | 'NONE', string> = {
  BULLISH: 'bg-bullish-fill',
  NEUTRAL: 'bg-neutral-fill',
  BEARISH: 'bg-bearish-fill',
  NONE: 'bg-secondary',
};

/**
 * Panorama da estratégia: só contagens e ordenações dos dados já publicados
 * (nada é recalculado). Os destaques são os maiores alinhamentos, não recomendações.
 */
function MarketOverview({
  items,
  strategy,
  horizon,
}: {
  items: readonly RadarItem[];
  strategy: Strategy;
  horizon: keyof typeof HORIZON_LABEL;
}) {
  const counts = {
    BULLISH: items.filter((i) => i.direction === 'BULLISH').length,
    NEUTRAL: items.filter((i) => i.direction === 'NEUTRAL').length,
    BEARISH: items.filter((i) => i.direction === 'BEARISH').length,
    NONE: items.filter((i) => i.direction === null).length,
  };
  const withChange = items.filter((i) => i.price?.change24hPercent != null);
  const up = withChange.filter((i) => Number(i.price!.change24hPercent) > 0).length;
  const down = withChange.filter((i) => Number(i.price!.change24hPercent) < 0).length;
  const top = (d: Direction) =>
    items
      .filter((i) => i.direction === d && i.strength !== null)
      .sort((a, b) => (b.strength ?? 0) - (a.strength ?? 0))
      .slice(0, 3);
  const segments = [...DIRECTION_ORDER, 'NONE' as const].filter((k) => counts[k] > 0);

  return (
    <section aria-label="Panorama" className="grid gap-3 lg:grid-cols-5">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Panorama · {STRATEGY_LABEL[strategy]}</CardTitle>
          <CardDescription>
            Direção das análises mais recentes ({HORIZON_LABEL[horizon]}).
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div aria-hidden className="flex h-2.5 gap-0.5 overflow-hidden rounded-full">
            {segments.map((k) => (
              <div
                key={k}
                className={FILL[k]}
                style={{ width: `${(counts[k] / items.length) * 100}%` }}
              />
            ))}
          </div>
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
                  {counts[k]}
                </dd>
              </div>
            ))}
          </dl>
          {withChange.length > 0 && (
            <p className="border-t pt-3 text-xs text-muted-foreground">
              Preço nas últimas 24 h: <span className="font-medium text-bullish">{up} subiram</span>{' '}
              · <span className="font-medium text-bearish">{down} caíram</span> · de{' '}
              {withChange.length} com cotação.
            </p>
          )}
        </CardContent>
      </Card>
      <Card className="lg:col-span-3">
        <CardHeader>
          <CardTitle>Alinhamento mais forte</CardTitle>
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
                to={`/ativo/${i.symbol}?estrategia=${paramOf(STRATEGY_PARAM, strategy)}`}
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

const UNDIRECTED_NOTE =
  'Sem direção publicada: os dados estão desatualizados ou as evidências não cobrem o mínimo de 60%.';

interface RowProps {
  item: RadarItem;
  strategy: Strategy;
  assetClass: AssetClass;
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
function RadarCard({ item, strategy, assetClass, hiddenFlags }: RowProps) {
  const change = item.price?.change24hPercent ?? null;
  return (
    <li
      className={cn(
        'rounded-xl border bg-card p-3.5 shadow-xs',
        item.direction === null && 'opacity-75',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-1">
          <FavoriteButton symbol={item.symbol} label={item.baseAsset} assetClass={assetClass} />
          <div>
            <Link
              to={`/ativo/${item.symbol}?estrategia=${paramOf(STRATEGY_PARAM, strategy)}`}
              className="font-medium hover:underline"
            >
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
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
        <DirectionLabel direction={item.direction} status={item.status} />
        <StrengthBar strength={item.strength} direction={item.direction} />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Cobertura {item.coverage === null ? '—' : `${item.coverage}%`} · análise{' '}
        {formatUtc(item.asOf)} · {formatLocal(item.asOf)}
      </p>
      <div className="mt-2 empty:hidden">
        <Flags flags={item.flags} hidden={hiddenFlags} />
      </div>
    </li>
  );
}

function RadarRow({ item, strategy, assetClass, hiddenFlags }: RowProps) {
  const change = item.price?.change24hPercent ?? null;
  return (
    <TableRow className={cn(item.direction === null && 'opacity-70')}>
      <TableCell>
        <div className="flex items-center gap-1">
          <FavoriteButton symbol={item.symbol} label={item.baseAsset} assetClass={assetClass} />
          <div>
            <Link
              to={`/ativo/${item.symbol}?estrategia=${paramOf(STRATEGY_PARAM, strategy)}`}
              className="font-medium hover:underline"
            >
              {item.baseAsset}
            </Link>
            <div className="text-xs text-muted-foreground">{item.symbol}</div>
          </div>
        </div>
      </TableCell>
      <TableCell>
        <DirectionLabel direction={item.direction} status={item.status} />
      </TableCell>
      <TableCell>
        <StrengthBar strength={item.strength} direction={item.direction} />
      </TableCell>
      <TableCell className="whitespace-nowrap tabular-nums">
        {item.coverage === null ? '—' : `${item.coverage}%`}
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
