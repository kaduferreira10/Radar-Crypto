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
    expect(lines.filter((l) => l.msg === 'heartbeat')).toHaveLength(3);

    await worker.stop();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(lines.filter((l) => l.msg === 'heartbeat')).toHaveLength(3);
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
});
