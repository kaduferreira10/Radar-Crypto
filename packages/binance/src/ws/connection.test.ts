import { describe, expect, it } from 'vitest';
import {
  createStreamConnection,
  reconnectDelay,
  type ConnectionState,
  type Timers,
  type WebSocketLike,
} from './connection.ts';

class FakeSocket implements WebSocketLike {
  listeners = new Map<string, ((event: never) => void)[]>();
  closed = false;
  addEventListener(type: string, listener: (event: never) => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }
  emit(type: string, event: unknown = {}) {
    for (const l of this.listeners.get(type) ?? []) l(event as never);
  }
  close() {
    this.closed = true;
  }
}

function fakeTimers() {
  let now = 0;
  let nextId = 0;
  const pending = new Map<number, { at: number; fn: () => void }>();
  const timers: Timers = {
    now: () => now,
    setTimeout: (fn, ms) => {
      pending.set(++nextId, { at: now + ms, fn });
      return nextId;
    },
    clearTimeout: (h) => {
      pending.delete(h as number);
    },
  };
  const advance = (ms: number) => {
    const target = now + ms;
    for (;;) {
      const due = [...pending.entries()]
        .filter(([, t]) => t.at <= target)
        .sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      pending.delete(due[0]);
      now = due[1].at;
      due[1].fn();
    }
    now = target;
  };
  return { timers, advance };
}

function setup(options: { staleAfterMs?: number; maxConnectionAgeMs?: number } = {}) {
  const sockets: FakeSocket[] = [];
  const messages: string[] = [];
  const states: ConnectionState[] = [];
  const { timers, advance } = fakeTimers();
  const conn = createStreamConnection({
    url: 'wss://example.invalid/stream?streams=x',
    onMessage: (m) => messages.push(m),
    onStateChange: (s) => states.push(s),
    createSocket: () => {
      const s = new FakeSocket();
      sockets.push(s);
      return s;
    },
    timers,
    random: () => 0,
    reconnect: { baseMs: 1000, maxMs: 8000 },
    ...options,
  });
  return { conn, sockets, messages, states, advance };
}

describe('reconnectDelay', () => {
  it('cresce exponencialmente com teto e piso', () => {
    const policy = { baseMs: 1000, maxMs: 10_000 };
    expect(reconnectDelay(0, policy, () => 0)).toBe(1000);
    expect(reconnectDelay(2, policy, () => 0.99)).toBe(3960);
    expect(reconnectDelay(20, policy, () => 0.99)).toBe(9900);
  });
});

describe('createStreamConnection', () => {
  it('repassa mensagens de texto e reconecta após queda', () => {
    const { conn, sockets, messages, states, advance } = setup();
    conn.start();
    sockets[0]!.emit('open');
    sockets[0]!.emit('message', { data: 'm1' });
    sockets[0]!.emit('message', { data: new Uint8Array() });
    expect(messages).toEqual(['m1']);

    sockets[0]!.emit('close', { code: 1006 });
    expect(conn.state).toBe('reconnecting');
    advance(1000);
    expect(sockets).toHaveLength(2);
    sockets[1]!.emit('open');
    expect(states.at(-1)).toBe('open');
  });

  it('ignora eventos de sockets antigos', () => {
    const { conn, sockets, messages, advance } = setup();
    conn.start();
    sockets[0]!.emit('error');
    advance(1000);
    sockets[0]!.emit('message', { data: 'velha' });
    sockets[0]!.emit('close', { code: 1000 });
    expect(messages).toEqual([]);
    expect(sockets).toHaveLength(2);
  });

  it('reconecta quando a conexão fica inativa e antes da idade máxima', () => {
    const { conn, sockets, advance } = setup({ staleAfterMs: 5000, maxConnectionAgeMs: 60_000 });
    conn.start();
    sockets[0]!.emit('open');
    advance(5000);
    expect(sockets[0]!.closed).toBe(true);
    advance(1000);
    sockets[1]!.emit('open');
    for (let i = 0; i < 20; i++) {
      advance(3000);
      sockets[1]!.emit('message', { data: 'x' });
    }
    expect(sockets[1]!.closed).toBe(true);
  });

  it('stop encerra e não reconecta', () => {
    const { conn, sockets, advance } = setup();
    conn.start();
    sockets[0]!.emit('open');
    conn.stop();
    expect(sockets[0]!.closed).toBe(true);
    advance(100_000);
    expect(sockets).toHaveLength(1);
    expect(conn.state).toBe('stopped');
  });

  it('falha ao criar o socket agenda nova tentativa', () => {
    let calls = 0;
    const { timers, advance } = fakeTimers();
    const conn = createStreamConnection({
      url: 'wss://example.invalid',
      onMessage: () => undefined,
      createSocket: () => {
        calls++;
        throw new Error('indisponível');
      },
      timers,
      random: () => 0,
    });
    conn.start();
    advance(1000);
    expect(calls).toBe(2);
    conn.stop();
  });
});
