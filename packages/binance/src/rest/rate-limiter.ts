export interface Clock {
  now(): number;
  sleep(ms: number): Promise<void>;
}

export const systemClock: Clock = {
  now: () => Date.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

export interface WindowLimiterOptions {
  /** Limite publicado pela Binance para a janela. */
  limit: number;
  windowMs: number;
  /**
   * Fração do limite que nos permitimos usar (padrão 0.5). Deixa folga para
   * outras instâncias, para o relógio da Binance e para a contagem por IP.
   */
  safetyRatio?: number;
  clock?: Clock;
}

/**
 * Limitador por janela fixa alinhada ao relógio (ex.: minuto cheio), com custo
 * por requisição (peso). Também aceita o peso efetivamente usado informado
 * pela Binance (cabeçalho X-MBX-USED-WEIGHT-*) e pausas por Retry-After.
 */
export interface WindowLimiter {
  acquire(cost: number): Promise<void>;
  /** Sincroniza com o uso informado pelo servidor (nunca reduz a contagem). */
  observeUsed(used: number): void;
  /** Bloqueia toda aquisição até o instante informado (epoch ms). */
  pauseUntil(epochMs: number): void;
  setLimit(limit: number): void;
  readonly budget: number;
  readonly pausedUntil: number;
}

export function createWindowLimiter(options: WindowLimiterOptions): WindowLimiter {
  const clock = options.clock ?? systemClock;
  const safetyRatio = options.safetyRatio ?? 0.5;
  if (!(safetyRatio > 0 && safetyRatio <= 1))
    throw new RangeError('safetyRatio deve estar em (0, 1]');
  if (!(options.windowMs > 0)) throw new RangeError('windowMs deve ser positivo');

  let limit = options.limit;
  let windowStart = -1;
  let used = 0;
  let pausedUntil = 0;
  // Fila simples: aquisições são servidas em ordem, uma de cada vez.
  let tail: Promise<void> = Promise.resolve();

  const budgetOf = () => Math.max(1, Math.floor(limit * safetyRatio));

  const roll = () => {
    const start = Math.floor(clock.now() / options.windowMs) * options.windowMs;
    if (start !== windowStart) {
      windowStart = start;
      used = 0;
    }
  };

  const acquireNow = async (cost: number) => {
    for (;;) {
      const now = clock.now();
      if (now < pausedUntil) {
        await clock.sleep(pausedUntil - now);
        continue;
      }
      roll();
      if (used + cost <= budgetOf() || (used === 0 && cost > budgetOf())) {
        // Um custo maior que o orçamento só passa sozinho numa janela vazia.
        used += cost;
        return;
      }
      await clock.sleep(windowStart + options.windowMs - now);
    }
  };

  return {
    acquire(cost) {
      if (!Number.isInteger(cost) || cost < 0) {
        return Promise.reject(new RangeError('custo deve ser inteiro não negativo'));
      }
      const run = tail.then(() => acquireNow(cost));
      tail = run.catch(() => undefined);
      return run;
    },
    observeUsed(serverUsed) {
      if (!Number.isFinite(serverUsed) || serverUsed < 0) return;
      roll();
      used = Math.max(used, serverUsed);
    },
    pauseUntil(epochMs) {
      pausedUntil = Math.max(pausedUntil, epochMs);
    },
    setLimit(newLimit) {
      if (!(newLimit > 0)) throw new RangeError('limite deve ser positivo');
      limit = newLimit;
    },
    get budget() {
      return budgetOf();
    },
    get pausedUntil() {
      return pausedUntil;
    },
  };
}

/**
 * Lê o limite REQUEST_WEIGHT por minuto de `exchangeInfo.rateLimits`.
 * Devolve undefined quando não houver exatamente essa entrada.
 */
export function requestWeightPerMinute(
  rateLimits: readonly {
    rateLimitType: string;
    interval: string;
    intervalNum: number;
    limit: number;
  }[],
): number | undefined {
  const entry = rateLimits.find(
    (r) => r.rateLimitType === 'REQUEST_WEIGHT' && r.interval === 'MINUTE' && r.intervalNum === 1,
  );
  return entry?.limit;
}
