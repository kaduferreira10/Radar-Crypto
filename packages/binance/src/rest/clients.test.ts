import { describe, expect, it } from 'vitest';
import type { GetOptions, HttpClient } from './http.ts';
import { createSpotMarketClient } from './spot.ts';
import { createUsdmMarketClient } from './usdm.ts';
import { createFakeClock, HOUR_MS, SYNTHETIC_T0, syntheticRestRow } from '../testing/fixtures.ts';

/** HTTP falso: registra a chamada e devolve o corpo já validado pelo schema. */
function recordingHttp(body: unknown) {
  const calls: GetOptions<unknown>[] = [];
  const http: HttpClient = {
    async get<T>(options: GetOptions<T>) {
      calls.push(options as GetOptions<unknown>);
      return options.schema.parse(body);
    },
  };
  return { http, calls };
}

describe('cliente Spot', () => {
  it('klines: caminho, parâmetros e peso oficiais', async () => {
    const { http, calls } = recordingHttp([syntheticRestRow(SYNTHETIC_T0)]);
    const clock = createFakeClock(SYNTHETIC_T0 + 2 * HOUR_MS);
    const klines = await createSpotMarketClient(http, clock).klines({
      symbol: 'AAAUSDT',
      interval: '1h',
    });
    expect(klines).toHaveLength(1);
    expect(calls[0]).toMatchObject({
      path: '/api/v3/klines',
      weight: 2,
      query: { symbol: 'AAAUSDT', interval: '1h', limit: 1000 },
    });
  });

  it('valida símbolo e limit antes de chamar a rede', async () => {
    const { http, calls } = recordingHttp([]);
    const client = createSpotMarketClient(http);
    await expect(client.klines({ symbol: 'aaa/usdt', interval: '1h' })).rejects.toThrow(RangeError);
    await expect(client.klines({ symbol: 'AAAUSDT', interval: '1h', limit: 1001 })).rejects.toThrow(
      RangeError,
    );
    expect(calls).toHaveLength(0);
  });

  it('ticker24hr: peso conforme a quantidade de símbolos', async () => {
    const { http, calls } = recordingHttp([]);
    const client = createSpotMarketClient(http);
    await client.ticker24hr(Array.from({ length: 50 }, (_, i) => `S${i}USDT`));
    expect(calls[0]?.weight).toBe(40);
    expect(await client.ticker24hr([])).toEqual([]);
  });
});

describe('cliente USDⓈ-M', () => {
  it('klines: peso pela faixa de limit', async () => {
    const { http, calls } = recordingHttp([syntheticRestRow(SYNTHETIC_T0)]);
    const client = createUsdmMarketClient(http, {
      clock: createFakeClock(SYNTHETIC_T0 + 2 * HOUR_MS),
    });
    await client.klines({ symbol: 'AAAUSDT', interval: '1h' });
    await client.klines({ symbol: 'AAAUSDT', interval: '1h', limit: 99 });
    expect(calls.map((c) => [c.path, c.weight])).toEqual([
      ['/fapi/v1/klines', 2],
      ['/fapi/v1/klines', 1],
    ]);
  });

  it('estatísticas usam o limitador próprio de /futures/data (peso geral 0)', async () => {
    const { http, calls } = recordingHttp([]);
    const client = createUsdmMarketClient(http);
    await client.openInterestHist({ symbol: 'AAAUSDT', period: '1h' });
    expect(calls[0]).toMatchObject({ path: '/futures/data/openInterestHist', weight: 0 });
    expect(calls[0]?.extraLimiters).toHaveLength(1);
    await expect(
      client.openInterestHist({ symbol: 'AAAUSDT', period: '1w' as '1h' }),
    ).rejects.toThrow();
  });

  it('funding: limita a 200 para ficar na faixa de 500 req / 5 min', async () => {
    const { http } = recordingHttp([]);
    const client = createUsdmMarketClient(http);
    await expect(client.fundingRateHistory({ symbol: 'AAAUSDT', limit: 201 })).rejects.toThrow(
      RangeError,
    );
  });

  it('valida campos de premiumIndex (fixture sintética)', async () => {
    const { http } = recordingHttp({
      symbol: 'AAAUSDT',
      markPrice: '10.5',
      indexPrice: '10.4',
      lastFundingRate: '-0.00010000',
      nextFundingTime: SYNTHETIC_T0,
      time: SYNTHETIC_T0,
      interestRate: '0.0001',
    });
    const result = await createUsdmMarketClient(http).premiumIndex('AAAUSDT');
    expect(result.lastFundingRate).toBe('-0.00010000');
  });
});

describe('assertSymbol', () => {
  it('aceita maiúsculas, dígitos e letras não latinas; rejeita o resto', async () => {
    const { assertSymbol } = await import('./spot.ts');
    expect(() => assertSymbol('1000AAAUSDT')).not.toThrow();
    expect(() => assertSymbol('测试USDT')).not.toThrow();
    for (const bad of ['aaausdt', 'AAA/USDT', 'AAA USDT', 'A', '']) {
      expect(() => assertSymbol(bad)).toThrow(RangeError);
    }
  });
});
