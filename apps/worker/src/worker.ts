import type { DatabaseHealth } from '@cryptoradar/db';
import type { Logger } from '@cryptoradar/logger';

export interface WorkerDependencies {
  logger: Logger;
  checkDatabase: () => Promise<DatabaseHealth>;
  heartbeatIntervalMs: number;
  /** Ingestão da Binance (Fase 1C). Opcional: sem ela o worker só faz heartbeat. */
  ingestion?: { start(): Promise<void>; stop(): Promise<void> };
  /** Grava o heartbeat no banco (tabela worker_heartbeat). */
  recordHeartbeat?: () => Promise<void>;
}

export type WorkerState = 'idle' | 'running' | 'stopped';

export interface Worker {
  readonly state: WorkerState;
  start(): Promise<void>;
  stop(): Promise<void>;
}

export class WorkerStartupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WorkerStartupError';
  }
}

/**
 * Ciclo de vida do worker: valida o banco (fail fast), inicia a ingestão e
 * emite heartbeat periódico (log e, se configurado, no banco).
 */
export function createWorker(deps: WorkerDependencies): Worker {
  let state: WorkerState = 'idle';
  let heartbeat: NodeJS.Timeout | undefined;

  return {
    get state() {
      return state;
    },

    async start() {
      if (state !== 'idle')
        throw new WorkerStartupError(`Worker não pode iniciar no estado ${state}`);

      const database = await deps.checkDatabase();
      if (database.status === 'down') {
        throw new WorkerStartupError(`Banco de dados indisponível (${database.error})`);
      }

      await deps.ingestion?.start();
      state = 'running';
      deps.logger.info('worker iniciado', { databaseLatencyMs: database.latencyMs });

      const beat = async () => {
        const health = await deps.checkDatabase();
        const log = health.status === 'up' ? deps.logger.info : deps.logger.error;
        log('heartbeat', { database: health });
        if (health.status === 'up' && deps.recordHeartbeat) {
          await deps
            .recordHeartbeat()
            .catch((error: unknown) =>
              deps.logger.error('falha ao gravar heartbeat', { err: error }),
            );
        }
      };
      void beat();
      heartbeat = setInterval(() => void beat(), deps.heartbeatIntervalMs);
    },

    async stop() {
      if (state === 'stopped') return;
      clearInterval(heartbeat);
      heartbeat = undefined;
      await deps.ingestion?.stop();
      state = 'stopped';
      deps.logger.info('worker encerrado');
    },
  };
}
