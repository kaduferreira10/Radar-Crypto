import {
  ALL_LIQUIDATIONS_STREAM,
  BinanceError,
  BinanceIpBanError,
  BinanceRestrictedLocationError,
  chunkStreams,
  combinedStreamUrl,
  createStreamConnection,
  isHaltTruncated,
  KLINE_LIMITS,
  klineStreamName,
  parseStreamMessage,
  type SpotMarketClient,
  type StreamConnection,
  type StreamConnectionOptions,
  type UniverseCriteria,
  type UniverseSanityLimits,
  type UniverseSegment,
  type UsdmMarketClient,
  DEFAULT_STOCK_UNIVERSE_CRITERIA,
  DEFAULT_UNIVERSE_CRITERIA,
} from '@cryptoradar/binance';
import { lastUniverseRefreshAt, REQUIRED_INTERVALS, type Market } from '@cryptoradar/core';
import type { PrismaClient } from '@cryptoradar/db';
import {
  activeUniverse,
  backfillCandles,
  checkStorage,
  collectFuturesMetrics,
  createLiquidationAggregator,
  createRealtimeCandleHandler,
  DEFAULT_RETENTION,
  refreshUniverse,
  repairCandleGaps,
  runRetention,
  scanCandleGaps,
  syncInstruments,
  UniverseChangeRejectedError,
  withIngestionRun,
  type UniversePair,
  type CandleSource,
  type CandleTarget,
  type RetentionPolicy,
} from '@cryptoradar/ingestion';
import type { Logger } from '@cryptoradar/logger';
import {
  applyAnalysisRetention,
  assetsWithoutAnalysis,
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
  /** Verifica se a seleção semanal do universo está devida (segundas, 00:30 UTC). */
  universeCheckMs: 5 * MINUTE,
  /** Espera entre tentativas de seleção que falharam (ou sem universo ainda). */
  universeRetryMs: 30 * MINUTE,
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
  /** Critérios e travas da seleção; padrão: os documentados em docs/universe.md. */
  universeCriteria?: UniverseCriteria;
  universeLimits?: UniverseSanityLimits;
  /** Seção "Ações tokenizadas" (proposta 0008). */
  stockUniverseCriteria?: UniverseCriteria;
  stockUniverseLimits?: UniverseSanityLimits;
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
  /**
   * Executa um job imediatamente (testes e operação manual). Com `wait`, se o
   * job já estiver rodando, espera terminar e roda de novo em vez de pular.
   */
  runJob(name: JobName, options?: { wait?: boolean }): Promise<void>;
}

export type JobName =
  | 'catch-up'
  | 'gap-repair'
  | 'futures-metrics'
  | 'liquidation-flush'
  | 'storage-check'
  | 'retention'
  | 'analysis'
  | 'universe-refresh';

interface Targets {
  source: 'universe' | 'override';
  /** Quando a seleção vigente foi gravada (null em INGESTION_SYMBOLS). */
  selectedAt: number | null;
  /** Instrumentos por mercado, na ordem do ranking. */
  spot: CandleTarget[];
  usdm: CandleTarget[];
  /** Símbolo Spot → símbolo do perpétuo associado (só quem tem). */
  perpetualOf: ReadonlyMap<string, string>;
}

