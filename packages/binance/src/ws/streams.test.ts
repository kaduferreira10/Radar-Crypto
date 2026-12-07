import { describe, expect, it } from 'vitest';
import { checkKlineInvariants } from '../kline.ts';
import { HOUR_MS, SYNTHETIC_T0 } from '../testing/fixtures.ts';
import {
  ALL_LIQUIDATIONS_STREAM,
  chunkStreams,
  combinedStreamUrl,
  klineStreamName,
  parseStreamMessage,
} from './streams.ts';

// Mensagens SINTÉTICAS no formato oficial dos eventos (valores inventados).
const klineMessage = (closed: boolean) =>
  JSON.stringify({
    stream: 'aaausdt@kline_1h',
    data: {
      e: 'kline',
      E: SYNTHETIC_T0 + 1000,
      s: 'AAAUSDT',
      k: {
        t: SYNTHETIC_T0,
        T: SYNTHETIC_T0 + HOUR_MS - 1,
        s: 'AAAUSDT',
        i: '1h',
        f: 1,
        L: 2,
        o: '1.0',
        c: '1.2',
        h: '1.3',
        l: '0.9',
        v: '50',
        n: 2,
        x: closed,
        q: '55',
        V: '20',
        Q: '22',
        B: '0',
      },
    },
  });

describe('nomes e URLs de stream', () => {
  it('monta nomes em minúsculas e URLs combinadas por mercado', () => {
    expect(klineStreamName('AAAUSDT', '15m')).toBe('aaausdt@kline_15m');
    expect(combinedStreamUrl('SPOT', ['a@kline_1h', 'b@kline_1h'])).toBe(
      'wss://data-stream.binance.vision/stream?streams=a@kline_1h/b@kline_1h',
    );
    expect(combinedStreamUrl('USDM', [ALL_LIQUIDATIONS_STREAM])).toBe(
      'wss://fstream.binance.com/market/stream?streams=!forceOrder@arr',
    );
    expect(() => combinedStreamUrl('SPOT', [])).toThrow();
  });

  it('divide streams em conexões e remove duplicatas', () => {
    expect(chunkStreams(['a', 'b', 'c', 'a'], 2)).toEqual([['a', 'b'], ['c']]);
    expect(() => chunkStreams(['a'], 0)).toThrow();
  });
});

describe('parseStreamMessage', () => {
  it('normaliza kline e respeita a flag de fechamento', () => {
    const open = parseStreamMessage(klineMessage(false));
    const closed = parseStreamMessage(klineMessage(true));
    expect(open).toMatchObject({
      type: 'kline',
      symbol: 'AAAUSDT',
      interval: '1h',
      kline: { isClosed: false },
    });
    expect(closed.type === 'kline' && closed.kline.isClosed).toBe(true);
    if (closed.type === 'kline') expect(checkKlineInvariants(closed.kline, '1h')).toEqual([]);
  });

  it('normaliza liquidação (amostra: maior ordem por símbolo a cada 1 s)', () => {
    const event = parseStreamMessage(
      JSON.stringify({
        stream: '!forceOrder@arr',
        data: {
          e: 'forceOrder',
          E: SYNTHETIC_T0,
          o: {
            s: 'AAAUSDT',
            S: 'SELL',
            o: 'LIMIT',
            f: 'IOC',
            q: '3',
            p: '9.5',
            ap: '9.6',
            X: 'FILLED',
            l: '3',
            z: '3',
            T: SYNTHETIC_T0,
          },
        },
      }),
    );
    expect(event).toMatchObject({
      type: 'liquidation',
      side: 'SELL',
      averagePrice: '9.6',
      filledAccumulatedQuantity: '3',
    });
  });

  it('nunca lança: devolve invalid/unknown', () => {
    expect(parseStreamMessage('{')).toMatchObject({ type: 'invalid' });
    expect(parseStreamMessage('{"x":1}')).toMatchObject({ type: 'invalid' });
    expect(
      parseStreamMessage(JSON.stringify({ stream: 'a@kline_1h', data: { e: 'kline' } })),
    ).toMatchObject({
      type: 'invalid',
      stream: 'a@kline_1h',
    });
    expect(parseStreamMessage(JSON.stringify({ stream: 'a@depth', data: {} }))).toEqual({
      type: 'unknown',
      stream: 'a@depth',
    });
  });
});
