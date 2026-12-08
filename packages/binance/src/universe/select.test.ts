import { describe, expect, it } from 'vitest';
import {
  DAY_MS,
  SYNTHETIC_T0,
  syntheticDailyKline,
  syntheticSpotSymbol,
  syntheticUsdmSymbol,
} from '../testing/fixtures.ts';
import type { Kline } from '../kline.ts';
import {
  assessUniverseChange,
  corporateEventDays,
  DEFAULT_STOCK_UNIVERSE_CRITERIA,
  DEFAULT_UNIVERSE_CRITERIA,
  diffUniverse,
  isLeveragedToken,
  looksPegged,
  medianDecimal,
  medianNumber,
  selectUniverse,
  type UniverseCriteria,
  type UniverseInput,
} from './select.ts';
import { startOfUtcDay } from './collect.ts';

// Universo SINTÉTICO: ativos fictícios (AAA, BBB...), volumes e preços inventados.
const ASOF = SYNTHETIC_T0;
const OLD = ASOF - 2000 * DAY_MS;

/** Critérios dos testes: limites de liquidez zerados, salvo quando o teste os define. */
const LOOSE: UniverseCriteria = {
  ...DEFAULT_UNIVERSE_CRITERIA,
  minMedianQuoteVolume: '0',
  minMedianTrades: 0,
};

const window30 = (volume: (day: number) => string, patch: Partial<Kline> = {}): Kline[] =>
  Array.from({ length: 30 }, (_, i) => ({
    ...syntheticDailyKline(ASOF - (30 - i) * DAY_MS, volume(i)),
    ...patch,
  }));

function inputWith(volumes: Record<string, string>): UniverseInput {
  const names = Object.keys(volumes);
  return {
    asOf: ASOF,
    spotSymbols: names.map((n) => syntheticSpotSymbol(`${n}USDT`, n)),
    dailyKlines: Object.fromEntries(names.map((n) => [`${n}USDT`, window30(() => volumes[n]!)])),
    firstDailyOpenTime: Object.fromEntries(names.map((n) => [`${n}USDT`, OLD])),
  };
}

const baseInput = () => inputWith({ AAA: '100', BBB: '1000', CCC: '500.5' });
const reasons = (r: ReturnType<typeof selectUniverse>) =>
  Object.fromEntries(r.excluded.map((e) => [e.spotSymbol, e.reason]));

describe('medianas', () => {
  it('medianDecimal é exata para quantidade par e ímpar', () => {
    expect(medianDecimal(['3', '1', '2'])).toBe('2');
    expect(medianDecimal(['1', '2'])).toBe('1.5');
    expect(medianDecimal(['0.1', '0.2'])).toBe('0.15');
    expect(medianDecimal(['10.25', '10.25'])).toBe('10.25');
    expect(() => medianDecimal([])).toThrow();
  });

  it('medianNumber', () => {
    expect(medianNumber([5, 1, 3])).toBe(3);
    expect(medianNumber([1, 2, 3, 4])).toBe(2.5);
    expect(() => medianNumber([])).toThrow();
  });
});

