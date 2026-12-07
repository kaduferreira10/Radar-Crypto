export const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace'] as const;
export type LogLevel = (typeof LOG_LEVELS)[number];
export type LogContext = Record<string, unknown>;

export interface Logger {
  fatal(message: string, context?: LogContext): void;
  error(message: string, context?: LogContext): void;
  warn(message: string, context?: LogContext): void;
  info(message: string, context?: LogContext): void;
  debug(message: string, context?: LogContext): void;
  trace(message: string, context?: LogContext): void;
  child(bindings: LogContext): Logger;
}

export interface CreateLoggerOptions {
  level: LogLevel;
  bindings?: LogContext;
  /** Destino de cada linha JSON. Padrão: stdout. Injetável para testes. */
  write?: (line: string) => void;
  now?: () => Date;
}

const severity = (level: LogLevel): number => LOG_LEVELS.length - LOG_LEVELS.indexOf(level);

function serializeError(error: Error): LogContext {
  return { name: error.name, message: error.message, stack: error.stack };
}

/** Logger estruturado (uma linha JSON por evento), sem dependências externas. */
export function createLogger(options: CreateLoggerOptions): Logger {
  const write = options.write ?? ((line: string) => process.stdout.write(`${line}\n`));
  const now = options.now ?? (() => new Date());
  const bindings = options.bindings ?? {};
  const threshold = severity(options.level);

  const log = (level: LogLevel, message: string, context: LogContext = {}): void => {
    if (severity(level) < threshold) return;
    const entry: LogContext = { time: now().toISOString(), level, msg: message, ...bindings };
    for (const [key, value] of Object.entries(context)) {
      entry[key] = value instanceof Error ? serializeError(value) : value;
    }
    write(JSON.stringify(entry));
  };

  return {
    fatal: (message, context) => log('fatal', message, context),
    error: (message, context) => log('error', message, context),
    warn: (message, context) => log('warn', message, context),
    info: (message, context) => log('info', message, context),
    debug: (message, context) => log('debug', message, context),
    trace: (message, context) => log('trace', message, context),
    child: (childBindings) =>
      createLogger({ ...options, write, now, bindings: { ...bindings, ...childBindings } }),
  };
}
