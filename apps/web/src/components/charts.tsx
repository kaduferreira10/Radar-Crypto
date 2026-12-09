import type { Interval } from '@cryptoradar/core';
import { ema, minBarsFor } from '@cryptoradar/indicators';
import {
  BaselineSeries,
  CandlestickSeries,
  ColorType,
  createChart,
  LineSeries,
  LineStyle,
  type DeepPartial,
  type ChartOptions,
  type UTCTimestamp,
} from 'lightweight-charts';
import { useEffect, useRef } from 'react';
import type { CandleTuple, HistoryItem } from '../lib/api.ts';
import { chartPriceFormatter, tickDecimals } from '../lib/format.ts';

/**
 * Gráficos com TradingView Lightweight Charts. A licença exige atribuição:
 * `attributionLogo: true` mostra o logo da TradingView no gráfico, e o rodapé do
 * site tem o link. O canvas não entende variáveis CSS, por isso as cores são hex.
 */
export const CHART_COLORS = {
  text: '#5b6472',
  grid: '#eef2f0',
  border: '#e2e8e5',
  up: '#16a36a',
  down: '#e0564b',
  ema21: '#2563eb',
  ema50: '#d97706',
  ema200: '#7c3aed',
  support: '#087f5b',
  resistance: '#b42318',
  neutral: '#9ca3af',
  price: '#111827',
};
const COLORS = CHART_COLORS;

function baseOptions(intraday: boolean): DeepPartial<ChartOptions> {
  return {
    autoSize: true,
    layout: {
      background: { type: ColorType.Solid, color: 'transparent' },
      textColor: COLORS.text,
      fontFamily: "'Inter Variable', Inter, ui-sans-serif, system-ui, sans-serif",
      attributionLogo: true,
    },
    grid: { vertLines: { color: COLORS.grid }, horzLines: { color: COLORS.grid } },
    rightPriceScale: { borderColor: COLORS.border },
    timeScale: { borderColor: COLORS.border, timeVisible: intraday, secondsVisible: false },
    // Eixo e cruz em UTC (os horários do site indicam UTC e local).
    localization: { locale: 'pt-BR' },
  };
}

const toTime = (iso: string) => (Date.parse(iso) / 1000) as UTCTimestamp;

/** EMA calculada no navegador só a partir do aquecimento mínimo usado pelo motor. */
function emaLine(times: UTCTimestamp[], closes: number[], period: number) {
  const values = ema(closes, period);
  const start = minBarsFor(period) - 1;
  return values.flatMap((v, i) => {
    const time = times[i];
    return v === null || i < start || time === undefined ? [] : [{ time, value: v }];
  });
}

export const VISIBLE_BARS = 150;

export function CandleChart({
  candles,
  interval,
  tickSize,
  support,
  resistance,
}: {
  candles: readonly CandleTuple[];
  interval: Interval;
  tickSize: string | null;
  support: number | null;
  resistance: number | null;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || candles.length === 0) return;
    const intraday = interval === '15m' || interval === '1h' || interval === '4h';
    const chart = createChart(el, baseOptions(intraday));
    const decimals = tickDecimals(tickSize);
    // Eixo, cruz e rótulos das linhas no formato brasileiro (47.633,11).
    const priceFormat = {
      type: 'custom' as const,
      formatter: chartPriceFormatter(decimals),
      minMove: decimals !== null && tickSize ? Number(tickSize) : 0.01,
    };

    // Números só para DESENHAR: os valores exatos continuam em texto na API.
    const times = candles.map((c) => toTime(c[0]));
    const closes = candles.map((c) => Number(c[4]));
    const series = chart.addSeries(CandlestickSeries, {
      upColor: COLORS.up,
      downColor: COLORS.down,
      borderVisible: false,
      wickUpColor: COLORS.up,
      wickDownColor: COLORS.down,
      priceFormat,
    });
    series.setData(
      candles.map((c, i) => ({
        time: times[i] as UTCTimestamp,
        open: Number(c[1]),
        high: Number(c[2]),
        low: Number(c[3]),
        close: closes[i] as number,
      })),
    );
    for (const [period, color] of [
      [21, COLORS.ema21],
      [50, COLORS.ema50],
      [200, COLORS.ema200],
    ] as const) {
      chart
        .addSeries(LineSeries, {
          color,
          lineWidth: 1,
          priceLineVisible: false,
          lastValueVisible: false,
          crosshairMarkerVisible: false,
          title: `EMA ${period}`,
        })
        .setData(emaLine(times, closes, period));
    }
    if (support !== null) {
      series.createPriceLine({
        price: support,
        color: COLORS.support,
        lineStyle: LineStyle.Dashed,
        lineWidth: 1,
        axisLabelVisible: true,
        title: 'Suporte (motor)',
      });
    }
    if (resistance !== null) {
      series.createPriceLine({
        price: resistance,
        color: COLORS.resistance,
        lineStyle: LineStyle.Dashed,
        lineWidth: 1,
        axisLabelVisible: true,
        title: 'Resistência (motor)',
      });
    }
    chart.timeScale().setVisibleLogicalRange({
      from: Math.max(0, candles.length - VISIBLE_BARS),
      to: candles.length + 3,
    });
    return () => chart.remove();
  }, [candles, interval, tickSize, support, resistance]);
  return (
    <div
      ref={ref}
      className="h-[320px] w-full sm:h-[420px]"
      role="img"
      aria-label={`Gráfico de candles ${interval} com EMA 21, 50 e 200 e os níveis do motor`}
    />
  );
}

