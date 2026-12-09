import { BRAND, StrategySchema, type Interval, type Strategy } from '@cryptoradar/core';
import { Download } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { DisclaimerNotice, useMeta } from '../components/notices.tsx';
import { ErrorState, LoadingState, PageHeader } from '../components/page.tsx';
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
import {
  bandStats,
  forwardSamples,
  MIN_SAMPLE,
  type BandStats,
  type CalibrationSample,
} from '../lib/analytics.ts';
import { formatUtc, STRATEGY_LABEL } from '../lib/format.ts';
import { paramOf, STRATEGY_PARAM, strategyFromParam } from '../lib/params.ts';
import { usePreferences } from '../lib/preferences.ts';
import {
  HISTORY_LIMIT,
  progressOf,
  useCandlesFor,
  useHistories,
  useRadar,
} from '../lib/queries.ts';
import { cn } from '../lib/utils.ts';

const HORIZON_TEXT: Record<string, string> = {
  '1h': '24 candles de 1h (1 dia)',
  '1d': '7 candles de 1d (1 semana)',
  '1w': '4 candles de 1w (4 semanas)',
};

const pct = (n: number | null) =>
  n === null
    ? '—'
    : `${n > 0 ? '+' : ''}${n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;

/**
 * Calibração pública: depois de cada análise com direção, o que o preço fez no
 * horizonte da estratégia, agrupado por faixa de score. Todas as análises entram,
 * inclusive as que não se confirmaram. Não é taxa de acerto nem promessa.
 */
export function CalibrationPage() {
  const [params, setParams] = useSearchParams();
  const prefs = usePreferences();
  const strategy = strategyFromParam(
    params.get('estrategia'),
    prefs.defaultStrategy ?? 'SWING_TRADE',
  );
  const meta = useMeta();
  const interval = meta.data?.strategies.find((s) => s.id === strategy)?.principal as
    Interval | undefined;

  const radar = useRadar(strategy, 'CRYPTO');
  const symbols = (radar.data?.items ?? []).map((i) => i.symbol);
  const histories = useHistories(symbols, strategy);
  const candles = useCandlesFor(symbols, interval);
  const progress = progressOf([...histories, ...candles]);

  let samples: CalibrationSample[] = [];
  let pending = 0;
  if (interval && progress.complete) {
    symbols.forEach((symbol, i) => {
      const h = histories[i]?.data;
      const c = candles[i]?.data;
      if (!h || !c) return;
      const r = forwardSamples(symbol, h.items, c.items, interval);
      samples = samples.concat(r.samples);
      pending += r.pending;
    });
  }
  const stats = bandStats(samples);
  const sorted = [...samples].sort((a, b) => Date.parse(a.asOf) - Date.parse(b.asOf));

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <PageHeader
        title="Calibração"
        description="O que o preço fez depois de cada leitura do radar, por faixa de alinhamento. Todas as análises com direção entram, inclusive as que não se confirmaram. É a prova pública do histórico, não uma taxa de acerto."
      />
      <DisclaimerNotice text="Resultados passados não garantem resultados futuros. Esta página descreve o histórico publicado; não projeta retorno, não é recomendação e não considera custos, impostos ou liquidez." />

      <Tabs
        value={strategy}
        onValueChange={(v) => {
          const next = new URLSearchParams(params);
          next.set('estrategia', paramOf(STRATEGY_PARAM, v as Strategy));
          setParams(next, { replace: true });
        }}
      >
        <TabsList aria-label="Estratégia" className="w-full md:w-auto">
          {StrategySchema.options.map((s) => (
            <TabsTrigger key={s} value={s} className="flex-1 md:flex-none">
              {STRATEGY_LABEL[s]}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {radar.isError && (
        <ErrorState onRetry={() => void radar.refetch()}>
          Não foi possível carregar o radar ({radar.error.message}).
        </ErrorState>
      )}
      {(radar.isPending || !progress.complete) && !radar.isError && (
        <LoadingState
          label={
            radar.data
              ? `Lendo histórico e candles: ${progress.done} de ${progress.total} consultas…`
              : 'Carregando radar…'
          }
          rows={3}
        />
      )}

      {radar.data && progress.complete && interval && (
        <>
          <section aria-label="Resumo da amostra" className="grid gap-3 sm:grid-cols-4">
            <Fact label="Análises avaliadas" value={samples.length.toLocaleString('pt-BR')} />
            <Fact
              label="Aguardando o horizonte"
              value={pending.toLocaleString('pt-BR')}
              hint="Análises recentes cujo horizonte ainda não terminou"
            />
            <Fact
              label="Ativos na amostra"
              value={new Set(samples.map((s) => s.symbol)).size.toLocaleString('pt-BR')}
            />
            <Fact
              label="Período"
              value={
                sorted.length
                  ? `${formatUtc(sorted[0]!.asOf).slice(0, 5)} a ${formatUtc(sorted.at(-1)!.asOf).slice(0, 5)}`
                  : '—'
              }
            />
          </section>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-col gap-1.5">
                  <CardTitle>
                    Variação do preço depois da análise · {STRATEGY_LABEL[strategy]}
                  </CardTitle>
                  <CardDescription>
                    Fechamento de {interval} no momento da análise comparado com o fechamento{' '}
                    {HORIZON_TEXT[interval]} depois. Faixa central: metade das análises ficou entre
                    P25 e P75. Estatísticas só com pelo menos {MIN_SAMPLE} análises na faixa.
                  </CardDescription>
                </div>
                {samples.length > 0 && (
                  <Button size="sm" variant="outline" onClick={() => downloadCsv(strategy, sorted)}>
                    <Download aria-hidden className="size-3.5" />
                    Exportar amostra (CSV)
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="px-0 pb-0 sm:px-0 sm:pb-0">
              <BandTable stats={stats} />
            </CardContent>
          </Card>
        </>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Como ler esta página</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
            <li>
              Entram todas as análises com direção publicada (Alta, Baixa ou Neutro) das
              criptomoedas do radar atual, sem filtro e sem escolher exemplos.
            </li>
            <li>
              A variação é só de preço: não considera taxas, impostos, liquidez nem o momento real
              em que alguém poderia agir.
            </li>
            <li>
              Análises seguidas do mesmo ativo têm janelas que se sobrepõem; por isso as amostras
              não são independentes e a dispersão importa tanto quanto a mediana.
            </li>
            <li>
              O histórico guarda as últimas {HISTORY_LIMIT} análises por ativo e estratégia. A
              amostra cresce com o tempo; com pouco histórico, a página mostra “amostra
              insuficiente” em vez de números frágeis.
            </li>
            <li>Ações tokenizadas não entram: para elas o radar não publica direção.</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

function Fact({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card className="flex flex-col gap-0.5 p-4" title={hint}>
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-xl font-semibold tabular-nums">{value}</span>
    </Card>
  );
}

function BandTable({ stats }: { stats: readonly BandStats[] }) {
  const shown = stats.filter((s) => s.median !== null);
  const lo = Math.min(0, ...shown.map((s) => s.worst!));
  const hi = Math.max(0, ...shown.map((s) => s.best!));
  const pos = (v: number) => (hi === lo ? 50 : ((v - lo) / (hi - lo)) * 100);
  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead>Faixa de score</TableHead>
          <TableHead className="text-right">Análises</TableHead>
          <TableHead className="text-right">Mediana</TableHead>
          <TableHead className="hidden min-w-48 sm:table-cell">P25 a P75</TableHead>
          <TableHead className="text-right">Pior</TableHead>
          <TableHead className="text-right">Melhor</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {stats.map((s) => (
          <TableRow key={s.id}>
            <TableCell className="font-medium whitespace-nowrap tabular-nums">{s.label}</TableCell>
            <TableCell className="text-right tabular-nums">
              {s.n.toLocaleString('pt-BR')}
              <div className="text-xs text-muted-foreground">
                {s.assets} ativo{s.assets === 1 ? '' : 's'}
              </div>
            </TableCell>
            {s.median === null ? (
              <TableCell
                colSpan={4}
                className="min-w-40 text-xs whitespace-normal text-muted-foreground"
              >
                Amostra insuficiente (mínimo {MIN_SAMPLE} análises).
              </TableCell>
            ) : (
              <>
                <TableCell className={cn('text-right font-medium tabular-nums', tone(s.median))}>
                  {pct(s.median)}
                </TableCell>
                <TableCell className="hidden sm:table-cell">
                  <div
                    role="img"
                    aria-label={`Metade das análises entre ${pct(s.p25)} e ${pct(s.p75)}`}
                    className="relative h-5"
                  >
                    <span
                      aria-hidden
                      className="absolute inset-y-0 w-px bg-border"
                      style={{ left: `${pos(0)}%` }}
                    />
                    <span
                      aria-hidden
                      className="absolute top-1/2 h-px -translate-y-1/2 bg-neutral-fill"
                      style={{
                        left: `${pos(s.worst!)}%`,
                        width: `${pos(s.best!) - pos(s.worst!)}%`,
                      }}
                    />
                    <span
                      aria-hidden
                      className="absolute top-1/2 h-2.5 -translate-y-1/2 rounded-sm bg-primary/25"
                      style={{
                        left: `${pos(s.p25!)}%`,
                        width: `${Math.max(1, pos(s.p75!) - pos(s.p25!))}%`,
                      }}
                    />
                    <span
                      aria-hidden
                      className="absolute top-1/2 h-3.5 w-0.5 -translate-y-1/2 bg-foreground"
                      style={{ left: `${pos(s.median)}%` }}
                    />
                  </div>
                  <div className="text-[11px] text-muted-foreground tabular-nums">
                    {pct(s.p25)} a {pct(s.p75)}
                  </div>
                </TableCell>
                <TableCell className={cn('text-right tabular-nums', tone(s.worst))}>
                  {pct(s.worst)}
                </TableCell>
                <TableCell className={cn('text-right tabular-nums', tone(s.best))}>
                  {pct(s.best)}
                </TableCell>
              </>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

const tone = (n: number | null) =>
  n === null ? undefined : n > 0 ? 'text-bullish' : n < 0 ? 'text-bearish' : undefined;

function downloadCsv(strategy: Strategy, samples: readonly CalibrationSample[]) {
  const header = 'simbolo,estrategia,as_of_utc,score,variacao_preco_pct';
  const rows = samples.map((s) =>
    [s.symbol, strategy, s.asOf, s.score, s.forwardReturn.toFixed(4)].join(','),
  );
  const blob = new Blob([[header, ...rows].join('\n') + '\n'], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${BRAND.name.toLowerCase()}-calibracao-${paramOf(STRATEGY_PARAM, strategy)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