function targetsFromPairs(pairs: readonly UniversePair[], selectedAt: number): Targets {
  return {
    source: 'universe',
    selectedAt,
    spot: pairs.map((p) => ({ instrumentId: p.spot.id, symbol: p.spot.symbol, market: 'SPOT' })),
    usdm: pairs.flatMap((p) =>
      p.usdm ? [{ instrumentId: p.usdm.id, symbol: p.usdm.symbol, market: 'USDM' as const }] : [],
    ),
    perpetualOf: new Map(pairs.flatMap((p) => (p.usdm ? [[p.spot.symbol, p.usdm.symbol]] : []))),
  };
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
  /**
   * Todos os instrumentos já acompanhados nesta execução, inclusive os que saíram
   * do universo: as lacunas abertas deles continuam sendo reparadas.
   */
  const byId = new Map<number, CandleTarget>();
  /** Só os instrumentos atuais: mensagens de WebSocket de quem saiu são ignoradas. */
  const byMarketSymbol = new Map<string, number>();
  /** Pares Spot já com histórico em dia, liberados para análise. */
  const analysisReady = new Set<number>();
  const connections: StreamConnection[] = [];
  const timers: NodeJS.Timeout[] = [];
  const running = new Map<JobName, Promise<void>>();
  let stopped = false;
  let analysisScheduled = false;
  /** Trocas de universo rodam uma de cada vez, na ordem. */
  let activation: Promise<void> = Promise.resolve();
  /** Última tentativa de seleção: quando, para qual agenda e se pode repetir. */
  const lastAttempt: Partial<
    Record<UniverseSegment, { at: number; scheduledAt: number; retry: boolean }>
  > = {};
  /** Seleção vigente de cada seção (criptomoedas e ações tokenizadas). */
  const segments: Partial<Record<UniverseSegment, { pairs: UniversePair[]; selectedAt: number }>> =
    {};
  const SEGMENTS: readonly UniverseSegment[] = ['CRYPTO', 'TOKENIZED_STOCK'];

  /** Lista coletada: criptomoedas e depois ações, cada uma na ordem do ranking. */
  function combinedTargets(): Targets | undefined {
    const present = SEGMENTS.flatMap((seg) => (segments[seg] ? [segments[seg]] : []));
    if (present.length === 0) return undefined;
    return targetsFromPairs(
      present.flatMap((p) => p.pairs),
      Math.min(...present.map((p) => p.selectedAt)),
    );
  }

  const instrumentIdFor = (market: Market, symbol: string) =>
    byMarketSymbol.get(`${market}:${symbol}`);
  // Velas cortadas por parada de negociação são aceitas (proposta 0009, E1),
  // mas ficam registradas no log.
  const withHaltLog = (market: Market, source: CandleSource): CandleSource => ({
    async klines(request) {
      const page = await source.klines(request);
      for (const k of page) {
        if (isHaltTruncated(k, request.interval)) {
          logger.warn('vela cortada por parada de negociação', {
            market,
            symbol: request.symbol,
            interval: request.interval,
            openTime: new Date(k.openTime).toISOString(),
            closeTime: new Date(k.closeTime).toISOString(),
          });
        }
      }
      return page;
    },
  });
  const spotSource = withHaltLog('SPOT', deps.spot);
  const usdmSource = usdm ? withHaltLog('USDM', usdm) : undefined;
  const sourceFor = (market: Market): CandleSource | undefined =>
    market === 'SPOT' ? spotSource : usdmSource;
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

  /** Universo vigente no banco ou INGESTION_SYMBOLS (desenvolvimento). */
  async function resolveTargets(): Promise<Targets | undefined> {
    // Usa os instrumentos já gravados: iniciar não depende da Binance responder.
    // Status e filtros são atualizados na próxima seleção semanal.
    for (const segment of SEGMENTS) {
      const active = await activeUniverse(db, segment);
      if (active) {
        segments[segment] = {
          pairs: active.members.map((m) => ({ spot: m.spot, usdm: usdm ? m.usdm : null })),
          selectedAt: active.createdAt,
        };
      }
    }
    const fromUniverse = combinedTargets();
    if (fromUniverse) return fromUniverse;
    if (config.symbolsOverride && config.symbolsOverride.length > 0) {
      const usdmTargets = await sync('USDM', config.symbolsOverride);
      return {
        source: 'override',
        selectedAt: null,
        spot: await sync('SPOT', config.symbolsOverride),
        usdm: usdmTargets,
        perpetualOf: new Map(usdmTargets.map((t) => [t.symbol, t.symbol])),
      };
    }
    return undefined;
  }

  /** Seleção de uma seção, se devida. Retorna true quando gravou uma seleção nova. */
  async function refreshSegment(segment: UniverseSegment): Promise<boolean> {
    const t = now();
    const scheduledAt = lastUniverseRefreshAt(t);
    const currentSegment = segments[segment];
    const attempt = lastAttempt[segment];
    if (currentSegment) {
      if (currentSegment.selectedAt >= scheduledAt) return false;
      if (attempt?.scheduledAt === scheduledAt) {
        if (!attempt.retry || t - attempt.at < SCHEDULE.universeRetryMs) return false;
      }
    } else if (attempt && t - attempt.at < SCHEDULE.universeRetryMs) {
      return false;
    }
    const record = { at: t, scheduledAt, retry: true };
    lastAttempt[segment] = record;
    logger.info(currentSegment ? 'atualização semanal do universo' : 'selecionando o universo', {
      segment,
      current: currentSegment?.pairs.length ?? 0,
    });
    const criteria =
      segment === 'CRYPTO'
        ? (config.universeCriteria ?? DEFAULT_UNIVERSE_CRITERIA)
        : (config.stockUniverseCriteria ?? DEFAULT_STOCK_UNIVERSE_CRITERIA);
    const limits = segment === 'CRYPTO' ? config.universeLimits : config.stockUniverseLimits;
    let result;
    try {
      result = await refreshUniverse({
        db,
        spot: deps.spot,
        usdm,
        now: t,
        criteria,
        ...(limits ? { limits } : {}),
      });
    } catch (error) {
      if (error instanceof UniverseChangeRejectedError) {
        // Recusa pelas travas: repetir na mesma semana daria o mesmo resultado.
        // Sem seleção ainda, tenta de novo mais tarde (os dados mudam).
        record.retry = !currentSegment;
        logger.error('nova seleção recusada; a lista atual continua valendo', {
          segment,
          reason: error.message,
        });
        return false;
      }
      throw error;
    }
    logger.info('universo selecionado e registrado', {
      segment,
      snapshotId: result.snapshotId,
      method: result.method,
      members: result.pairs.length,
      added: result.changes.added,
      removed: result.changes.removed.map((r) => r.spotSymbol),
    });
    segments[segment] = { pairs: result.pairs, selectedAt: now() };
    return true;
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

  /** Ativos analisados: cada Spot já em dia, com o perpétuo associado, se coletado. */
  function analysisAssets(): AnalysisAsset[] {
    if (!targets) return [];
    const perps = new Map(targets.usdm.map((t) => [t.symbol, t.instrumentId]));
    return targets.spot
      .filter((t) => analysisReady.has(t.instrumentId))
      .map((t) => {
        const perpetual = targets!.perpetualOf.get(t.symbol);
        return {
          spotInstrumentId: t.instrumentId,
          usdmInstrumentId: (perpetual === undefined ? undefined : perps.get(perpetual)) ?? null,
          symbol: t.symbol,
        };
      });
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
      if (byId.size === 0) return;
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
        // Só quem ainda não tem análise deste gatilho: moedas que entraram no
        // universo depois do ciclo são analisadas na hora, sem esperar o próximo.
        const pending = await assetsWithoutAnalysis(db, strategy, triggerOpenTime, assets);
        if (pending.length === 0) continue;
        const result = await runAnalysisCycle(db, {
          strategy,
          triggerOpenTime,
          assets: pending,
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

    /**
     * Para cada seção (criptomoedas e ações tokenizadas): seleciona quando ainda
     * não há seleção (com novas tentativas) e toda segunda às 00:30 UTC. Uma
     * seleção recusada ou com falha nunca derruba a vigente, e a falha de uma
     * seção não impede a outra.
     */
    async 'universe-refresh'() {
      await activation;
      if (stopped || targets?.source === 'override') return;
      let changed = false;
      const failures: unknown[] = [];
      for (const segment of SEGMENTS) {
        if (stopped) return;
        try {
          if (await refreshSegment(segment)) changed = true;
        } catch (error) {
          if (isFatalBinanceError(error)) throw error;
          failures.push(error);
          logger.error('falha ao selecionar; nova tentativa mais tarde', { segment, err: error });
        }
      }
      if (changed) await switchTo(combinedTargets()!);
      if (failures.length > 0 && !changed) throw failures[0];
    },
  };

  /**
   * Executa um job registrando falhas no log. Se o mesmo job já estiver rodando,
   * o disparo é pulado; com `wait`, espera terminar e roda de novo (usado na
   * troca de universo, que precisa de um ciclo completo com a lista nova).
   */
  async function runJob(name: JobName, options: { wait?: boolean } = {}): Promise<void> {
    const current = running.get(name);
    if (current) {
      if (!options.wait) {
        logger.warn('job anterior ainda em execução; ciclo pulado', { job: name });
        return;
      }
      await current;
      return runJob(name, options);
    }
    const execution = executeJob(name);
    running.set(name, execution);
    try {
      await execution;
    } finally {
      running.delete(name);
    }
  }

  async function executeJob(name: JobName): Promise<void> {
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

  function closeStreams() {
    for (const c of connections) c.stop();
    connections.length = 0;
  }

  function openAllStreams(current: Targets) {
    openStreams('SPOT', current.spot);
    if (usdm && current.usdm.length > 0)
      openStreams('USDM', current.usdm, [ALL_LIQUIDATIONS_STREAM]);
  }

  /**
   * Passa a coletar a lista `next` sem parar a coleta da lista atual:
   * 1. registra os instrumentos novos e troca a lista dos jobs REST;
   * 2. faz o backfill (moedas que ficaram só completam o que falta);
   * 3. só então troca os WebSockets (o backfill usa o último candle gravado como
   *    cursor; um candle recente do WebSocket antes dele faria pular o histórico).
   *    Os segundos entre fechar e reabrir são cobertos pelo REST e pela varredura;
   * 4. libera as moedas novas para análise e roda o ciclo devido para elas.
   */
  async function activate(next: Targets): Promise<void> {
    const previous = targets;
    for (const t of [...next.spot, ...next.usdm]) {
      byId.set(t.instrumentId, t);
      byMarketSymbol.set(`${t.market}:${t.symbol}`, t.instrumentId);
    }
    const nextSpot = new Set(next.spot.map((t) => t.instrumentId));
    for (const id of analysisReady) if (!nextSpot.has(id)) analysisReady.delete(id);
    targets = next;
    logger.info('ingestão com nova lista', {
      source: next.source,
      spot: next.spot.length,
      usdm: next.usdm.length,
      futures: Boolean(usdm),
    });

    await runJob('catch-up', { wait: true });
    if (stopped || targets !== next) return;
    closeStreams();
    if (previous) {
      const current = new Set([...next.spot, ...next.usdm].map((t) => `${t.market}:${t.symbol}`));
      for (const key of [...byMarketSymbol.keys()])
        if (!current.has(key)) byMarketSymbol.delete(key);
    }
    openAllStreams(next);
    for (const id of nextSpot) analysisReady.add(id);

    await runJob('gap-repair', { wait: true });
    if (usdm) await runJob('futures-metrics', { wait: true });
    if (stopped) return;
    if (!analysisScheduled) {
      analysisScheduled = true;
      every(SCHEDULE.analysisMs, 'analysis');
    }
    await runJob('analysis', { wait: true });
  }

  function switchTo(next: Targets): Promise<void> {
    activation = activation.then(() => activate(next));
    return activation;
  }

  return {
    runJob,

    async start() {
      await ensureEngineConfig(db);
      const initial = await resolveTargets();
      every(SCHEDULE.catchUpMs, 'catch-up');
      every(SCHEDULE.gapRepairMs, 'gap-repair');
      every(SCHEDULE.liquidationFlushMs, 'liquidation-flush');
      every(SCHEDULE.storageCheckMs, 'storage-check');
      every(SCHEDULE.retentionMs, 'retention');
      if (usdm) every(SCHEDULE.futuresMetricsMs, 'futures-metrics');
      if (initial?.source !== 'override') every(SCHEDULE.universeCheckMs, 'universe-refresh');

      // Tudo em segundo plano (o backfill pode levar minutos); não bloqueia o worker.
      void (async () => {
        await runJob('storage-check');
        if (initial) {
          await switchTo(initial);
        } else {
          logger.warn('nenhum universo vigente: selecionando moedas pelo Spot', {
            futures: Boolean(usdm),
          });
        }
        // Seleção inicial (sem universo) ou atualização semanal atrasada.
        if (initial?.source !== 'override') await runJob('universe-refresh', { wait: true });
        if (stopped) return;
        await runJob('retention');
      })();
    },

    async stop() {
      stopped = true;
      for (const t of timers) clearInterval(t);
      timers.length = 0;
      closeStreams();
      try {
        await liquidations.flush();
      } catch (error) {
        logger.error('falha ao gravar liquidações pendentes no encerramento', { err: error });
      }
    },
  };
}