describe('selectUniverse (somente Spot)', () => {
  it('funciona sem nenhum dado de Futures', () => {
    const result = selectUniverse(baseInput(), { ...LOOSE, targetSize: 2, retainUntilRank: 2 });
    expect(result.method).toBe('SPOT_ONLY');
    expect(result.members.map((m) => [m.rank, m.spotSymbol, m.medianQuoteVolume])).toEqual([
      [1, 'BBBUSDT', '1000'],
      [2, 'CCCUSDT', '500.5'],
    ]);
    expect(result.members.every((m) => m.usdmSymbol === null)).toBe(true);
    expect(result.excluded).toEqual([{ spotSymbol: 'AAAUSDT', reason: 'BELOW_CUTOFF' }]);
    expect(result.eligibleCount).toBe(3);
  });

  it('registra o motivo de cada exclusão', () => {
    const input = inputWith({
      AAA: '100',
      USDC: '100',
      WBTC: '100',
      BTCUP: '100',
      BTCDOWN: '100',
      BTC: '100',
      YOUNG: '100',
      GAPS: '100',
      NOKL: '100',
      ZERO: '100',
      PEG: '100',
    });
    input.spotSymbols = [
      ...input.spotSymbols,
      syntheticSpotSymbol('HALTUSDT', 'HALT', { status: 'BREAK' }),
      syntheticSpotSymbol('NOSPOTUSDT', 'NOSPOT', { permissionSets: [['MARGIN']] }),
      syntheticSpotSymbol('AAABTC', 'AAA', { quoteAsset: 'BTC' }),
    ];
    const k = input.dailyKlines as Record<string, Kline[]>;
    k['GAPSUSDT'] = k['GAPSUSDT']!.slice(1);
    delete k['NOKLUSDT'];
    k['ZEROUSDT'] = window30((i) => (i === 7 ? '0' : '100'));
    k['PEGUSDT'] = window30(() => '100', {
      open: '1',
      high: '1.004',
      low: '0.998',
      close: '1.001',
    });
    const first = input.firstDailyOpenTime as Record<string, number>;
    first['YOUNGUSDT'] = ASOF - 100 * DAY_MS;

    const result = selectUniverse(input, LOOSE);
    expect(reasons(result)).toEqual({
      USDCUSDT: 'EXCLUDED_BASE_ASSET',
      WBTCUSDT: 'WRAPPED_ASSET',
      BTCUPUSDT: 'LEVERAGED_TOKEN',
      BTCDOWNUSDT: 'LEVERAGED_TOKEN',
      HALTUSDT: 'SPOT_NOT_TRADING',
      NOSPOTUSDT: 'SPOT_NOT_TRADING',
      YOUNGUSDT: 'INSUFFICIENT_HISTORY',
      GAPSUSDT: 'INCOMPLETE_VOLUME_WINDOW',
      NOKLUSDT: 'MISSING_DAILY_KLINES',
      ZEROUSDT: 'ZERO_VOLUME_DAY',
      PEGUSDT: 'PEGGED_PRICE',
    });
    expect(result.members.map((m) => m.spotSymbol)).toEqual(['AAAUSDT', 'BTCUSDT']);
  });

  it('aplica volume e negócios mínimos e ignora candles abertos ou fora da janela', () => {
    const input = inputWith({ AAA: '100', BBB: '1000', CCC: '500.5', DDD: '900' });
    const k = input.dailyKlines as Record<string, Kline[]>;
    k['AAAUSDT'] = [...k['AAAUSDT']!.slice(0, 29), { ...k['AAAUSDT']![29]!, isClosed: false }];
    k['DDDUSDT'] = window30(() => '900', { trades: 5 });
    const result = selectUniverse(input, {
      ...LOOSE,
      minMedianQuoteVolume: '600',
      minMedianTrades: 10,
    });
    expect(reasons(result)).toEqual({
      AAAUSDT: 'INCOMPLETE_VOLUME_WINDOW',
      CCCUSDT: 'LOW_VOLUME',
      DDDUSDT: 'LOW_TRADES',
    });
    expect(result.members.map((m) => [m.spotSymbol, m.medianTrades])).toEqual([['BBBUSDT', 10]]);
  });

  it('é determinística e desempata por símbolo', () => {
    const input = inputWith({ AAA: '100', BBB: '100', CCC: '100' });
    const a = selectUniverse(input, LOOSE);
    const b = selectUniverse({ ...input, spotSymbols: [...input.spotSymbols].reverse() }, LOOSE);
    expect(a).toEqual(b);
    expect(a.members.map((m) => m.spotSymbol)).toEqual(['AAAUSDT', 'BBBUSDT', 'CCCUSDT']);
  });

  it('com menos elegíveis que o alvo, não completa com quem não passou', () => {
    const result = selectUniverse(inputWith({ AAA: '10', BBB: '1' }), {
      ...LOOSE,
      minMedianQuoteVolume: '5',
    });
    expect(result.members.map((m) => m.spotSymbol)).toEqual(['AAAUSDT']);
    expect(result.eligibleCount).toBe(1);
  });
});

