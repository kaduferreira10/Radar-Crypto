import type { Interval } from '@cryptoradar/core';
import { useQuery } from '@tanstack/react-query';
import type * as React from 'react';
import { Link } from 'react-router';
import {
  flowContext,
  levelPosition,
  relativeToBtc,
  riskContext,
  rsiDivergences,
  toBars,
  volumeContext,
} from '../lib/analytics.ts';
import { api, type CandleTuple } from '../lib/api.ts';
import { glossaryHref } from '../lib/glossary.ts';
import { CANDLE_LIMIT } from '../lib/queries.ts';
import { cn } from '../lib/utils.ts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card.tsx';

const LEVEL_TEXT = {
  'sem níveis': 'A análise não tinha suporte nem resistência neste timeframe.',
  'fechou acima da resistência': 'O último candle fechou acima da resistência usada pelo motor.',
  'fechou abaixo do suporte': 'O último candle fechou abaixo do suporte usado pelo motor.',
  'acima da resistência': 'O preço segue acima da resistência usada pelo motor.',
  'abaixo do suporte': 'O preço segue abaixo do suporte usado pelo motor.',
  'entre suporte e resistência':
    'O último fechamento está entre o suporte e a resistência usados pelo motor.',
} as const;

const pct = (n: number | null, digits = 1, signed = false) =>
  n === null
    ? '—'
    : `${signed && n > 0 ? '+' : ''}${n.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`;

const num = (n: number | null, digits = 2) =>
  n === null
    ? '—'
    : n.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits });

/**
 * Contexto DESCRITIVO do ativo no timeframe principal, calculado no navegador a
 * partir dos candles fechados. Não entra no score, não muda a análise e não
 * projeta nada: descreve o passado recente.
 */
export function AssetContextCard({
  symbol,
  candles,
  interval,
  support,
  resistance,
  compareWithBtc,
}: {
  symbol: string;
  candles: readonly CandleTuple[];
  interval: Interval;
  support: number | null;
  resistance: number | null;
  compareWithBtc: boolean;
}) {
  const btc = useQuery({
    queryKey: ['candles', 'BTCUSDT', interval],
    queryFn: ({ signal }) => api.candles('BTCUSDT', interval, CANDLE_LIMIT, signal),
    enabled: compareWithBtc,
  });
  const bars = toBars(candles);
  const risk = riskContext(bars);
  const relative = btc.data ? relativeToBtc(bars, toBars(btc.data.items)) : null;
  const volume = volumeContext(bars);
  const divergences = rsiDivergences(bars);
  const position = levelPosition(bars, support, resistance);
  const flow = flowContext(bars);

  return (
    <Card role="region" aria-label={`Contexto de ${symbol}`}>
      <CardHeader>
        <CardTitle>Contexto histórico · {interval}</CardTitle>
        <CardDescription>
          Medidas descritivas dos últimos candles fechados de {interval}, calculadas no navegador.{' '}
          <strong className="text-foreground">Não entram no score</strong> e não projetam nada:
          descrevem o passado recente.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <section aria-label="Risco histórico" className="flex flex-col gap-2">
          <h4 className="text-xs font-semibold text-muted-foreground">
            Risco histórico ({risk.window} candles)
          </h4>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Metric
              label="Variação na janela"
              value={pct(risk.change, 1, true)}
              tone={risk.change}
            />
            <Metric
              label="Volatilidade por candle"
              value={pct(risk.volatility)}
              hint="Desvio-padrão dos retornos"
            />
            <Metric label="ATR (14) / preço" value={pct(risk.atrPercent)} glossary="atr" />
            <Metric
              label="Maior queda (drawdown)"
              value={pct(risk.maxDrawdown)}
              glossary="drawdown"
            />
          </dl>
        </section>

        {compareWithBtc && (
          <section aria-label="Comparação com o BTC" className="flex flex-col gap-2 border-t pt-4">
            <h4 className="text-xs font-semibold text-muted-foreground">
              Contra o BTC{relative ? ` (${relative.window} candles)` : ''}
            </h4>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Metric
                label="Desempenho relativo"
                value={
                  relative ? `${pct(relative.relativeChange, 1, true).replace('%', ' p.p.')}` : '—'
                }
                tone={relative?.relativeChange ?? null}
                hint="Variação do ativo menos a do BTC"
              />
              <Metric
                label="Beta"
                value={num(relative?.beta ?? null)}
                glossary="beta"
                hint="Sensibilidade histórica ao BTC"
              />
            </dl>
            {btc.isError && (
              <p className="text-xs text-muted-foreground">Candles do BTC não disponíveis agora.</p>
            )}
          </section>
        )}

        <section aria-label="Leituras descritivas" className="flex flex-col gap-2 border-t pt-4">
          <h4 className="text-xs font-semibold text-muted-foreground">Leituras descritivas</h4>
          <ul className="grid gap-2 text-sm sm:grid-cols-2">
            <Observation title="Volume do último candle" glossary="volume-relativo">
              {volume
                ? `${volume.label} (${num(volume.ratio, 1)}× a mediana dos 20 anteriores).`
                : 'Histórico curto demais para comparar.'}
            </Observation>
            <Observation title="Fluxo (OBV, 20 candles)" glossary="obv">
              {flow
                ? `Saldo de volume ${flow.obvRising ? 'positivo' : 'negativo'} com preço ${
                    flow.priceRising ? 'subindo' : 'caindo'
                  }: o fluxo ${flow.agrees ? 'acompanha' : 'não acompanha'} o preço.`
                : 'Histórico curto demais para comparar.'}
            </Observation>
            <Observation title="Preço e RSI (últimos 60 candles)" glossary="divergencia">
              {divergences.length > 0
                ? divergences.map((d) => d.text).join(' ')
                : 'Sem divergência entre os dois últimos topos ou fundos.'}
            </Observation>
            <Observation title="Níveis do motor" glossary="suporte-resistencia">
              {LEVEL_TEXT[position]}
            </Observation>
          </ul>
        </section>
      </CardContent>
    </Card>
  );
}

function Metric({
  label,
  value,
  hint,
  tone = null,
  glossary,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: number | null;
  glossary?: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5" title={hint}>
      <dt className="text-xs text-muted-foreground">
        {glossary ? (
          <Link
            to={glossaryHref(glossary)}
            className="underline decoration-dotted underline-offset-2 hover:text-foreground"
          >
            {label}
          </Link>
        ) : (
          label
        )}
      </dt>
      <dd
        className={cn(
          'text-base font-semibold tabular-nums',
          tone !== null && tone > 0 && 'text-bullish',
          tone !== null && tone < 0 && 'text-bearish',
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function Observation({
  title,
  glossary,
  children,
}: {
  title: string;
  glossary: string;
  children: React.ReactNode;
}) {
  return (
    <li className="flex flex-col gap-0.5 rounded-lg border p-3">
      <Link
        to={glossaryHref(glossary)}
        className="w-fit text-xs font-medium text-muted-foreground underline decoration-dotted underline-offset-2 hover:text-foreground"
      >
        {title}
      </Link>
      <span>{children}</span>
    </li>
  );
}
