import { describe, expect, it } from 'vitest';
import type { KlinesRequest, SpotMarketClient } from '../rest/spot.ts';
import type { UsdmMarketClient } from '../rest/usdm.ts';
import {
  DAY_MS,
  SYNTHETIC_T0,
  syntheticDailyKline,
  syntheticSpotSymbol,
  syntheticUsdmSymbol,
} from '../testing/fixtures.ts';
import { collectUniverse } from './collect.ts';

// Clientes falsos com dados SINTÉTICOS: verificam só o fluxo de coleta.
describe('collectUniverse', () => {
  it('busca candles apenas de candidatos e seleciona o universo', async () => {
    const requests: KlinesRequest[] = [];
    const spot: SpotMarketClient = {
      exchangeInfo: async () => ({
        serverTime: SYNTHETIC_T0,
        rateLimits: [],
        symbols: [
          syntheticSpotSymbol('AAAUSDT', 'AAA'),
          syntheticSpotSymbol('USDCUSDT', 'USDC'),
          syntheticSpotSymbol('NOPUSDT', 'NOP'),
        ],
      }),
      klines: async (req) => {
        requests.push(req);
        if (req.startTime === 0) return [syntheticDailyKline(SYNTHETIC_T0 - 1000 * DAY_MS, '1')];
        return Array.from({ length: 30 }, (_, i) =>
          syntheticDailyKline(req.startTime! + i * DAY_MS, '10'),
        );
      },
      ticker24hr: async () => [],
    };
    const usdm = {
      exchangeInfo: async () => ({
        serverTime: SYNTHETIC_T0,
        rateLimits: [],
        symbols: [syntheticUsdmSymbol('AAAUSDT', 'AAA'), syntheticUsdmSymbol('USDCUSDT', 'USDC')],
      }),
    } as unknown as UsdmMarketClient;

    const result = await collectUniverse({ spot, usdm, now: SYNTHETIC_T0 + 3_600_000 });
    expect(requests.map((r) => r.symbol)).toEqual(['AAAUSDT', 'AAAUSDT']);
    expect(requests[1]).toMatchObject({
      startTime: SYNTHETIC_T0 - 30 * DAY_MS,
      endTime: SYNTHETIC_T0 - 1,
      limit: 30,
    });
    expect(result.members.map((m) => [m.spotSymbol, m.medianQuoteVolume])).toEqual([
      ['AAAUSDT', '10'],
    ]);
  });
});
