import { describe, expect, it } from 'vitest';
import { BinanceRestrictedLocationError } from '../errors.ts';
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
import { DEFAULT_UNIVERSE_CRITERIA } from './select.ts';

// Clientes falsos com dados SINTÉTICOS: verificam só o fluxo de coleta.
const LOOSE = { ...DEFAULT_UNIVERSE_CRITERIA, minMedianQuoteVolume: '0', minMedianTrades: 0 };
const NOW = SYNTHETIC_T0 + 3_600_000;

function fakeSpot(firstOpen: Record<string, number> = {}) {
  const requests: KlinesRequest[] = [];
  const spot: SpotMarketClient = {
    exchangeInfo: async () => ({
      serverTime: SYNTHETIC_T0,
      rateLimits: [],
      symbols: [
        syntheticSpotSymbol('AAAUSDT', 'AAA'),
        syntheticSpotSymbol('NEWUSDT', 'NEW'),
        syntheticSpotSymbol('USDCUSDT', 'USDC'),
        syntheticSpotSymbol('AAABTC', 'AAA', { quoteAsset: 'BTC' }),
      ],
    }),
    klines: async (req) => {
      requests.push(req);
      if (req.startTime === 0) {
        const t = firstOpen[req.symbol] ?? SYNTHETIC_T0 - 1000 * DAY_MS;
        return [syntheticDailyKline(t, '1')];
      }
      return Array.from({ length: 30 }, (_, i) =>
        syntheticDailyKline(req.startTime! + i * DAY_MS, '10'),
      );
    },
    ticker24hr: async () => [],
  };
  return { spot, requests };
}

describe('collectUniverse', () => {
  it('seleciona só com Spot, sem pedir candles de quem é excluído barato', async () => {
    const { spot, requests } = fakeSpot({ NEWUSDT: SYNTHETIC_T0 - 10 * DAY_MS });
    const result = await collectUniverse({ spot, now: NOW, criteria: LOOSE });
    expect(result.method).toBe('SPOT_ONLY');
    // AAA: primeiro candle + janela. NEW: só o primeiro candle (recente demais).
    expect(requests.map((r) => [r.symbol, r.startTime === 0 ? 'first' : 'window'])).toEqual([
      ['AAAUSDT', 'first'],
      ['AAAUSDT', 'window'],
      ['NEWUSDT', 'first'],
    ]);
    expect(requests[1]).toMatchObject({
      startTime: SYNTHETIC_T0 - 30 * DAY_MS,
      endTime: SYNTHETIC_T0 - 1,
      limit: 30,
    });
    expect(result.members.map((m) => [m.spotSymbol, m.usdmSymbol])).toEqual([['AAAUSDT', null]]);
    expect(result.excluded).toContainEqual({
      spotSymbol: 'NEWUSDT',
      reason: 'INSUFFICIENT_HISTORY',
    });
    expect(result.stats).toEqual({
      spotWeight: 20 + 3 * 2,
      klineRequests: 3,
      candidates: 2,
      perpetualUnavailable: null,
    });
  });

  it('reaproveita o primeiro candle conhecido', async () => {
    const { spot, requests } = fakeSpot();
    const known = { AAAUSDT: SYNTHETIC_T0 - 900 * DAY_MS, NEWUSDT: SYNTHETIC_T0 - 5 * DAY_MS };
    const result = await collectUniverse({
      spot,
      now: NOW,
      criteria: LOOSE,
      knownFirstDailyOpenTime: known,
    });
    expect(requests.map((r) => r.symbol)).toEqual(['AAAUSDT']);
    expect(result.firstDailyOpenTime).toEqual(known);
  });

  it('associa perpétuo quando Futures responde', async () => {
    const { spot } = fakeSpot();
    const usdm = {
      exchangeInfo: async () => ({
        serverTime: SYNTHETIC_T0,
        rateLimits: [],
        symbols: [syntheticUsdmSymbol('AAAUSDT', 'AAA')],
      }),
    } as unknown as UsdmMarketClient;
    const result = await collectUniverse({ spot, usdm, now: NOW, criteria: LOOSE });
    expect(result.method).toBe('SPOT_WITH_PERPETUAL');
    expect(result.members[0]?.usdmSymbol).toBe('AAAUSDT');
  });

  it('Futures bloqueado (451) não impede a seleção', async () => {
    const { spot } = fakeSpot();
    const usdm = {
      exchangeInfo: async () => {
        throw new BinanceRestrictedLocationError('/fapi/v1/exchangeInfo');
      },
    } as unknown as UsdmMarketClient;
    const result = await collectUniverse({ spot, usdm, now: NOW, criteria: LOOSE });
    expect(result.method).toBe('SPOT_ONLY');
    expect(result.members.map((m) => m.spotSymbol)).toEqual(['AAAUSDT', 'NEWUSDT']);
    expect(result.stats.perpetualUnavailable).toBe('BinanceRestrictedLocationError');
    // Com o critério antigo (perpétuo obrigatório), o erro sobe.
    await expect(
      collectUniverse({ spot, usdm, now: NOW, criteria: { ...LOOSE, requirePerpetual: true } }),
    ).rejects.toThrow(BinanceRestrictedLocationError);
  });

  it('falha no Spot no meio da coleta não devolve seleção parcial', async () => {
    const { spot } = fakeSpot();
    const broken: SpotMarketClient = {
      ...spot,
      klines: async () => {
        throw new Error('rede caiu');
      },
    };
    await expect(collectUniverse({ spot: broken, now: NOW, criteria: LOOSE })).rejects.toThrow(
      'rede caiu',
    );
  });
});
