import type { DatabaseHealth } from '@cryptoradar/db';
import type { Logger } from '@cryptoradar/logger';

export interface WorkerDependencies {
  logger: Logger;
  checkDatabase: () => Promise<DatabaseHealth>;
  heartbeatIntervalMs: number;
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
 * Ciclo de vida do worker. Na Fase 1A apenas valida o banco e emite heartbeat;
 * a ingestão da Binance será registrada aqui na Fase 1B.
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

      state = 'running';
      deps.logger.info('worker iniciado', { databaseLatencyMs: database.latencyMs });

      heartbeat = setInterval(() => {
        void deps.checkDatabase().then((health) => {
          const log = health.status === 'up' ? deps.logger.info : deps.logger.error;
          log('heartbeat', { database: health });
        });
      }, deps.heartbeatIntervalMs);
    },

    async stop() {
      if (state === 'stopped') return;
      clearInterval(heartbeat);
      heartbeat = undefined;
      state = 'stopped';
      deps.logger.info('worker encerrado');
    },
  };
}
