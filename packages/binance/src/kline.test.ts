import { describe, expect, it } from 'vitest';
import { BinanceResponseValidationError } from './errors.ts';
import {
  checkKlineInvariants,
  isHaltTruncated,
  klineFromRestRow,
  parseRestKlines,
  RestKlineRowSchema,
} from './kline.ts';
import { HOUR_MS, SYNTHETIC_T0, syntheticRestRow } from './testing/fixtures.ts';

const NOW = SYNTHETIC_T0 + 10 * HOUR_MS;

describe('klines REST (fixtures sintéticas)', () => {
  it('normaliza uma linha válida mantendo decimais como string', () => {
    const [k] = parseRestKlines([syntheticRestRow(SYNTHETIC_T0)], '1h', NOW, 'teste');
    expect(k).toEqual({
      openTime: SYNTHETIC_T0,
      closeTime: SYNTHETIC_T0 + HOUR_MS - 1,
      open: '100.00000000',
      high: '110.00000000',
      low: '95.00000000',
      close: '105.00000000',
      volume: '10.00000000',
      quoteVolume: '1000.00000000',
      trades: 42,
      takerBuyBaseVolume: '4.00000000',
      takerBuyQuoteVolume: '400.00000000',
      isClosed: true,
    });
  });

  it('marca como aberto o candle que ainda não fechou', () => {
    const row = RestKlineRowSchema.parse(syntheticRestRow(SYNTHETIC_T0));
    expect(klineFromRestRow(row, SYNTHETIC_T0 + 10).isClosed).toBe(false);
  });

  it('aceita campos extras no fim da linha', () => {
    const row = [...syntheticRestRow(SYNTHETIC_T0), 'extra'];
    expect(parseRestKlines([row], '1h', NOW, 'teste')).toHaveLength(1);
  });

  it('detecta layout trocado pelas invariantes (close time no lugar do close)', () => {
    const swapped = syntheticRestRow(SYNTHETIC_T0, {
      4: String(SYNTHETIC_T0 + HOUR_MS - 1),
      6: 105,
    });
    expect(() => parseRestKlines([swapped], '1h', NOW, 'teste')).toThrow(
      BinanceResponseValidationError,
    );
  });

  it.each([
    ['high < low', { 2: '90', 3: '95' }],
    ['close > high', { 4: '111' }],
    ['open < low', { 1: '94' }],
    ['taker maior que volume', { 9: '10.1' }],
    ['taker quote maior que quote volume', { 10: '1000.1' }],
    ['volume sem negociações', { 8: 0 }],
  ])('rejeita candle incoerente: %s', (_name, overrides) => {
    expect(() =>
      parseRestKlines([syntheticRestRow(SYNTHETIC_T0, overrides)], '1h', NOW, 'teste'),
    ).toThrow(BinanceResponseValidationError);
  });

  it('rejeita openTime desalinhado e duração errada', () => {
    const k = klineFromRestRow(RestKlineRowSchema.parse(syntheticRestRow(SYNTHETIC_T0 + 1)), NOW);
    expect(checkKlineInvariants(k, '1h')).toContain('openTime não alinhado ao intervalo 1h');
    const long = klineFromRestRow(
      RestKlineRowSchema.parse(syntheticRestRow(SYNTHETIC_T0, { 6: SYNTHETIC_T0 + 2 * HOUR_MS })),
      NOW,
    );
    expect(checkKlineInvariants(long, '1h')).toContain('closeTime incoerente com o intervalo 1h');
    const empty = klineFromRestRow(
      RestKlineRowSchema.parse(syntheticRestRow(SYNTHETIC_T0, { 6: SYNTHETIC_T0 })),
      NOW,
    );
    expect(checkKlineInvariants(empty, '1h')).toContain('closeTime incoerente com o intervalo 1h');
  });

  it('aceita vela cortada por parada de negociação (proposta 0009, E1)', () => {
    // Formato visto com dados reais (SNDKBUSDT 1h, 20/11/2026): fim às :29:59.999.
    const cut = syntheticRestRow(SYNTHETIC_T0, { 6: SYNTHETIC_T0 + HOUR_MS / 2 - 1 });
    const [k] = parseRestKlines([cut], '1h', NOW, 'teste');
    expect(k && isHaltTruncated(k, '1h')).toBe(true);
    expect(k?.isClosed).toBe(true);
    // Antes do fim normal do intervalo ainda não conta como fechada.
    const [early] = parseRestKlines([cut], '1h', SYNTHETIC_T0 + HOUR_MS / 2 + 10, 'teste');
    expect(early?.isClosed).toBe(false);
  });

  it('rejeita lote fora de ordem ou com duplicata (lote inteiro)', () => {
    const a = syntheticRestRow(SYNTHETIC_T0);
    const b = syntheticRestRow(SYNTHETIC_T0 + HOUR_MS);
    expect(() => parseRestKlines([b, a], '1h', NOW, 'teste')).toThrow(/fora de ordem/);
    expect(() => parseRestKlines([a, a], '1h', NOW, 'teste')).toThrow(/duplicado/);
  });

  it('rejeita tipos errados (preço numérico, linha curta)', () => {
    expect(() =>
      parseRestKlines([syntheticRestRow(SYNTHETIC_T0, { 1: 100 })], '1h', NOW, 'x'),
    ).toThrow();
    expect(() => parseRestKlines([[SYNTHETIC_T0, '1']], '1h', NOW, 'x')).toThrow();
    expect(() => parseRestKlines({}, '1h', NOW, 'x')).toThrow();
  });
});
