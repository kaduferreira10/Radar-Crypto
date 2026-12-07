import { describe, expect, it } from 'vitest';
import { createLogger } from './logger.ts';

function capture(level: Parameters<typeof createLogger>[0]['level']) {
  const lines: Record<string, unknown>[] = [];
  const logger = createLogger({
    level,
    write: (line) => lines.push(JSON.parse(line) as Record<string, unknown>),
    now: () => new Date('2026-01-01T00:00:00.000Z'),
  });
  return { logger, lines };
}

describe('createLogger', () => {
  it('emite JSON estruturado com nível, mensagem e contexto', () => {
    const { logger, lines } = capture('info');
    logger.info('candle recebido', { symbol: 'BTCUSDT' });
    expect(lines).toEqual([
      {
        time: '2026-01-01T00:00:00.000Z',
        level: 'info',
        msg: 'candle recebido',
        symbol: 'BTCUSDT',
      },
    ]);
  });

  it('filtra mensagens abaixo do nível configurado', () => {
    const { logger, lines } = capture('warn');
    logger.info('ignorado');
    logger.debug('ignorado');
    logger.warn('mantido');
    logger.error('mantido');
    expect(lines.map((l) => l.level)).toEqual(['warn', 'error']);
  });

  it('child herda e acrescenta bindings', () => {
    const { logger, lines } = capture('info');
    logger.child({ service: 'worker' }).child({ market: 'SPOT' }).info('ok');
    expect(lines[0]).toMatchObject({ service: 'worker', market: 'SPOT', msg: 'ok' });
  });

  it('serializa erros com nome e mensagem', () => {
    const { logger, lines } = capture('info');
    logger.error('falha', { err: new RangeError('fora do intervalo') });
    expect(lines[0]?.err).toMatchObject({ name: 'RangeError', message: 'fora do intervalo' });
  });
});