/**
 * Score ao longo do tempo (−100 a +100), com os limiares de direção (±30) e,
 * opcionalmente, o fechamento do timeframe principal na escala da esquerda:
 * o que o radar disse e o que o preço fez, no mesmo eixo de tempo.
 */
export function ScoreHistoryChart({
  items,
  threshold,
  candles,
  tickSize = null,
}: {
  items: readonly HistoryItem[];
  threshold: number;
  candles?: readonly CandleTuple[] | undefined;
  tickSize?: string | null;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    const points = items
      .flatMap((i) => (i.score === null ? [] : [{ time: toTime(i.asOf), value: i.score }]))
      .sort((a, b) => a.time - b.time);
    if (!el || points.length === 0) return;
    const overlay = candles && candles.length > 0;
    const chart = createChart(el, {
      ...baseOptions(true),
      handleScroll: false,
      handleScale: false,
      leftPriceScale: { visible: Boolean(overlay), borderColor: COLORS.border },
    });
    if (overlay) {
      // Só o trecho coberto pelo histórico do score (com um candle de folga).
      const first = points[0]!.time;
      const decimals = tickDecimals(tickSize);
      chart
        .addSeries(LineSeries, {
          color: COLORS.price,
          lineWidth: 1,
          priceScaleId: 'left',
          priceLineVisible: false,
          lastValueVisible: false,
          crosshairMarkerVisible: false,
          title: 'Preço',
          priceFormat: {
            type: 'custom',
            formatter: chartPriceFormatter(decimals),
            minMove: decimals !== null && tickSize ? Number(tickSize) : 0.01,
          },
        })
        .setData(
          candles
            .map((c) => ({ time: toTime(c[0]), value: Number(c[4]) }))
            .filter((p, i, arr) => p.time >= first || (arr[i + 1]?.time ?? 0) > first),
        );
    }
    const series = chart.addSeries(BaselineSeries, {
      baseValue: { type: 'price', price: 0 },
      topLineColor: COLORS.up,
      topFillColor1: 'rgba(22, 163, 106, 0.22)',
      topFillColor2: 'rgba(22, 163, 106, 0.02)',
      bottomLineColor: COLORS.down,
      bottomFillColor1: 'rgba(224, 86, 75, 0.02)',
      bottomFillColor2: 'rgba(224, 86, 75, 0.22)',
      lineWidth: 2,
      priceFormat: { type: 'custom', formatter: chartPriceFormatter(0), minMove: 1 },
      autoscaleInfoProvider: () => ({ priceRange: { minValue: -100, maxValue: 100 } }),
    });
    series.setData(points);
    for (const price of [threshold, -threshold]) {
      series.createPriceLine({
        price,
        color: COLORS.neutral,
        lineStyle: LineStyle.Dotted,
        lineWidth: 1,
        axisLabelVisible: false,
        title: price > 0 ? `Positivo ≥ ${threshold}` : `Negativo ≤ −${threshold}`,
      });
    }
    chart.timeScale().fitContent();
    return () => chart.remove();
  }, [items, threshold, candles, tickSize]);
  return (
    <div
      ref={ref}
      className="h-56 w-full sm:h-64"
      role="img"
      aria-label="Histórico do score de alinhamento, de −100 a +100, com o preço de fechamento"
    />
  );
}
