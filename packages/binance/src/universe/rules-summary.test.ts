import { UNIVERSE_RULES, type UniverseRulesSummary } from '@cryptoradar/core';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_STOCK_UNIVERSE_CRITERIA,
  DEFAULT_UNIVERSE_CRITERIA,
  type UniverseCriteria,
} from './select.ts';

/** O que o site mostra (core) tem de ser exatamente o que a seleção usa. */
function summarize(c: UniverseCriteria): UniverseRulesSummary {
  return {
    version: c.version,
    targetSize: c.targetSize,
    retainUntilRank: c.retainUntilRank,
    minHistoryDays: c.minHistoryDays,
    volumeWindowDays: c.volumeWindowDays,
    minMedianQuoteVolumeUsd: Number(c.minMedianQuoteVolume),
    minMedianTrades: c.minMedianTrades,
    corporateEvent: c.corporateEvent.lookbackDays > 0 ? c.corporateEvent : null,
  };
}

describe('resumo das regras exibido no site', () => {
  it('confere com os critérios reais das duas seções', () => {
    expect(UNIVERSE_RULES.CRYPTO).toEqual(summarize(DEFAULT_UNIVERSE_CRITERIA));
    expect(UNIVERSE_RULES.TOKENIZED_STOCK).toEqual(summarize(DEFAULT_STOCK_UNIVERSE_CRITERIA));
  });
});
