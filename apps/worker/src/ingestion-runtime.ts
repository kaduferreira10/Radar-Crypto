import {
  ALL_LIQUIDATIONS_STREAM,
  BinanceError,
  BinanceIpBanError,
  BinanceRestrictedLocationError,
  chunkStreams,
  collectUniverse,
  DEFAULT_UNIVERSE_CRITERIA,
  combinedStreamUrl,
  createStreamConnection,
  KLINE_LIMITS,
  klineStreamName,
  parseStreamMessage,
  type SpotMarketClient,
  type StreamConnection,
  type StreamConnectionOptions,
  type UsdmMarketClient,
} from '@cryptoradar/binance';
import { REQUIRED_INTERVALS, type Market } from '@cryptoradar/core';
import type { PrismaClient } from '@cryptoradar/db';
import {
  activeUniverse,
  backfillCandles,
  checkStorage,
  collectFuturesMetrics,
  createLiquidationAggregator,
  createRealtimeCandleHandler,
  DEFAULT_RETENTION,
  repairCandleGaps,
  runRetention,
  saveUniverseSnapshot,
  scanCandleGaps,
  syncInstruments,
  withIngestionRun,
  type CandleSource,
  type CandleTarget,
  type RetentionPolicy,
} from '@cryptoradar/ingestion';
import type { Logger } from '@cryptoradar/logger';
import {
  applyAnalysisRetention,
  cycleDone,
  dueTriggerOpenTime,
  ensureEngineConfig,
  runAnalysisCycle,
  type AnalysisAsset,
} from '@cryptoradar/analysis';
import { StrategySchema } from '@cryptoradar/core';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** Frequências dos jobs. A coleta REST de "alcance" é quase gratuita quando está em dia. */
export const SCHEDULE = {
  catchUpMs: 5 * MINUTE,
  gapRepairMs: HOUR,
  futuresMetricsMs: HOUR,
  liquidationFlushMs: MINUTE,
  storageCheckMs: HOUR,
  retentionMs: 24 * HOUR,
  /** Verifica se há ciclo de análise devido (o ciclo em si roda por fechamento de candle). */
  analysisMs: MINUTE,
} as const;

/** Streams por conexão: bem abaixo do máximo de 1024 da Binance. */
const STREAMS_PER_CONNECTION = 200;
/** Funding: histórico inicial de 1 ano (dentro da retenção de 3 anos). */
const FUNDING_BACKFILL_DAYS = 365;

export interface IngestionConfig {
  futuresEnabled: boolean;
  /** Somente desenvolvimento (validado no schema de ambiente). */
  symbolsOverride?: readonly string[] | undefined;
  storageLimitBytes: number;
  retention?: RetentionPolicy;
}

export interface IngestionDependencies {
  db: PrismaClient;
  logger: Logger;
  spot: SpotMarketClient;
  /** Ausente quando Futures está desligado. */
  usdm?: UsdmMarketClient | undefined;
  config: IngestionConfig;
  now?: () => number;
  createConnection?: (options: StreamConnectionOptions) => StreamConnection;
  /** Chamado com o limite REQUEST_WEIGHT publicado no exchangeInfo de cada mercado. */
  onRateLimits?: (
    market: Market,
    rateLimits: readonly {
      rateLimitType: string;
      interval: string;
      intervalNum: number;
      limit: number;
    }[],
  ) => void;
}

export interface IngestionRuntime {
  start(): Promise<void>;
  stop(): Promise<void>;
  /** Executa um job imediatamente (testes e operação manual). */
  runJob(name: JobName): Promise<void>;
}

export type JobName =
  | 'catch-up'
  | 'gap-repair'
  | 'futures-metrics'
  | 'liquidation-flush'
  | 'storage-check'
  | 'retention'
  | 'analysis';

interface Targets {
  source: 'universe' | 'override' | 'new-universe';
  /** Instrumentos por mercado, na ordem do ranking. */
  spot: CandleTarget[];
  usdm: CandleTarget[];
}

/** Erros que indicam que repetir não adianta (bloqueio regional, banimento de IP). */
function isFatalBinanceError(error: unknown): boolean {
  return error instanceof BinanceRestrictedLocationError || error instanceof BinanceIpBanError;
}