describe('histerese', () => {
  // 6 elegíveis em ordem de volume: A1 > A2 > ... > A6. Alvo 3, retém até a 5ª posição.
  const volumes = { A1: '600', A2: '500', A3: '400', A4: '300', A5: '200', A6: '100' };
  const criteria = { ...LOOSE, targetSize: 3, retainUntilRank: 5 };

  it('membro atual fica enquanto estiver até retainUntilRank', () => {
    const r = selectUniverse(
      { ...inputWith(volumes), previousMembers: ['A1USDT', 'A5USDT'] },
      criteria,
    );
    expect(r.members.map((m) => [m.spotSymbol, m.eligibleRank, m.retained])).toEqual([
      ['A1USDT', 1, false],
      ['A2USDT', 2, false],
      ['A5USDT', 5, true],
    ]);
  });

  it('membro atual abaixo de retainUntilRank sai; novato só entra até o alvo', () => {
    const r = selectUniverse(
      { ...inputWith(volumes), previousMembers: ['A6USDT', 'A4USDT'] },
      criteria,
    );
    expect(r.members.map((m) => m.spotSymbol)).toEqual(['A1USDT', 'A2USDT', 'A4USDT']);
    expect(reasons(r)['A6USDT']).toBe('BELOW_CUTOFF');
  });

  it('membro que ficou inelegível sai mesmo bem colocado antes', () => {
    const input = { ...inputWith(volumes), previousMembers: ['A1USDT'] };
    const k = input.dailyKlines as Record<string, Kline[]>;
    k['A1USDT'] = window30((i) => (i === 0 ? '0' : '600'));
    const r = selectUniverse(input, criteria);
    expect(r.members.map((m) => m.spotSymbol)).toEqual(['A2USDT', 'A3USDT', 'A4USDT']);
    expect(reasons(r)['A1USDT']).toBe('ZERO_VOLUME_DAY');
  });

  it('rejeita retainUntilRank menor que o alvo', () => {
    expect(() => selectUniverse(baseInput(), { ...LOOSE, retainUntilRank: 10 })).toThrow();
  });
});

describe('perpétuo opcional', () => {
  it('associa perpétuo quando existe, sem excluir quem não tem', () => {
    const input: UniverseInput = {
      ...baseInput(),
      usdmSymbols: [
        syntheticUsdmSymbol('BBBUSDT', 'BBB'),
        syntheticUsdmSymbol('CCCUSDT', 'CCC', { onboardDate: ASOF - 10 * DAY_MS }),
      ],
    };
    const r = selectUniverse(input, LOOSE);
    expect(r.method).toBe('SPOT_WITH_PERPETUAL');
    expect(r.members.map((m) => [m.spotSymbol, m.usdmSymbol])).toEqual([
      ['BBBUSDT', 'BBBUSDT'],
      ['CCCUSDT', null], // perpétuo recente demais: segue só com Spot
      ['AAAUSDT', null],
    ]);
  });

  it('requirePerpetual reproduz o critério antigo', () => {
    const input: UniverseInput = {
      ...baseInput(),
      usdmSymbols: [
        syntheticUsdmSymbol('BBBUSDT', 'BBB'),
        syntheticUsdmSymbol('CCCUSDT', 'CCC', { onboardDate: ASOF - 10 * DAY_MS }),
      ],
    };
    const r = selectUniverse(input, { ...LOOSE, requirePerpetual: true });
    expect(reasons(r)).toEqual({ AAAUSDT: 'NO_PERPETUAL', CCCUSDT: 'PERPETUAL_TOO_NEW' });
    expect(() => selectUniverse(baseInput(), { ...LOOSE, requirePerpetual: true })).toThrow();
  });

  it('só associa símbolo diferente via alias explícito', () => {
    const input: UniverseInput = {
      ...baseInput(),
      usdmSymbols: [syntheticUsdmSymbol('1000AAAUSDT', '1000AAA')],
    };
    const aaa = (c: UniverseCriteria) =>
      selectUniverse(input, c).members.find((m) => m.spotSymbol === 'AAAUSDT')?.usdmSymbol;
    expect(aaa(LOOSE)).toBeNull();
    expect(aaa({ ...LOOSE, perpetualAliases: { AAAUSDT: '1000AAAUSDT' } })).toBe('1000AAAUSDT');
  });
});

describe('regras auxiliares', () => {
  it('token alavancado exige o par irmão listado', () => {
    const listed = new Set(['BTCUP', 'BTCDOWN', 'ETHBULL', 'ETHBEAR', 'JUP', 'S', 'SUP']);
    expect(isLeveragedToken('BTCUP', listed)).toBe(true);
    expect(isLeveragedToken('BTCDOWN', listed)).toBe(true);
    expect(isLeveragedToken('ETHBEAR', listed)).toBe(true);
    expect(isLeveragedToken('JUP', listed)).toBe(false);
    expect(isLeveragedToken('SUP', listed)).toBe(false); // existe "S", mas não "SDOWN"
    expect(isLeveragedToken('UP', listed)).toBe(false);
  });

  it('atrelado ao dólar: preço perto de 1 e pouca variação diária', () => {
    const k = (close: string, high: string, low: string) =>
      window30(() => '1', { close, high, low });
    const band = DEFAULT_UNIVERSE_CRITERIA.pegged;
    expect(looksPegged(k('1.0002', '1.001', '0.999'), band)).toBe(true);
    expect(looksPegged(k('1.05', '1.06', '1.04'), band)).toBe(false); // fora da faixa
    expect(looksPegged(k('1.01', '1.03', '0.98'), band)).toBe(false); // varia demais
    expect(looksPegged([], band)).toBe(false);
  });

  it('startOfUtcDay', () => {
    expect(startOfUtcDay(ASOF + 5 * 3_600_000)).toBe(ASOF);
  });
});

