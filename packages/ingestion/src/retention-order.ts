import type { Interval } from '@cryptoradar/core';

/** Ordem de expurgo: dos intervalos menores (mais volumosos) para os maiores. */
export const INTERVALS_FOR_RETENTION: readonly Interval[] = ['15m', '1h', '4h', '1d', '1w'];
