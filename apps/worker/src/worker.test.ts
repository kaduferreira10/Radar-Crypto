import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DatabaseHealth } from '@cryptoradar/db';
import { createLogger } from '@cryptoradar/logger';
import { createWorker, WorkerStartupError } from './worker.ts';

const up: DatabaseHealth = { status: 'up', latencyMs: 1 };
const down: DatabaseHealth = { status: 'down', latencyMs: 1, error: 'Error' };

function setup(checkDatabase: () => Promise<DatabaseHealth>) {
  const lines: Record<string, unknown>[] = [];
  const logger = createLogger({
    level: 'info',
    write: (line) => lines.push(JSON.parse(line) as Record<string, unknown>),
  });
  const worker = createWorker({ logger, checkDatabase, heartbeatIntervalMs: 1_000 });
  return { worker, lines };
}

describe('worker', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('inicia quando o banco está disponível', async () => {
    const { worker } = setup(async () => up);
    await worker.start();
    expect(worker.state).toBe('running');
    await worker.stop();
  });

  it('não inicia com o banco indisponível (fail fast)', async () => {
    const { worker } = setup(async () => down);
    await expect(worker.start()).rejects.toBeInstanceOf(WorkerStartupError);
    expect(worker.state).toBe('idle');
  });

  it('emite heartbeat periódico e para ao encerrar', async () => {
    const check = vi.fn(async () => up);
    const { worker, lines } = setup(check);
    await worker.start();
    await vi.advanceTimersByTimeAsync(3_000);
    // Um imediato ao iniciar + um por segundo.
    expect(lines.filter((l) => l.msg === 'heartbeat')).toHaveLength(4);

    await worker.stop();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(lines.filter((l) => l.msg === 'heartbeat')).toHaveLength(4);
    expect(worker.state).toBe('stopped');
  });

  it('registra heartbeat como erro quando o banco cai', async () => {
    const check = vi.fn<() => Promise<DatabaseHealth>>().mockResolvedValueOnce(up);
    check.mockResolvedValue(down);
    const { worker, lines } = setup(check);
    await worker.start();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(lines.find((l) => l.msg === 'heartbeat')).toMatchObject({ level: 'error' });
    await worker.stop();
  });

  it('não permite reiniciar um worker encerrado', async () => {
    const { worker } = setup(async () => up);
    await worker.start();
    await worker.stop();
    await expect(worker.start()).rejects.toThrow(/stopped/);
  });

  it('inicia e encerra a ingestão junto com o worker e grava heartbeat no banco', async () => {
    const calls: string[] = [];
    const logger = createLogger({ level: 'fatal', write: () => {} });
    const worker = createWorker({
      logger,
      checkDatabase: async () => up,
      heartbeatIntervalMs: 1_000,
      ingestion: {
        start: async () => void calls.push('start'),
        stop: async () => void calls.push('stop'),
      },
      recordHeartbeat: async () => void calls.push('beat'),
    });
    await worker.start();
    await vi.advanceTimersByTimeAsync(1_000);
    await worker.stop();
    expect(calls).toEqual(['start', 'beat', 'beat', 'stop']);
  });

  it('não marca como iniciado se a ingestão falhar ao iniciar', async () => {
    const logger = createLogger({ level: 'fatal', write: () => {} });
    const worker = createWorker({
      logger,
      checkDatabase: async () => up,
      heartbeatIntervalMs: 1_000,
      ingestion: {
        start: async () => {
          throw new Error('falhou');
        },
        stop: async () => {},
      },
    });
    await expect(worker.start()).rejects.toThrow('falhou');
    expect(worker.state).toBe('idle');
  });
});
