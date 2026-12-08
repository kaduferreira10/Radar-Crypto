import { StrategySchema, type Direction, type Strategy } from '@cryptoradar/core';
import { ArrowDown, ArrowRight, ArrowUp } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { DisclaimerNotice } from '../components/notices.tsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  SectionTitle,
} from '../components/page.tsx';
import { Button } from '../components/ui/button.tsx';
import { Card } from '../components/ui/card.tsx';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table.tsx';
import { Tabs, TabsList, TabsTrigger } from '../components/ui/tabs.tsx';
import { changeOf, type Change } from '../lib/analytics.ts';
import type { RadarItem } from '../lib/api.ts';
import { DIRECTION_LABEL, formatUtc, STRATEGY_LABEL } from '../lib/format.ts';
import { paramOf, STRATEGY_PARAM, strategyFromParam } from '../lib/params.ts';
import { usePreferences } from '../lib/preferences.ts';
import { progressOf, useHistories, useRadar } from '../lib/queries.ts';
import { useIsMobile } from '../lib/use-mobile.ts';
import { cn } from '../lib/utils.ts';

const PERIODS = {
  anterior: { label: 'Desde a análise anterior', ms: undefined },
  '24h': { label: 'Em 24 h', ms: 24 * 3600_000 },
  '7d': { label: 'Em 7 dias', ms: 7 * 24 * 3600_000 },
} as const;
type PeriodKey = keyof typeof PERIODS;

interface Row {
  item: RadarItem;
  change: Change;
}

/**
 * Radar de mudanças: o que mudou no alinhamento de cada criptomoeda, lido do
 * histórico publicado. É consultado pelo visitante (sem notificação) e descreve
 * a mudança em linguagem neutra; não é alerta nem sinal.
 */
