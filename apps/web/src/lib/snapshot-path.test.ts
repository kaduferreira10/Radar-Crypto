import { describe, expect, it } from 'vitest';
import { snapshotFile } from './snapshot-path.ts';

describe('snapshotFile', () => {
  it('mapeia cada caminho da API para um arquivo único e estável', () => {
    expect(snapshotFile('/v1/meta')).toBe('snapshot/meta.json');
    expect(snapshotFile('/v1/radar?strategy=DAY_TRADE')).toBe(
      'snapshot/radar_strategy_DAY_TRADE.json',
    );
    expect(snapshotFile('/v1/assets/BTCUSDT/candles?interval=1d&limit=600')).toBe(
      'snapshot/assets_BTCUSDT_candles_interval_1d_limit_600.json',
    );
  });
});
