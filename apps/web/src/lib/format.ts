import {
  INTERVAL_MS,
  type Direction,
  type Horizon,
  type Interval,
  type Strategy,
} from '@cryptoradar/core';
import type { AnalysisStatus } from './api.ts';

/**
 * Formatação para exibição. Regras da proposta 0003 (F4):
 * - o score aparece como "Alinhamento 62/100 · Positivo": nunca "%", "probabilidade",
 *   "chance", "sinal de compra/venda", setas de direção nem "alta/baixa" como leitura
 *   (o score é descrito como leitura positiva, negativa ou neutra dos indicadores);
 * - preços seguem o tickSize do instrumento SEM arredondar o valor exato da API;
 * - horários em UTC e no horário local, sempre indicados.
 */

/** Separa milhares no padrão pt-BR em um inteiro em texto. */
function groupThousands(int: string): string {
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Casas decimais implícitas no tickSize ("0.01000" ⇒ 2; "1" ⇒ 0). */
export function tickDecimals(tickSize: string | null): number | null {
  if (!tickSize) return null;
  const frac = tickSize.split('.')[1]?.replace(/0+$/, '') ?? '';
  return frac.length;
}

/**
 * Formatador dos eixos e rótulos dos gráficos (pt-BR): ponto de milhar e vírgula
 * decimal, com as casas do tickSize (2 quando não há tickSize). Só para DESENHO:
 * os valores exatos continuam em texto na página.
 */
export function chartPriceFormatter(decimals: number | null): (price: number) => string {
  const digits = decimals ?? 2;
  const fmt = new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return (price) => fmt.format(price);
}

/**
 * Preço decimal (texto exato) formatado em pt-BR. Completa com zeros até as casas
 * do tickSize; nunca corta nem arredonda dígitos significativos.
 */
export function formatPrice(value: string, tickSize: string | null): string {
  const negative = value.startsWith('-');
  const [rawInt = '0', rawFrac = ''] = (negative ? value.slice(1) : value).split('.');
  const decimals = tickDecimals(tickSize);
  let frac = rawFrac.replace(/0+$/, '');
  if (decimals !== null && frac.length < decimals) frac = frac.padEnd(decimals, '0');
  const body = groupThousands(rawInt) + (frac ? `,${frac}` : '');
  return negative ? `-${body}` : body;
}

/** Variação de preço em 24 h (é variação de PREÇO, por isso pode usar %). */
export function formatChange(percent: string | null): string {
  if (percent === null) return '—';
  const n = Number(percent);
  const sign = n > 0 ? '+' : '';
  return `${sign}${n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
}

export const DIRECTION_LABEL: Record<Direction, string> = {
  BULLISH: 'Positivo',
  BEARISH: 'Negativo',
  NEUTRAL: 'Neutro',
};

export const STATUS_LABEL: Record<AnalysisStatus, string> = {
  COMPLETE: 'Completa',
  PARTIAL: 'Parcial: há lacuna nos dados',
  INSUFFICIENT_DATA: 'Evidências insuficientes',
  STALE: 'Dados desatualizados',
};

export const STRATEGY_LABEL: Record<Strategy, string> = {
  DAY_TRADE: 'Diário',
  SWING_TRADE: 'Semanal',
  POSITION_TRADE: 'Mensal',
};

export const HORIZON_LABEL: Record<Horizon, string> = {
  DAILY: 'horizonte diário',
  WEEKLY: 'horizonte semanal',
  MONTHLY: 'horizonte mensal',
};

/** Rótulo do score. `null` só ocorre em análise que falhou (não vem no radar). */
export function formatAlignment(score: number | null, direction: Direction | null): string {
  if (score === null) return 'Sem score';
  const strength = Math.abs(score);
  return direction
    ? `Alinhamento ${strength}/100 · ${DIRECTION_LABEL[direction]}`
    : `Alinhamento ${strength}/100`;
}

const FLAG_LABEL: Record<string, string> = {
  sobrecomprado: 'RSI sobrecomprado',
  sobrevendido: 'RSI sobrevendido',
  fora_das_bandas: 'Fora das Bandas de Bollinger',
  compressao: 'Volatilidade comprimida',
  funding_alto: 'Funding alto (compras lotadas)',
  funding_negativo: 'Funding negativo (vendas lotadas)',
  sem_derivativos: 'Sem dados de derivativos',
  dados_desatualizados: 'Dados desatualizados',
  lacuna_nos_dados: 'Lacuna nos dados',
};

/** "sobrecomprado:1h" ⇒ "RSI sobrecomprado (1h)". Desconhecidos aparecem como vieram. */
export function formatFlag(flag: string): string {
  const [key = flag, tf] = flag.split(':');
  const label = FLAG_LABEL[key];
  if (!label) return flag;
  return tf ? `${label} (${tf})` : label;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** "07/12 18:15 UTC". */
export function formatUtc(iso: string): string {
  const d = new Date(iso);
  return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`;
}

/** "07/12 15:15 (local)". */
export function formatLocal(iso: string): string {
  const d = new Date(iso);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())} (local)`;
}

/** Horário de FECHAMENTO de um candle a partir da abertura. */
export function candleCloseIso(openIso: string, interval: Interval): string {
  return new Date(Date.parse(openIso) + INTERVAL_MS[interval]).toISOString();
}

/** Heartbeat do worker com mais de 5 minutos ⇒ dados podem estar desatualizados. */
export const WORKER_STALE_MS = 5 * 60_000;
export function isWorkerStale(lastHeartbeatAt: string | null, now: number): boolean {
  return lastHeartbeatAt === null || now - Date.parse(lastHeartbeatAt) > WORKER_STALE_MS;
}
