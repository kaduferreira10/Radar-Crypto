import type { Strategy } from '@cryptoradar/core';
import { ENGINE_CONFIG } from '@cryptoradar/engine';
import type { InterpretationInput, InterpretationOutput, Interpreter } from './types.ts';

/**
 * Resumo automático POR REGRAS (gratuito, sem IA, sem serviço externo).
 * Determinístico: a mesma análise sempre gera o mesmo texto. Só usa números que
 * já estão na análise e os limiares publicados do motor. Mudou uma frase ou
 * regra? Suba RULES_VERSION.
 */
export const RULES_VERSION = '1.1.0';

const T = ENGINE_CONFIG.thresholds;

const STRATEGY_TEXT: Record<Strategy, string> = {
  DAY_TRADE: 'Horizonte diário',
  SWING_TRADE: 'Horizonte semanal',
  POSITION_TRADE: 'Horizonte mensal',
};

const FACTOR_NAME: Record<string, string> = {
  trend_stack: 'Médias de 21 e 50',
  trend_long: 'Médias de 200',
  trend_cross: 'SMA 50 vs. SMA 200',
  trend_short: 'Curto prazo',
  rsi_zone: 'RSI',
  macd_hist: 'MACD',
  bb_position: 'Bandas de Bollinger',
  volume_confirm: 'Volume',
  level_room: 'Suporte e resistência',
  oi_price: 'Open interest',
  funding_extreme: 'Funding',
};

const FLAG_TEXT: Record<string, string> = {
  sobrecomprado: 'RSI em sobrecompra',
  sobrevendido: 'RSI em sobrevenda',
  fora_das_bandas: 'preço fora das Bandas de Bollinger',
  compressao:
    'volatilidade comprimida (Bandas de Bollinger estreitas em relação ao histórico recente)',
  funding_alto: 'funding alto: muitas posições compradas no mercado futuro',
  funding_negativo: 'funding negativo: muitas posições vendidas no mercado futuro',
  dados_desatualizados: 'dados desatualizados',
  lacuna_nos_dados: 'lacuna nos dados',
};

/** Número legível em pt-BR (só para texto; os valores vêm da própria análise). */
function n(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined) return '—';
  return value.toLocaleString('pt-BR', { maximumFractionDigits: digits });
}
const price = (v: number | null | undefined) =>
  v === null || v === undefined ? '—' : v.toLocaleString('pt-BR', { maximumSignificantDigits: 6 });
const pct = (fraction: number | null | undefined) =>
  fraction === null || fraction === undefined ? '—' : `${n(fraction * 100, 2)}%`;

type Values = Readonly<Record<string, number | null>>;

/** Frase de um fator com sinal disponível. Começa com o nome e o timeframe. */
function describe(id: string, tf: string, signal: number, v: Values): string {
  const head = `${FACTOR_NAME[id] ?? id} (${tf}): `;
  switch (id) {
    case 'trend_stack':
      return (
        head +
        (signal > 0
          ? `preço (${price(v.close)}) acima da EMA 21 (${price(v.ema21)}), e a EMA 21 acima da EMA 50 (${price(v.ema50)}).`
          : signal < 0
            ? `preço (${price(v.close)}) abaixo da EMA 21 (${price(v.ema21)}), e a EMA 21 abaixo da EMA 50 (${price(v.ema50)}).`
            : `preço (${price(v.close)}), EMA 21 (${price(v.ema21)}) e EMA 50 (${price(v.ema50)}) sem ordem definida.`)
      );
    case 'trend_long':
      return (
        head +
        (signal > 0
          ? `preço acima da EMA 200 (${price(v.ema200)}) e da SMA 200 (${price(v.sma200)}).`
          : signal < 0
            ? `preço abaixo da EMA 200 (${price(v.ema200)}) e da SMA 200 (${price(v.sma200)}).`
            : `preço entre a EMA 200 (${price(v.ema200)}) e a SMA 200 (${price(v.sma200)}).`)
      );
    case 'trend_cross':
      return (
        head +
        `SMA 50 (${price(v.sma50)}) ${signal > 0 ? 'acima' : signal < 0 ? 'abaixo' : 'no mesmo nível'} da SMA 200 (${price(v.sma200)}).`
      );
    case 'trend_short':
      return (
        head +
        `EMA 9 (${price(v.ema9)}) ${signal > 0 ? 'acima' : signal < 0 ? 'abaixo' : 'no mesmo nível'} da EMA 21 (${price(v.ema21)}).`
      );
    case 'rsi_zone': {
      const rsi = v.rsi ?? null;
      if (signal > 0)
        return (
          head +
          `${n(rsi, 1)}, na faixa de ${T.rsi.bullishFrom} a ${T.rsi.overbought}, que conta como positivo no score.`
        );
      if (signal < 0)
        return (
          head +
          `${n(rsi, 1)}, na faixa de ${T.rsi.oversold} a ${T.rsi.bearishTo}, que conta como negativo no score.`
        );
      if (rsi !== null && rsi >= T.rsi.overbought)
        return (
          head +
          `${n(rsi, 1)}, em sobrecompra (acima de ${T.rsi.overbought}); extremos não pontuam.`
        );
      if (rsi !== null && rsi <= T.rsi.oversold)
        return (
          head + `${n(rsi, 1)}, em sobrevenda (abaixo de ${T.rsi.oversold}); extremos não pontuam.`
        );
      return head + `${n(rsi, 1)}, em zona neutra.`;
    }
    case 'macd_hist':
      return (
        head +
        (signal >= 1
          ? 'histograma positivo e crescendo.'
          : signal > 0
            ? 'histograma positivo, mas perdendo força.'
            : signal <= -1
              ? 'histograma negativo e caindo.'
              : signal < 0
                ? 'histograma negativo, mas perdendo força.'
                : 'histograma zerado.')
      );
    case 'bb_position':
      return (
        head +
        (signal > 0
          ? `preço na metade superior das bandas (%B ${n(v.percentB)}).`
          : signal < 0
            ? `preço na metade inferior das bandas (%B ${n(v.percentB)}).`
            : `preço fora das bandas (%B ${n(v.percentB)}); não pontua.`)
      );
    case 'volume_confirm':
      return (
        head +
        (signal > 0
          ? `volume ${n(v.relativeVolume)}× a média, confirmando o último candle de alta.`
          : signal < 0
            ? `volume ${n(v.relativeVolume)}× a média, confirmando o último candle de baixa.`
            : `volume ${n(v.relativeVolume)}× a média, sem confirmação (mínimo ${n(T.relativeVolume, 1)}× com candle direcional).`)
      );
    case 'level_room':
      return (
        head +
        (signal > 0
          ? `mais espaço até a resistência (${price(v.resistance)}) do que até o suporte (${price(v.support)}); razão ${n(v.ratio)}.`
          : signal < 0
            ? `resistência (${price(v.resistance)}) mais próxima que o suporte (${price(v.support)}); razão ${n(v.ratio)}.`
            : `preço equilibrado entre suporte (${price(v.support)}) e resistência (${price(v.resistance)}); razão ${n(v.ratio)}.`)
      );
    case 'oi_price':
      return (
        head +
        (signal > 0
          ? `subiu ${pct(v.oiChange24h)} em 24 h junto com o preço (${pct(v.priceChange24h)}).`
          : signal < 0
            ? `subiu ${pct(v.oiChange24h)} em 24 h com o preço caindo (${pct(v.priceChange24h)}).`
            : `variação de ${pct(v.oiChange24h)} em 24 h, abaixo do mínimo de ${pct(T.oiChange24h)} para pontuar.`)
      );
    case 'funding_extreme':
      return (
        head +
        (signal < 0
          ? `média de ${pct(v.fundingMean)}, alta: posições compradas lotadas (leitura contrária).`
          : signal > 0
            ? `média de ${pct(v.fundingMean)}, negativa: posições vendidas lotadas (leitura contrária).`
            : `média de ${pct(v.fundingMean)}, em nível normal.`)
      );
    default:
      return head + `sinal ${n(signal)}.`;
  }
}

