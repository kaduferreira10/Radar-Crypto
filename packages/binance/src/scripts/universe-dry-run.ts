/**
 * Simulação da seleção do universo com DADOS REAIS do Spot (somente leitura).
 * Não grava no banco. Mostra as moedas escolhidas, os excluídos por motivo, o
 * peso gasto na Binance e quantas moedas passariam com outros limites, para
 * calibrar os critérios (proposta 0007).
 *
 * Uso:
 *   NODE_USE_ENV_PROXY=1 pnpm --filter @cryptoradar/binance exec tsx \
 *     src/scripts/universe-dry-run.ts [relatorio.json]
 * (NODE_USE_ENV_PROXY só é necessário atrás de proxy HTTP, como neste ambiente.)
 */
import { writeFile } from 'node:fs/promises';
import { compareNonNegativeDecimals } from '../decimal.ts';
import { BINANCE_BASE_URLS } from '../endpoints.ts';
import { createHttpClient } from '../rest/http.ts';
import { createWindowLimiter, requestWeightPerMinute } from '../rest/rate-limiter.ts';
import { createSpotMarketClient, type SpotMarketClient } from '../rest/spot.ts';
import { collectUniverse } from '../universe/collect.ts';
import {
  DEFAULT_UNIVERSE_CRITERIA,
  medianDecimal,
  medianNumber,
  selectUniverse,
} from '../universe/select.ts';
import type { Kline } from '../kline.ts';

const out = (line = '') => process.stdout.write(`${line}\n`);
const reportPath = process.argv[2];

// Limite conservador: metade do publicado pela Binance, ajustado após o exchangeInfo.
const limiter = createWindowLimiter({ limit: 1000, windowMs: 60_000 });
const spot = createSpotMarketClient(
  createHttpClient({ baseUrl: BINANCE_BASE_URLS.spotMarketData, limiter, maxRetries: 2 }),
);

// Guarda o que foi buscado para a análise de sensibilidade (sem pedir de novo).
const fetched: Record<string, Kline[]> = {};
let spotSymbols: Awaited<ReturnType<SpotMarketClient['exchangeInfo']>>['symbols'] = [];
const recording: SpotMarketClient = {
  ...spot,
  exchangeInfo: async () => {
    const info = await spot.exchangeInfo();
    const published = requestWeightPerMinute(info.rateLimits);
    if (published) limiter.setLimit(Math.floor(published / 2));
    out(`exchangeInfo: ${info.symbols.length} pares; limite publicado ${published}/min`);
    spotSymbols = info.symbols;
    return info;
  },
  klines: async (req) => {
    const rows = await spot.klines(req);
    if (req.startTime !== 0) fetched[req.symbol] = rows;
    return rows;
  },
};

const started = Date.now();
const result = await collectUniverse({
  spot: recording,
  now: Date.now(),
  onProgress: (done, total) => {
    if (done % 50 === 0 || done === total) out(`  candles: ${done}/${total}`);
  },
});
const seconds = Math.round((Date.now() - started) / 1000);

const millions = (v: string) => (Number(v) / 1e6).toFixed(1);
out();
out(`Data de referência: ${new Date(result.asOf).toISOString().slice(0, 10)} (UTC)`);
out(`Critérios v${result.criteria.version} · método ${result.method}`);
out(
  `Peso gasto no Spot: ${result.stats.spotWeight} (${result.stats.klineRequests} pedidos de candles, ${result.stats.candidates} candidatos) em ${seconds}s`,
);
out(`Elegíveis: ${result.eligibleCount} · selecionadas: ${result.members.length}`);
out();
out('Rank  Par            Vol. mediano (US$ mi)  Negócios/dia (mediana)  Histórico (anos)');
for (const m of result.members) {
  const years = ((result.asOf - m.firstDailyOpenTime) / (365.25 * 86_400_000)).toFixed(1);
  out(
    `${String(m.rank).padStart(4)}  ${m.spotSymbol.padEnd(14)} ${millions(m.medianQuoteVolume).padStart(21)}  ${String(Math.round(m.medianTrades)).padStart(22)}  ${years.padStart(16)}`,
  );
}

const byReason = new Map<string, string[]>();
for (const e of result.excluded) {
  byReason.set(e.reason, [...(byReason.get(e.reason) ?? []), e.spotSymbol]);
}
out();
out('Excluídos por motivo:');
for (const [reason, list] of [...byReason].sort((a, b) => b[1].length - a[1].length)) {
  const sample = list.length <= 12 ? list.join(', ') : `${list.slice(0, 12).join(', ')}, …`;
  out(`  ${reason.padEnd(26)} ${String(list.length).padStart(4)}  ${sample}`);
}

// Sensibilidade: quantos elegíveis com outros limites (mesmos dados, sem novas requisições).
out();
out('Sensibilidade (elegíveis com outros limites de volume × negócios):');
const firstDailyOpenTime = Object.fromEntries(
  Object.keys(fetched).map((s) => [s, result.firstDailyOpenTime[s]!]),
);
const volumes = ['1000000', '2000000', '5000000', '10000000', '20000000'];
const trades = [5_000, 10_000, 20_000];
out(
  `  ${'vol. mín. →'.padEnd(14)}${volumes.map((v) => `${millions(v)} mi`.padStart(10)).join('')}`,
);
for (const t of trades) {
  const row = volumes.map((v) => {
    const r = selectUniverse(
      { asOf: result.asOf, spotSymbols, dailyKlines: fetched, firstDailyOpenTime },
      { ...DEFAULT_UNIVERSE_CRITERIA, minMedianQuoteVolume: v, minMedianTrades: t },
    );
    return String(r.eligibleCount).padStart(10);
  });
  out(`  ${`${t} negócios`.padEnd(14)}${row.join('')}`);
}

// Os mais próximos do corte (para avaliar a histerese).
const near = Object.entries(fetched)
  .filter(([, k]) => k.length > 0)
  .map(([s, k]) => ({
    s,
    v: medianDecimal(k.map((x) => x.quoteVolume)),
    t: medianNumber(k.map((x) => x.trades)),
  }))
  .sort((a, b) => compareNonNegativeDecimals(b.v, a.v));
const cut = result.members.at(-1);
if (cut) {
  out();
  out(`Última selecionada: ${cut.spotSymbol} (${millions(cut.medianQuoteVolume)} mi/dia).`);
}

if (reportPath) {
  await writeFile(
    reportPath,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        note: 'Simulação com dados reais do Spot da Binance; nada foi gravado no banco.',
        asOf: new Date(result.asOf).toISOString(),
        criteria: result.criteria,
        method: result.method,
        stats: result.stats,
        eligibleCount: result.eligibleCount,
        members: result.members,
        excluded: result.excluded,
        topByVolumeBeforeFilters: near.slice(0, 120),
      },
      null,
      2,
    ),
  );
  out(`Relatório salvo em ${reportPath}`);
}