describe('mudanças e travas de sanidade', () => {
  const r = selectUniverse(inputWith({ AAA: '300', BBB: '200', CCC: '100' }), {
    ...LOOSE,
    targetSize: 2,
    retainUntilRank: 2,
  });

  it('diffUniverse lista entradas, saídas com motivo e permanências', () => {
    expect(diffUniverse(['AAAUSDT', 'CCCUSDT', 'ZZZUSDT'], r)).toEqual({
      added: ['BBBUSDT'],
      removed: [
        { spotSymbol: 'CCCUSDT', reason: 'BELOW_CUTOFF' },
        { spotSymbol: 'ZZZUSDT', reason: 'NOT_LISTED' },
      ],
      kept: ['AAAUSDT'],
    });
  });

  it('recusa poucos elegíveis e troca grande demais; aceita a primeira seleção', () => {
    expect(assessUniverseChange([], r, { minEligible: 3, maxRemovedRatio: 0.5 }).ok).toBe(true);
    expect(
      assessUniverseChange([], r, { minEligible: 4, maxRemovedRatio: 0.5 }).problems[0],
    ).toMatch(/apenas 3 elegíveis/);
    const big = assessUniverseChange(['XUSDT', 'YUSDT', 'AAAUSDT'], r, {
      minEligible: 1,
      maxRemovedRatio: 0.5,
    });
    expect(big.ok).toBe(false);
    expect(big.problems[0]).toMatch(/2 de 3 moedas sairiam/);
  });
});

