import { describe, expect, it } from 'vitest';
import { alignDown, alignUp, fromDbInterval, toDbInterval } from './intervals.ts';
import { lastClosedOpenTime } from './services/backfill-candles.ts';
import { classifyStorage } from './services/maintenance.ts';

describe('alinhamento de intervalos (UTC)', () => {
  const t = Date.UTC(2026, 11, 9, 13, 47, 12); // quarta-feira
  it('alinha 15m, 1h, 4h e 1d', () => {
    expect(alignDown(t, '15m')).toBe(Date.UTC(2026, 11, 9, 13, 45));
    expect(alignDown(t, '1h')).toBe(Date.UTC(2026, 11, 9, 13));
    expect(alignDown(t, '4h')).toBe(Date.UTC(2026, 11, 9, 12));
    expect(alignDown(t, '1d')).toBe(Date.UTC(2026, 11, 9));
  });
  it('semana começa na segunda 00:00 UTC (confirmado com dados reais da Binance)', () => {
    expect(alignDown(t, '1w')).toBe(Date.UTC(2026, 11, 7));
    expect(new Date(alignDown(t, '1w')).getUTCDay()).toBe(1);
  });
  it('início da janela de retenção arredonda para cima (coerente com o expurgo)', () => {
    expect(alignUp(t, '1h')).toBe(Date.UTC(2026, 11, 9, 14));
    expect(alignUp(Date.UTC(2026, 11, 9, 13), '1h')).toBe(Date.UTC(2026, 11, 9, 13));
  });
  it('último candle fechado é o anterior ao em formação', () => {
    expect(lastClosedOpenTime(t, '1h')).toBe(Date.UTC(2026, 11, 9, 12));
    expect(lastClosedOpenTime(Date.UTC(2026, 11, 9, 13), '1h')).toBe(Date.UTC(2026, 11, 9, 12));
  });
  it('converte nomes de intervalo de ida e volta', () => {
    for (const i of ['15m', '1h', '4h', '1d', '1w'] as const)
      expect(fromDbInterval(toDbInterval(i))).toBe(i);
  });
});

describe('monitor de espaço', () => {
  const MB = 1024 * 1024;
  it('classifica pelos limiares de 70% e 85%', () => {
    expect(classifyStorage(300 * MB, 500 * MB).level).toBe('ok');
    expect(classifyStorage(350 * MB, 500 * MB).level).toBe('warning');
    expect(classifyStorage(425 * MB, 500 * MB).level).toBe('critical');
  });
});
