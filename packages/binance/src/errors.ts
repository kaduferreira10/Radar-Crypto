/** Erro base de toda a integração com a Binance (somente dados públicos). */
export class BinanceError extends Error {
  /** Se a mesma requisição pode ser repetida automaticamente. */
  readonly retryable: boolean;

  constructor(message: string, retryable: boolean) {
    super(message);
    this.name = new.target.name;
    this.retryable = retryable;
  }
}

/** Resposta HTTP de erro com o código/mensagem que a Binance devolve no corpo. */
export class BinanceHttpError extends BinanceError {
  readonly status: number;
  readonly code: number | undefined;
  readonly path: string;

  constructor(path: string, status: number, code: number | undefined, detail: string | undefined) {
    const retryable = status >= 500;
    super(
      `Binance ${path} respondeu HTTP ${status}${code === undefined ? '' : ` (code ${code})`}${detail ? `: ${detail}` : ''}`,
      retryable,
    );
    this.status = status;
    this.code = code;
    this.path = path;
  }
}

/** HTTP 429: limite de requisições excedido. Deve-se respeitar Retry-After. */
export class BinanceRateLimitError extends BinanceError {
  readonly retryAfterMs: number;
  constructor(path: string, retryAfterMs: number) {
    super(
      `Binance ${path}: limite de requisições excedido (429); aguardar ${retryAfterMs} ms`,
      true,
    );
    this.retryAfterMs = retryAfterMs;
  }
}

/**
 * HTTP 418: IP banido temporariamente por insistir após 429. Nunca repetimos
 * automaticamente; todo o cliente fica pausado até o fim do Retry-After.
 */
export class BinanceIpBanError extends BinanceError {
  readonly retryAfterMs: number;
  constructor(path: string, retryAfterMs: number) {
    super(
      `Binance ${path}: IP banido temporariamente (418); pausado por ${retryAfterMs} ms`,
      false,
    );
    this.retryAfterMs = retryAfterMs;
  }
}

/** HTTP 451: serviço indisponível para a localização de onde a requisição saiu. */
export class BinanceRestrictedLocationError extends BinanceError {
  constructor(path: string) {
    super(`Binance ${path}: acesso bloqueado para esta localização (451)`, false);
  }
}

/** Falha de rede, timeout ou corpo que não é JSON. */
export class BinanceNetworkError extends BinanceError {
  constructor(path: string, cause: string) {
    super(`Binance ${path}: falha de rede (${cause})`, true);
  }
}

/**
 * A resposta não tem o formato esperado. Nunca é repetida: dado fora do formato
 * é descartado e registrado, jamais "corrigido" ou gravado.
 */
export class BinanceResponseValidationError extends BinanceError {
  readonly issues: readonly string[];
  constructor(context: string, issues: readonly string[]) {
    super(`Resposta inválida em ${context}: ${issues.slice(0, 5).join('; ')}`, false);
    this.issues = issues;
  }
}
