import { describe, expect, it } from 'vitest';
import {
  chartPriceFormatter,
  candleCloseIso,
  formatAlignment,
  formatChange,
  formatFlag,
  formatPrice,
  formatUtc,
  isWorkerStale,
  tickDecimals,
} from './format.ts';

describe('formatPrice (tickSize, sem arredondar)', () => {
  it('completa com zeros até as casas do tickSize', () => {
    expect(formatPrice('64250.5', '0.01')).toBe('64.250,50');
    expect(formatPrice('0.0123', '0.00000100')).toBe('0,012300');
    expect(formatPrice('3', '1')).toBe('3');
  });
  it('nunca corta dígitos significativos além do tickSize', () => {
    expect(formatPrice('1.23456', '0.01')).toBe('1,23456');
  });
  it('sem tickSize, mostra o valor exato', () => {
    expect(formatPrice('1234567.89', null)).toBe('1.234.567,89');
    expect(formatPrice('-0.5', null)).toBe('-0,5');
  });
  it('tickDecimals ignora zeros à direita', () => {
    expect(tickDecimals('0.01000000')).toBe(2);
    expect(tickDecimals('1.00')).toBe(0);
    expect(tickDecimals(null)).toBeNull();
  });
});

describe('apresentação do score (F4)', () => {
  it('formato "Alinhamento N/100 · Leitura", sem % nem probabilidade', () => {
    expect(formatAlignment(62, 'BULLISH')).toBe('Alinhamento 62/100 · Positivo');
    expect(formatAlignment(-41, 'BEARISH')).toBe('Alinhamento 41/100 · Negativo');
    expect(formatAlignment(10, null)).toBe('Alinhamento 10/100');
    for (const text of [formatAlignment(62, 'BULLISH'), formatAlignment(-5, 'NEUTRAL')]) {
      expect(text).not.toMatch(/%|probab|chance|compra|venda/i);
    }
  });
});

describe('outros formatos', () => {
  it('variação de preço em 24 h', () => {
    expect(formatChange('2.35')).toBe('+2,35%');
    expect(formatChange('-1.5')).toBe('-1,50%');
    expect(formatChange(null)).toBe('—');
  });
  it('alertas legíveis', () => {
    expect(formatFlag('sobrecomprado:1d')).toBe('RSI sobrecomprado (1d)');
    expect(formatFlag('sem_derivativos')).toBe('Sem dados de derivativos');
    expect(formatFlag('desconhecido:4h')).toBe('desconhecido:4h');
  });
  it('horário UTC e fechamento do candle', () => {
    expect(formatUtc('2026-06-01T11:45:00.000Z')).toBe('01/06 11:45 UTC');
    expect(candleCloseIso('2026-06-01T11:45:00.000Z', '15m')).toBe('2026-06-01T12:00:00.000Z');
  });
  it('worker parado há mais de 5 minutos', () => {
    const now = Date.UTC(2026, 5, 1, 12, 10);
    expect(isWorkerStale('2026-06-01T12:06:00.000Z', now)).toBe(false);
    expect(isWorkerStale('2026-06-01T12:04:00.000Z', now)).toBe(true);
    expect(isWorkerStale(null, now)).toBe(true);
  });
});

describe('chartPriceFormatter (eixos dos gráficos)', () => {
  it('usa milhar com ponto, vírgula decimal e as casas do tickSize', () => {
    expect(chartPriceFormatter(2)(90000)).toBe('90.000,00');
    expect(chartPriceFormatter(2)(47633.11)).toBe('47.633,11');
    expect(chartPriceFormatter(5)(0.049)).toBe('0,04900');
    expect(chartPriceFormatter(0)(-30)).toBe('-30');
  });
  it('sem tickSize usa 2 casas', () => {
    expect(chartPriceFormatter(null)(1234.5)).toBe('1.234,50');
  });
});
