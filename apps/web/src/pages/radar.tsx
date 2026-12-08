import {
  INFORMATIONAL_DISCLAIMER,
  StrategySchema,
  TOKENIZED_STOCK_DISCLAIMER,
  type AssetClass,
  type Strategy,
} from '@cryptoradar/core';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { DirectionLabel, StrengthBar } from '../components/direction.tsx';
import { DisclaimerNotice } from '../components/notices.tsx';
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
  const undirected = direction ? [] : visible.filter((i) => i.direction === null);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Radar</h1>
        <p className="text-sm text-muted-foreground">
          Quanto as evidências técnicas de cada ativo apontam na mesma direção. O alinhamento vai de
          0 a 100 e <strong>não</strong> é probabilidade de alta nem de lucro.
        </p>
      </div>
      <DisclaimerNotice text={radar.data?.disclaimer ?? INFORMATIONAL_DISCLAIMER} />

      {/* Seções separadas: ações tokenizadas nunca entram no ranking de cripto. */}
      <Tabs
        value={assetClass}
        onValueChange={(v) => update('secao', paramOf(ASSET_CLASS_PARAM, v as AssetClass))}
      >
        <TabsList aria-label="Seção">
          <TabsTrigger value="CRYPTO">Criptomoedas</TabsTrigger>
          <TabsTrigger value="TOKENIZED_STOCK">Ações tokenizadas</TabsTrigger>
        </TabsList>
      </Tabs>
      {stocks && (
        <>
          <DisclaimerNotice text={radar.data?.assetDisclaimer ?? TOKENIZED_STOCK_DISCLAIMER} />
          <p className="text-xs text-muted-foreground">
            Negociadas na Binance desde junho de 2026, essas ações ainda têm pouco histórico: a
            análise Day sai completa, a Swing usa menos indicadores (cobertura menor) e a Position
            fica com dados insuficientes até acumular velas suficientes.
          </p>
        </>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={strategy}
          onValueChange={(v) => update('estrategia', paramOf(STRATEGY_PARAM, v as Strategy))}
        >
          <TabsList aria-label="Estratégia">
            {StrategySchema.options.map((s) => (
              <TabsTrigger key={s} value={s}>
                {STRATEGY_LABEL[s]}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div role="group" aria-label="Filtrar por direção" className="flex flex-wrap gap-1">
          <Button
            size="sm"
            variant={direction === null ? 'default' : 'outline'}
            aria-pressed={direction === null}
            onClick={() => update('direcao', null)}
          >
            Todas
          </Button>
          {(['BULLISH', 'BEARISH', 'NEUTRAL'] as const).map((d) => (
            <Button
              key={d}
              size="sm"
              variant={direction === d ? 'default' : 'outline'}
              aria-pressed={direction === d}
              onClick={() => update('direcao', paramOf(DIRECTION_PARAM, d))}
            >
              {DIRECTION_LABEL[d]}
            </Button>
          ))}
          <Button
            size="sm"
            variant={onlyFavorites ? 'default' : 'outline'}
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
        </p>
      )}

      {radar.isPending && <p className="text-muted-foreground">Carregando radar…</p>}
      {radar.isError && (
        <p role="alert" className="text-destructive">
          Não foi possível carregar o radar ({radar.error.message}).
        </p>
      )}
      {radar.data && visible.length === 0 && (
        <p className="text-muted-foreground">
          {items.length === 0 && stocks
            ? 'Nenhuma ação tokenizada selecionada ainda.'
            : onlyFavorites && !prefs.favorites.some((f) => f.assetClass === assetClass)
              ? 'Nenhum favorito nesta seção. Toque na estrela ao lado de um ativo para marcar.'
              : 'Nenhum ativo com esse filtro.'}
        </p>
      )}
      {visible.length > 0 && (
        <Table>
          <TableHeader>
            <TableRow>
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
              <RadarRow key={item.symbol} item={item} strategy={strategy} assetClass={assetClass} />
            ))}
            {undirected.length > 0 && (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={8} className="pt-5 text-xs text-muted-foreground">
                  Sem direção publicada: os dados estão desatualizados ou as evidências não cobrem o
                  mínimo de 60%.
                </TableCell>
              </TableRow>
            )}
            {undirected.map((item) => (
              <RadarRow key={item.symbol} item={item} strategy={strategy} assetClass={assetClass} />
            ))}
          </TableBody>
        </Table>
      )}

      {radar.data && outside.length > 0 && (
        <section aria-label="Favoritos fora da seleção atual" className="flex flex-col gap-2">
          <h2 className="text-sm font-medium">Fora da seleção atual</h2>
          <p className="text-xs text-muted-foreground">
            Favoritos que saíram da lista acompanhada. Não recebem análises novas, mas a página e o
            histórico continuam disponíveis.
          </p>
          <ul className="flex flex-wrap gap-2">
            {outside.map((f) => (
              <li key={f.symbol} className="flex items-center gap-1 rounded-md border px-2 py-1">
                <FavoriteButton symbol={f.symbol} label={f.symbol} assetClass={f.assetClass} />
                <Link to={`/ativo/${f.symbol}`} className="text-sm hover:underline">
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

function RadarRow({
  item,
  strategy,
  assetClass,
}: {
  item: RadarItem;
  strategy: Strategy;
  assetClass: AssetClass;
}) {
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
            <div>{formatPrice(item.price.last, item.tickSize)}</div>
            <div className="text-xs text-muted-foreground">
              {formatUtc(candleCloseIso(item.price.candleOpenTime, '15m'))}
            </div>
          </>
        ) : (
          '—'
        )}
      </TableCell>
      <TableCell
        className={cn(
          'text-right tabular-nums',
          change !== null && Number(change) > 0 && 'text-bullish',
          change !== null && Number(change) < 0 && 'text-bearish',
        )}
      >
        {formatChange(change)}
      </TableCell>
      <TableCell>
        <DualTime iso={item.asOf} />
      </TableCell>
      <TableCell>
        <div className="flex max-w-64 flex-wrap gap-1">
          {item.flags.map((f) => (
            <Badge key={f} variant={f.startsWith('sem_') ? 'outline' : 'warning'}>
              {formatFlag(f)}
            </Badge>
          ))}
        </div>
      </TableCell>
    </TableRow>
  );
}