describe('ações tokenizadas (proposta 0008)', () => {
  const SINCE = ASOF - 400 * DAY_MS;
  const stocks = {
    XXXB: { name: 'Ação X', kind: 'STOCK', listedOn: '2025-01-01', source: 'teste' },
    ETFB: { name: 'ETF Y', kind: 'ETF', listedOn: '2025-01-01', source: 'teste' },
    LEVB: { name: 'ETF 3x', kind: 'LEVERAGED_ETF', listedOn: '2025-01-01', source: 'teste' },
    REVB: { name: null, kind: 'NEEDS_REVIEW', listedOn: '2025-01-01', source: 'teste' },
  } as const;
  const input = () => {
    const i = inputWith({
      AAA: '900',
      XXXB: '800',
      ETFB: '700',
      LEVB: '600',
      REVB: '500',
      NEWB: '400',
    });
    // bStocks e o par desconhecido foram listados depois do lançamento (há ~200 dias).
    for (const n of ['XXXB', 'ETFB', 'LEVB', 'REVB', 'NEWB']) {
      (i.firstDailyOpenTime as Record<string, number>)[`${n}USDT`] = ASOF - 200 * DAY_MS;
    }
    return i;
  };
  const criteria = (base: UniverseCriteria): UniverseCriteria => ({
    ...base,
    minMedianQuoteVolume: '0',
    minMedianTrades: 0,
    tokenizedStocks: stocks,
    stockListingsSince: SINCE,
  });

  it('criptomoedas: bStocks ficam de fora; par novo terminado em B fica pendente de revisão', () => {
    const r = selectUniverse(input(), criteria(DEFAULT_UNIVERSE_CRITERIA));
    expect(r.members.map((m) => m.spotSymbol)).toEqual(['AAAUSDT']);
    expect(reasons(r)).toEqual({
      XXXBUSDT: 'TOKENIZED_STOCK',
      ETFBUSDT: 'TOKENIZED_STOCK',
      LEVBUSDT: 'TOKENIZED_STOCK',
      REVBUSDT: 'TOKENIZED_STOCK',
      NEWBUSDT: 'PENDING_CLASSIFICATION',
    });
  });

  it('par revisado como cripto volta a concorrer normalmente', () => {
    const r = selectUniverse(input(), {
      ...criteria(DEFAULT_UNIVERSE_CRITERIA),
      reviewedCryptoBaseAssets: ['NEWB'],
      minHistoryDays: 30,
    });
    expect(r.members.map((m) => m.spotSymbol)).toEqual(['AAAUSDT', 'NEWBUSDT']);
  });

  it('ações: só ação/ETF da lista; alavancado e não conferido ficam de fora com motivo', () => {
    const r = selectUniverse(input(), criteria(DEFAULT_STOCK_UNIVERSE_CRITERIA));
    expect(r.members.map((m) => m.spotSymbol)).toEqual(['XXXBUSDT', 'ETFBUSDT']);
    // Fora da lista (AAA, NEWB) nem aparece: não é desta seção.
    expect(reasons(r)).toEqual({ LEVBUSDT: 'LEVERAGED_TOKEN', REVBUSDT: 'PENDING_CLASSIFICATION' });
  });

  it('ações exigem 90 dias de histórico', () => {
    const i = input();
    (i.firstDailyOpenTime as Record<string, number>)['ETFBUSDT'] = ASOF - 60 * DAY_MS;
    const r = selectUniverse(i, criteria(DEFAULT_STOCK_UNIVERSE_CRITERIA));
    expect(reasons(r)['ETFBUSDT']).toBe('INSUFFICIENT_HISTORY');
  });

  it('desdobramento nos últimos 90 dias tira a ação; mais antigo não (proposta 0009, E2)', () => {
    // Série SINTÉTICA de 120 dias no formato visto com dados reais (SNDKBUSDT,
    // 20/11/2026: fechamento 748,96 → 81,01). O salto fica no dia `splitDay`.
    const withSplit = (splitDay: number): Kline[] =>
      Array.from({ length: 120 }, (_, i) => {
        const price = i < splitDay ? '750' : '81';
        return {
          ...syntheticDailyKline(ASOF - (120 - i) * DAY_MS, '1000'),
          open: price,
          high: price,
          low: price,
          close: price,
        };
      });
    const run = (splitDay: number) => {
      const i = input();
      (i.dailyKlines as Record<string, readonly Kline[]>)['XXXBUSDT'] = withSplit(splitDay);
      return selectUniverse(i, criteria(DEFAULT_STOCK_UNIVERSE_CRITERIA));
    };
    expect(reasons(run(100))['XXXBUSDT']).toBe('CORPORATE_EVENT'); // há 20 dias
    expect(run(100).members.map((m) => m.spotSymbol)).toEqual(['ETFBUSDT']);
    expect(reasons(run(10))['XXXBUSDT']).toBeUndefined(); // há 110 dias: já passou
    expect(run(10).members.map((m) => m.spotSymbol)).toEqual(['XXXBUSDT', 'ETFBUSDT']);
    // Criptomoedas não usam a regra (desligada).
    expect(DEFAULT_UNIVERSE_CRITERIA.corporateEvent.lookbackDays).toBe(0);
  });

  it('corporateEventDays: fechamento ou abertura além do limite contra o fechamento anterior', () => {
    const day = (i: number, open: string, close: string): Kline => ({
      ...syntheticDailyKline(ASOF + i * DAY_MS, '1'),
      open,
      high: '1000',
      low: '1',
      close,
    });
    expect(corporateEventDays([day(0, '100', '100'), day(1, '100', '139')], 0.4)).toEqual([]);
    expect(corporateEventDays([day(0, '100', '100'), day(1, '100', '141')], 0.4)).toEqual([
      ASOF + DAY_MS,
    ]);
    // Abertura já desdobrada (salto na abertura) e fora de ordem na entrada.
    expect(corporateEventDays([day(1, '12', '11'), day(0, '100', '100')], 0.4)).toEqual([
      ASOF + DAY_MS,
    ]);
  });

  it('a lista real tem fonte para cada item e nenhuma cripto conhecida', () => {
    for (const [base, info] of Object.entries(DEFAULT_UNIVERSE_CRITERIA.tokenizedStocks)) {
      expect(base.endsWith('B')).toBe(true);
      expect(info.source).toMatch(/^https:\/\//);
      expect(info.listedOn).toMatch(/^2026-\d\d-\d\d$/);
      expect(info.kind === 'NEEDS_REVIEW' || info.name !== null).toBe(true);
    }
    for (const crypto of ['BNB', 'ARB', 'QNT', 'BTC']) {
      expect(DEFAULT_UNIVERSE_CRITERIA.tokenizedStocks[crypto]).toBeUndefined();
    }
  });
});
