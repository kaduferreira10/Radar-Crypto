import type { Market as DomainMarket } from '@cryptoradar/core';
import type { SpotSymbol, UsdmSymbol } from '@cryptoradar/binance';
import type { PrismaClient } from '@cryptoradar/db';

export interface InstrumentRef {
  id: number;
  market: DomainMarket;
  symbol: string;
}

function filterValue(filters: readonly Record<string, unknown>[], type: string, field: string) {
  const value = filters.find((f) => f.filterType === type)?.[field];
  return typeof value === 'string' && /^\d+(\.\d+)?$/.test(value) ? value : null;
}

/**
 * Cria/atualiza somente os instrumentos pedidos (não os ~3.700 do exchangeInfo).
 * Símbolos pedidos que não existem na Binance são devolvidos em `missing`.
 */
export async function syncInstruments(
  db: PrismaClient,
  market: DomainMarket,
  symbols: readonly (SpotSymbol | UsdmSymbol)[],
  wanted: ReadonlySet<string>,
  now: Date,
  /** Só ao sincronizar a partir de uma seleção; omitido, mantém a classe gravada. */
  assetClass?: 'CRYPTO' | 'TOKENIZED_STOCK',
): Promise<{ instruments: InstrumentRef[]; missing: string[] }> {
  const bySymbol = new Map(symbols.map((s) => [s.symbol, s]));
  const instruments: InstrumentRef[] = [];
  const missing: string[] = [];
  for (const symbol of [...wanted].sort()) {
    const s = bySymbol.get(symbol);
    if (!s) {
      missing.push(symbol);
      continue;
    }
    const filters = s.filters as Record<string, unknown>[];
    const perp = market === 'USDM' ? (s as UsdmSymbol) : undefined;
    const data = {
      baseAsset: s.baseAsset,
      quoteAsset: s.quoteAsset,
      status: s.status,
      contractType: perp ? perp.contractType : null,
      onboardDate: perp ? new Date(perp.onboardDate) : null,
      tickSize: filterValue(filters, 'PRICE_FILTER', 'tickSize'),
      stepSize: filterValue(filters, 'LOT_SIZE', 'stepSize'),
      lastSyncedAt: now,
      ...(assetClass ? { assetClass } : {}),
    };
    const row = await db.instrument.upsert({
      where: { market_symbol: { market, symbol } },
      create: { market, symbol, ...data },
      update: data,
      select: { id: true },
    });
    instruments.push({ id: row.id, market, symbol });
  }
  return { instruments, missing };
}
