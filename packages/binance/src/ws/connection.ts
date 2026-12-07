/**
 * Conexão de stream com reconexão automática. O WebSocket é injetado para
 * permitir testes sem rede; em produção use o WebSocket global do Node 22.
 */

export interface WebSocketLike {
  addEventListener(type: 'open', listener: () => void): void;
  addEventListener(type: 'message', listener: (event: { data: unknown }) => void): void;
  addEventListener(type: 'close', listener: (event: { code: number }) => void): void;
  addEventListener(type: 'error', listener: () => void): void;
  close(code?: number): void;
}

export type WebSocketFactory = (url: string) => WebSocketLike;

/** Usa o WebSocket global do Node (estável desde o Node 22). */
export const globalWebSocketFactory: WebSocketFactory = (url) => {
  const Ctor = (globalThis as { WebSocket?: new (url: string) => WebSocketLike }).WebSocket;
  if (!Ctor) throw new Error('WebSocket global indisponível neste runtime');
  return new Ctor(url);
};

export interface Timers {
  now(): number;
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

export const systemTimers: Timers = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

export interface ReconnectPolicy {
  baseMs: number;
  maxMs: number;
}

export const DEFAULT_RECONNECT: ReconnectPolicy = { baseMs: 1_000, maxMs: 60_000 };

/** Backoff exponencial com jitter total ("full jitter"). */
export function reconnectDelay(
  attempt: number,
  policy: ReconnectPolicy,
  random: () => number,
): number {
  const ceiling = Math.min(policy.maxMs, policy.baseMs * 2 ** Math.max(0, attempt));
  return Math.max(policy.baseMs, Math.floor(random() * ceiling));
}

export type ConnectionState = 'connecting' | 'open' | 'reconnecting' | 'stopped';

export interface StreamConnectionOptions {
  url: string;
  onMessage(raw: string): void;
  onStateChange?(state: ConnectionState, detail: { attempt: number; reason?: string }): void;
  createSocket?: WebSocketFactory;
  timers?: Timers;
  random?: () => number;
  reconnect?: ReconnectPolicy;
  /**
   * Reconecta proativamente antes do limite de vida da conexão imposto pela
   * Binance (24 h). Padrão: 23 h.
   */
  maxConnectionAgeMs?: number;
  /** Sem nenhuma mensagem por esse tempo, a conexão é considerada morta. */
  staleAfterMs?: number;
}

export interface StreamConnection {
  start(): void;
  stop(): void;
  readonly state: ConnectionState;
}

export function createStreamConnection(options: StreamConnectionOptions): StreamConnection {
  const timers = options.timers ?? systemTimers;
  const createSocket = options.createSocket ?? globalWebSocketFactory;
  const random = options.random ?? Math.random;
  const policy = options.reconnect ?? DEFAULT_RECONNECT;
  const maxAge = options.maxConnectionAgeMs ?? 23 * 60 * 60_000;
  const staleAfter = options.staleAfterMs ?? 90_000;

  let state: ConnectionState = 'stopped';
  let socket: WebSocketLike | undefined;
  let attempt = 0;
  let generation = 0;
  let reconnectTimer: unknown;
  let ageTimer: unknown;
  let staleTimer: unknown;

  const setState = (next: ConnectionState, reason?: string) => {
    state = next;
    options.onStateChange?.(next, { attempt, ...(reason ? { reason } : {}) });
  };

  const clearTimers = () => {
    for (const handle of [reconnectTimer, ageTimer, staleTimer]) {
      if (handle !== undefined) timers.clearTimeout(handle);
    }
    reconnectTimer = ageTimer = staleTimer = undefined;
  };

  const armStale = (gen: number) => {
    if (staleTimer !== undefined) timers.clearTimeout(staleTimer);
    staleTimer = timers.setTimeout(() => {
      if (gen === generation) recycle('sem mensagens (conexão inativa)');
    }, staleAfter);
  };

  const recycle = (reason: string) => {
    if (state === 'stopped') return;
    generation++;
    clearTimers();
    const old = socket;
    socket = undefined;
    try {
      old?.close();
    } catch {
      // socket já fechado
    }
    setState('reconnecting', reason);
    const delay = reconnectDelay(attempt, policy, random);
    attempt++;
    reconnectTimer = timers.setTimeout(connect, delay);
  };

  const connect = () => {
    if (state === 'stopped') return;
    const gen = ++generation;
    setState(attempt === 0 ? 'connecting' : 'reconnecting');
    let ws: WebSocketLike;
    try {
      ws = createSocket(options.url);
    } catch (error) {
      recycle(error instanceof Error ? error.message : 'falha ao criar socket');
      return;
    }
    socket = ws;
    ws.addEventListener('open', () => {
      if (gen !== generation) return;
      attempt = 0;
      setState('open');
      ageTimer = timers.setTimeout(() => {
        if (gen === generation) recycle('reconexão preventiva (idade máxima)');
      }, maxAge);
      armStale(gen);
    });
    ws.addEventListener('message', (event) => {
      if (gen !== generation) return;
      armStale(gen);
      if (typeof event.data === 'string') options.onMessage(event.data);
    });
    ws.addEventListener('close', (event) => {
      if (gen === generation) recycle(`fechada (código ${event.code})`);
    });
    ws.addEventListener('error', () => {
      if (gen === generation) recycle('erro no socket');
    });
  };

  return {
    start() {
      if (state !== 'stopped') return;
      attempt = 0;
      state = 'connecting';
      connect();
    },
    stop() {
      if (state === 'stopped') return;
      generation++;
      clearTimers();
      const old = socket;
      socket = undefined;
      setState('stopped');
      try {
        old?.close(1000);
      } catch {
        // ignorado
      }
    },
    get state() {
      return state;
    },
  };
}