export function ChangesPage() {
  const [params, setParams] = useSearchParams();
  const prefs = usePreferences();
  const strategy = strategyFromParam(
    params.get('estrategia'),
    prefs.defaultStrategy ?? 'SWING_TRADE',
  );
  const period: PeriodKey =
    (params.get('periodo') as PeriodKey) in PERIODS
      ? (params.get('periodo') as PeriodKey)
      : 'anterior';
  const onlyFlips = params.get('direcao') === 'mudou';
  const mobile = useIsMobile();

  const update = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const radar = useRadar(strategy, 'CRYPTO');
  const items = radar.data?.items ?? [];
  const histories = useHistories(
    items.map((i) => i.symbol),
    strategy,
  );
  const progress = progressOf(histories);
  const rows: Row[] = items
    .flatMap((item, i) => {
      const h = histories[i]?.data;
      const change = h ? changeOf(h.items, PERIODS[period].ms) : null;
      return change && change.previous ? [{ item, change }] : [];
    })
    .filter((r) => !onlyFlips || r.change.directionChanged)
    .sort(
      (a, b) =>
        Number(b.change.directionChanged) - Number(a.change.directionChanged) ||
        Math.abs(b.change.delta ?? 0) - Math.abs(a.change.delta ?? 0),
    );
  const flips = rows.filter((r) => r.change.directionChanged).length;

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <PageHeader
        title="Mudanças"
        description="O que mudou no alinhamento das criptomoedas, lido do histórico publicado. Você consulta quando quiser: não há notificação. Uma mudança descreve as evidências, não indica o que fazer."
      />
      {radar.data && <DisclaimerNotice text={radar.data.disclaimer} />}

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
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
        <div
          role="group"
          aria-label="Período"
          className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 sm:pb-0"
        >
          {(Object.keys(PERIODS) as PeriodKey[]).map((k) => (
            <Button
              key={k}
              size="sm"
              variant="chip"
              aria-pressed={period === k}
              onClick={() => update('periodo', k === 'anterior' ? null : k)}
            >
              {PERIODS[k].label}
            </Button>
          ))}
          <Button
            size="sm"
            variant="chip"
            aria-pressed={onlyFlips}
            onClick={() => update('direcao', onlyFlips ? null : 'mudou')}
          >
            Só mudanças de direção
          </Button>
        </div>
      </div>

      <section aria-labelledby="lista-mudancas" className="flex flex-col gap-3">
        <SectionTitle
          id="lista-mudancas"
          hint={
            progress.complete
              ? `${flips} mudança(s) de direção · ${rows.length} ativos com análise anterior no período`
              : undefined
          }
        >
          {STRATEGY_LABEL[strategy]} · {PERIODS[period].label.toLowerCase()}
        </SectionTitle>
        {radar.isPending && <LoadingState label="Carregando radar…" rows={mobile ? 4 : 6} />}
        {radar.isError && (
          <ErrorState onRetry={() => void radar.refetch()}>
            Não foi possível carregar o radar ({radar.error.message}).
          </ErrorState>
        )}
        {radar.data && !progress.complete && (
          <LoadingState
            label={`Lendo o histórico: ${progress.done} de ${progress.total} ativos…`}
            rows={3}
          />
        )}
        {progress.failed > 0 && progress.complete && (
          <p className="text-xs text-warning">
            {progress.failed} histórico(s) não carregaram e ficaram de fora.
          </p>
        )}
        {radar.data && progress.complete && rows.length === 0 && (
          <EmptyState>
            {onlyFlips
              ? 'Nenhuma mudança de direção no período.'
              : 'Ainda não há análise anterior no período para comparar.'}
          </EmptyState>
        )}
        {progress.complete && rows.length > 0 && mobile && (
          <ul aria-label="Mudanças" className="flex flex-col gap-2">
            {rows.map((r) => (
              <li key={r.item.symbol} className="rounded-xl border bg-card p-3.5 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <AssetLink item={r.item} strategy={strategy} />
                  <Delta change={r.change} />
                </div>
                <div className="mt-2 flex items-center gap-2 border-t pt-2 text-sm">
                  <Reading
                    direction={r.change.previous!.direction}
                    score={r.change.previous!.score}
                  />
                  <ArrowRight aria-hidden className="size-3.5 text-muted-foreground" />
                  <Reading direction={r.change.latest.direction} score={r.change.latest.score} />
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  {formatUtc(r.change.previous!.asOf)} → {formatUtc(r.change.latest.asOf)}
                </p>
              </li>
            ))}
          </ul>
        )}
        {progress.complete && rows.length > 0 && !mobile && (
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Ativo</TableHead>
                  <TableHead>Antes</TableHead>
                  <TableHead>Agora</TableHead>
                  <TableHead className="text-right">Variação do score</TableHead>
                  <TableHead>Análises comparadas</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.item.symbol}>
                    <TableCell>
                      <AssetLink item={r.item} strategy={strategy} />
                    </TableCell>
                    <TableCell>
                      <Reading
                        direction={r.change.previous!.direction}
                        score={r.change.previous!.score}
                      />
                    </TableCell>
                    <TableCell>
                      <Reading
                        direction={r.change.latest.direction}
                        score={r.change.latest.score}
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <Delta change={r.change} />
                    </TableCell>
                    <TableCell className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                      {formatUtc(r.change.previous!.asOf)} → {formatUtc(r.change.latest.asOf)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
        <p className="text-xs text-muted-foreground">
          Só criptomoedas: para ações tokenizadas o radar não publica direção. O histórico de cada
          ativo traz as últimas 500 análises da estratégia.
        </p>
      </section>
    </div>
  );
}

function AssetLink({ item, strategy }: { item: RadarItem; strategy: Strategy }) {
  return (
    <Link
      to={`/ativo/${item.symbol}?estrategia=${paramOf(STRATEGY_PARAM, strategy)}`}
      className="font-medium hover:underline"
    >
      {item.baseAsset}
    </Link>
  );
}

const DIR_COLOR: Record<Direction, string> = {
  BULLISH: 'text-bullish',
  BEARISH: 'text-bearish',
  NEUTRAL: 'text-neutral',
};

function Reading({ direction, score }: { direction: Direction | null; score: number | null }) {
  return (
    <span className="inline-flex items-baseline gap-1.5 text-sm whitespace-nowrap">
      <span className={cn('font-medium', direction ? DIR_COLOR[direction] : 'text-warning')}>
        {direction ? DIRECTION_LABEL[direction] : 'Sem direção'}
      </span>
      <span className="text-xs text-muted-foreground tabular-nums">
        {score === null ? '—' : `${score > 0 ? '+' : ''}${score}`}
      </span>
    </span>
  );
}

function Delta({ change }: { change: Change }) {
  const d = change.delta;
  return (
    <span className="inline-flex items-center justify-end gap-1.5 text-sm font-medium tabular-nums">
      {change.directionChanged && (
        <span className="rounded-full border border-primary/30 bg-accent px-2 py-0.5 text-[11px] font-medium text-accent-foreground">
          mudou de direção
        </span>
      )}
      {d === null ? (
        '—'
      ) : (
        <span
          aria-label={`score ${d >= 0 ? 'subiu' : 'caiu'} ${Math.abs(d)} pontos`}
          className="inline-flex items-center gap-0.5"
        >
          {d > 0 ? (
            <ArrowUp aria-hidden className="size-3.5" />
          ) : d < 0 ? (
            <ArrowDown aria-hidden className="size-3.5" />
          ) : null}
          {`${d > 0 ? '+' : ''}${d}`}
        </span>
      )}
    </span>
  );
}