function flagText(flag: string): string {
  const [key = flag, tf] = flag.split(':');
  const text = FLAG_TEXT[key];
  if (!text) return flag;
  return tf ? `${text} (${tf})` : text;
}

export function interpretByRules(input: InterpretationInput): InterpretationOutput {
  const sign = Math.sign(input.score ?? 0);
  const available = input.factors.filter((f) => f.signal !== null);
  const unavailable = input.factors.filter((f) => f.signal === null);
  const supporting: string[] = [];
  const opposing: string[] = [];
  const neutral: string[] = [];
  for (const f of available) {
    const s = f.signal as number;
    const text = describe(f.id, f.tf, s, f.values);
    if (s === 0 || sign === 0) neutral.push(text);
    else if (Math.sign(s) === sign) supporting.push(text);
    else opposing.push(text);
  }
  const up = available.filter((f) => (f.signal as number) > 0).length;
  const down = available.filter((f) => (f.signal as number) < 0).length;
  const flat = available.length - up - down;
  const counts =
    `De ${available.length} ${available.length === 1 ? 'fator' : 'fatores'} com dados, ` +
    `${up} ${up === 1 ? 'é positivo' : 'são positivos'}, ${down} ${down === 1 ? 'é negativo' : 'são negativos'} e ` +
    `${flat} ${flat === 1 ? 'é neutro' : 'são neutros'}.`;
  const strength = Math.abs(input.score ?? 0);
  const where = STRATEGY_TEXT[input.strategy];

  let summary: string;
  if (input.status === 'STALE') {
    summary = `${where}: sem leitura publicada, porque os dados estão desatualizados. ${counts}`;
  } else if (input.status === 'INSUFFICIENT_DATA') {
    summary = `${where}: sem leitura publicada, porque só ${input.coverage ?? 0}% do peso dos fatores tinha dados (mínimo ${T.minCoverage}%). ${counts}`;
  } else if (input.direction === 'BULLISH' || input.direction === 'BEARISH') {
    const dir = input.direction === 'BULLISH' ? 'positiva' : 'negativa';
    summary = `${where}: leitura ${dir} dos indicadores técnicos, com alinhamento ${strength}/100. Descreve dados passados, não indica o que fazer. ${counts}`;
  } else {
    summary = `${where}: evidências divididas. O alinhamento de ${strength}/100 fica abaixo do mínimo de ${T.direction} para publicar uma leitura. ${counts}`;
  }

  const limitations: string[] = [];
  if (input.coverage !== null && input.coverage < 100)
    limitations.push(`Cobertura de ${input.coverage}%: parte dos fatores não tinha dados.`);
  for (const f of unavailable)
    limitations.push(`${FACTOR_NAME[f.id] ?? f.id} (${f.tf}): indisponível nesta análise.`);
  if (input.flags.includes('sem_derivativos'))
    limitations.push('Sem dados de derivativos (mercado futuro) nesta análise.');
  const alerts = input.flags.filter((f) => f !== 'sem_derivativos').map(flagText);
  if (alerts.length > 0) limitations.push(`Alertas: ${alerts.join('; ')}.`);

  return { summary, supporting, opposing, neutral, limitations };
}

export const rulesInterpreter: Interpreter = {
  kind: 'rules',
  version: RULES_VERSION,
  interpret: (input) => Promise.resolve(interpretByRules(input)),
};