export function createIngestionRuntime(deps: IngestionDependencies): IngestionRuntime {
  const { db, logger, config } = deps;
  const now = deps.now ?? Date.now;
  const retention = config.retention ?? DEFAULT_RETENTION;
  const usdm = config.futuresEnabled ? deps.usdm : undefined;
  const createConnection = deps.createConnection ?? createStreamConnection;

  let targets: Targets | undefined;
  const byId = new Map<number, CandleTarget>();
  const byMarketSymbol = new Map<string, number>();
  const connections: StreamConnection[] = [];
  const timers: NodeJS.Timeout[] = [];
  const running = new Set<JobName>();
  let stopped = false;

  const instrumentIdFor = (market: Market, symbol: string) =>
    byMarketSymbol.get(`${market}:${symbol}`);
  const sourceFor = (market: Market): CandleSource | undefined =>
    market === 'SPOT' ? deps.spot : usdm;
  const pageLimit = (market: Market) =>
    market === 'SPOT' ? KLINE_LIMITS.spotMax : KLINE_LIMITS.usdmDefault;

  const liquidations = createLiquidationAggregator({
    db,
    instrumentIdFor: (symbol) => instrumentIdFor('USDM', symbol),
  });
  const realtime = {
    SPOT: createRealtimeCandleHandler({ db, market: 'SPOT', instrumentIdFor }),
    USDM: createRealtimeCandleHandler({ db, market: 'USDM', instrumentIdFor }),
  };

  async function sync(market: Market, symbols: readonly string[]): Promise<CandleTarget[]> {
    const client = market === 'SPOT' ? deps.spot : usdm;
    if (!client || symbols.length === 0) return [];
    const info = await client.exchangeInfo();
    deps.onRateLimits?.(market, info.rateLimits);
    const { instruments, missing } = await syncInstruments(
      db,
      market,
      info.symbols,
      new Set(symbols),
      new Date(now()),
    );
    if (missing.length > 0)
      logger.warn('símbolos inexistentes na Binance ignorados', { market, missing });
    const order = new Map(symbols.map((s, i) => [s, i]));
    return instruments
      .map((i) => ({ instrumentId: i.id, symbol: i.symbol, market }))
      .sort((a, b) => order.get(a.symbol)! - order.get(b.symbol)!);
  }

  async function resolveTargets(): Promise<Targets | undefined> {
    const active = await activeUniverse(db);
    if (active) {
      return {
        source: 'universe',
        spot: await sync(
          'SPOT',
          active.members.map((m) => m.spot.symbol),
        ),
        usdm: await sync(
          'USDM',
          active.members.flatMap((m) => (m.usdm ? [m.usdm.symbol] : [])),
        ),
      };
    }
    if (config.symbolsOverride && config.symbolsOverride.length > 0) {
      return {
        source: 'override',
        spot: await sync('SPOT', config.symbolsOverride),
        usdm: await sync('USDM', config.symbolsOverride),
      };
    }
    if (usdm) {
      const result = await withIngestionRun(db, 'universe:select', async () => {
        // Proposta 0007: o banco já aceita moeda sem perpétuo (etapa 2), mas o
        // worker só passa a selecionar com Spot na etapa 3 (com job semanal e
        // travas de sanidade). Até lá mantém o critério antigo.
        const selection = await collectUniverse({
          spot: deps.spot,
          usdm,
          now: now(),
          criteria: { ...DEFAULT_UNIVERSE_CRITERIA, requirePerpetual: true },
        });
        return {
          itemsWritten: selection.members.length,
          selection,
          details: { eligible: selection.eligibleCount },
        };
      });
      const spot = await sync(
        'SPOT',
        result.selection.members.map((m) => m.spotSymbol),
      );
      const perps = await sync(
        'USDM',
        result.selection.members.flatMap((m) => (m.usdmSymbol ? [m.usdmSymbol] : [])),
      );
      const ids = (list: CandleTarget[]) => new Map(list.map((t) => [t.symbol, t.instrumentId]));
      const { snapshotId } = await saveUniverseSnapshot(db, result.selection, {
        spot: ids(spot),
        usdm: ids(perps),
      });
      logger.info('universo selecionado e registrado', {
        snapshotId,
        members: result.selection.members.length,
      });
      return { source: 'new-universe', spot, usdm: perps };
    }
    return undefined;
  }

  /** Executa uma função por alvo; falhas temporárias viram execução PARTIAL. */
  async function perTarget(
    list: readonly CandleTarget[],
    fn: (t: CandleTarget) => Promise<number>,
  ) {
    let written = 0;
    const failed: string[] = [];
    for (const target of list) {
      if (stopped) break;
      try {
        written += await fn(target);
      } catch (error) {
        if (isFatalBinanceError(error) || !(error instanceof BinanceError)) throw error;
        failed.push(target.symbol);
        logger.warn('falha temporária; será tentado no próximo ciclo', {
          symbol: target.symbol,
          market: target.market,
          err: error,
        });
      }
    }
    return {
      itemsWritten: written,
      partial: failed.length > 0,
      ...(failed.length > 0 ? { details: { failed } } : {}),
    };
  }

  /** Ativos analisados: cada Spot com o perpétuo de mesmo símbolo, se coletado. */
  function analysisAssets(): AnalysisAsset[] {
    if (!targets) return [];
    const perps = new Map(targets.usdm.map((t) => [t.symbol, t.instrumentId]));
    return targets.spot.map((t) => ({
      spotInstrumentId: t.instrumentId,
      usdmInstrumentId: perps.get(t.symbol) ?? null,
      symbol: t.symbol,
    }));
  }

  const allTargets = () => (targets ? [...targets.spot, ...targets.usdm] : []);

  const jobs: Record<JobName, () => Promise<void>> = {
    async 'catch-up'() {
      for (const market of ['SPOT', 'USDM'] as const) {
        const list = targets?.[market === 'SPOT' ? 'spot' : 'usdm'] ?? [];
        const source = sourceFor(market);
        if (!source || list.length === 0) continue;
        for (const interval of REQUIRED_INTERVALS) {
          await withIngestionRun(db, `candles:${market}:${interval}`, () =>
            perTarget(list, async (target) => {
              const r = await backfillCandles({
                db,
                source,
                target,
                interval,
                now: now(),
                retentionDays: retention.candles[interval],
                pageLimit: pageLimit(market),
              });
              return r.inserted;
            }),
          );
        }
      }
    },

    async 'gap-repair'() {
      await withIngestionRun(db, 'gaps:scan', async () => {
        let found = 0;
        for (const target of allTargets()) {
          for (const interval of REQUIRED_INTERVALS) {
            found += await scanCandleGaps({
              db,
              target,
              interval,
              now: now(),
              retentionDays: retention.candles[interval],
            });
          }
        }
        return { itemsWritten: found };
      });
      await withIngestionRun(db, 'gaps:repair', async () => {
        const result = await repairCandleGaps({
          db,
          sourceFor,
          instruments: byId,
          pageLimit: KLINE_LIMITS.usdmDefault,
        });
        return {
          itemsWritten: result.filled,
          partial: result.deferred > 0,
          details: { ...result },
        };
      });
    },

    async 'futures-metrics'() {
      if (!usdm || !targets || targets.usdm.length === 0) return;
      await withIngestionRun(db, 'futures:metrics', () =>
        perTarget(targets!.usdm, async (target) => {
          const r = await collectFuturesMetrics({
            db,
            usdm,
            instrumentId: target.instrumentId,
            symbol: target.symbol,
            now: now(),
            fundingBackfillDays: FUNDING_BACKFILL_DAYS,
          });
          if (r.lostRanges > 0)
            logger.warn('trecho de métricas perdido (fora dos 30 dias da Binance)', {
              symbol: target.symbol,
            });
          return r.funding + r.openInterest + r.globalAccount + r.topTraderPosition;
        }),
      );
    },

    async 'liquidation-flush'() {
      if (liquidations.pendingCount === 0) return;
      const written = await liquidations.flush();
      logger.debug('liquidações agregadas gravadas', { buckets: written });
    },

    async 'storage-check'() {
      const status = await checkStorage(db, config.storageLimitBytes);
      const context = {
        usedMb: Math.round(status.bytes / 1_048_576),
        limitMb: Math.round(status.limitBytes / 1_048_576),
        percent: Math.round(status.ratio * 100),
      };
      if (status.level === 'critical')
        logger.error('banco perto do limite do plano: revisar retenção ou plano', context);
      else if (status.level === 'warning')
        logger.warn('uso do banco acima de 70% do limite', context);
      else logger.info('uso do banco', context);
    },

    async retention() {
      await withIngestionRun(db, 'maintenance:retention', async () => {
        const result = await runRetention(db, retention, now());
        const analyses = await applyAnalysisRetention(db, now(), {
          runAuditDays: retention.auditDays,
        });
        const total = result.total + Object.values(analyses).reduce((a, b) => a + b, 0);
        return { itemsWritten: total, details: { ...result.deleted, ...analyses } };
      });
    },

    /**
     * Roda o ciclo devido de cada estratégia (fechamento de 1h, 4h ou 1d),
     * uma vez por gatilho e versão do motor. Ciclos perdidos enquanto o
     * worker estava parado não são recriados com dados de outro momento.
     */
    async analysis() {
      const assets = analysisAssets();
      if (assets.length === 0) return;
      for (const strategy of StrategySchema.options) {
        if (stopped) return;
        const triggerOpenTime = dueTriggerOpenTime(strategy, now());
        if (await cycleDone(db, strategy, triggerOpenTime)) continue;
        const result = await runAnalysisCycle(db, {
          strategy,
          triggerOpenTime,
          assets,
          onAssetError: (symbol, error) =>
            logger.error('falha ao analisar ativo', { strategy, symbol, err: error }),
        });
        logger.info('ciclo de análise concluído', {
          strategy,
          trigger: new Date(triggerOpenTime).toISOString(),
          total: result.total,
          withDirection: result.withDirection,
          withoutDirection: result.withoutDirection,
          failed: result.failed,
        });
      }
    },
  };

  async function runJob(name: JobName): Promise<void> {
    if (running.has(name)) {
      logger.warn('job anterior ainda em execução; ciclo pulado', { job: name });
      return;
    }
    running.add(name);
    try {
      await jobs[name]();
    } catch (error) {
      if (isFatalBinanceError(error)) {
        logger.error('Binance recusou o acesso deste local ou IP; não será contornado', {
          job: name,
          err: error,
        });
      } else {
        logger.error('job falhou', { job: name, err: error });
      }
    } finally {
      running.delete(name);
    }
  }

  function openStreams(market: Market, list: readonly CandleTarget[], extra: string[] = []) {
    const streams = [
      ...list.flatMap((t) => REQUIRED_INTERVALS.map((i) => klineStreamName(t.symbol, i))),
      ...extra,
    ];
    for (const chunk of chunkStreams(streams, STREAMS_PER_CONNECTION)) {
      let opened = false;
      const connection = createConnection({
        url: combinedStreamUrl(market, chunk),
        onStateChange: (state, detail) => {
          logger.info('websocket', {
            market,
            state,
            attempt: detail.attempt,
            ...(detail.reason ? { reason: detail.reason } : {}),
          });
          // Reconectou: o REST cobre o que passou enquanto estava desconectado.
          if (state === 'open' && opened) void runJob('catch-up');
          if (state === 'open') opened = true;
        },
        onMessage: (raw) => {
          const event = parseStreamMessage(raw);
          if (event.type === 'kline') {
            realtime[market](event).catch((error: unknown) =>
              logger.error('falha ao gravar candle do websocket', { market, err: error }),
            );
          } else if (event.type === 'liquidation') {
            liquidations.add(event);
          } else if (event.type === 'invalid') {
            logger.warn('mensagem de websocket inválida descartada', {
              market,
              reason: event.reason,
            });
          }
        },
      });
      connections.push(connection);
      connection.start();
    }
  }

  function every(ms: number, name: JobName) {
    timers.push(setInterval(() => void runJob(name), ms));
  }

  return {
    runJob,

    async start() {
      targets = await resolveTargets();
      if (!targets) {
        logger.warn(
          'nenhum ativo para coletar: sem universo ativo, sem INGESTION_SYMBOLS e Futures desligado',
        );
        return;
      }
      for (const t of allTargets()) {
        byId.set(t.instrumentId, t);
        byMarketSymbol.set(`${t.market}:${t.symbol}`, t.instrumentId);
      }
      logger.info('ingestão iniciando', {
        source: targets.source,
        spot: targets.spot.length,
        usdm: targets.usdm.length,
        futures: Boolean(usdm),
      });

      await ensureEngineConfig(db);
      every(SCHEDULE.catchUpMs, 'catch-up');
      every(SCHEDULE.gapRepairMs, 'gap-repair');
      every(SCHEDULE.liquidationFlushMs, 'liquidation-flush');
      every(SCHEDULE.storageCheckMs, 'storage-check');
      every(SCHEDULE.retentionMs, 'retention');
      if (usdm) every(SCHEDULE.futuresMetricsMs, 'futures-metrics');

      // Backfill inicial em segundo plano (pode levar minutos); não bloqueia o worker.
      // Os streams só abrem depois dele: o backfill usa o último candle gravado
      // como cursor, e um candle recente vindo do WebSocket faria pular o
      // histórico. Buracos curtos entre um e outro são achados pela varredura.
      const current = targets;
      void (async () => {
        await runJob('storage-check');
        await runJob('catch-up');
        if (stopped) return;
        openStreams('SPOT', current.spot);
        if (usdm && current.usdm.length > 0)
          openStreams('USDM', current.usdm, [ALL_LIQUIDATIONS_STREAM]);
        await runJob('gap-repair');
        if (usdm) await runJob('futures-metrics');
        // Análises só depois do backfill: antes disso tudo sairia STALE.
        if (stopped) return;
        every(SCHEDULE.analysisMs, 'analysis');
        await runJob('analysis');
        await runJob('retention');
      })();
    },

    async stop() {
      stopped = true;
      for (const t of timers) clearInterval(t);
      timers.length = 0;
      for (const c of connections) c.stop();
      connections.length = 0;
      try {
        await liquidations.flush();
      } catch (error) {
        logger.error('falha ao gravar liquidações pendentes no encerramento', { err: error });
      }
    },
  };
}
