import type { Context } from 'hono';
import { getConnInfo } from '@hono/node-server/conninfo';

/**
 * Cabeçalho interno com o IP já resolvido, repassado à biblioteca de login para o
 * limite de tentativas de senha. Qualquer cópia vinda do visitante é descartada.
 */
export const INTERNAL_CLIENT_IP_HEADER = 'x-cryptoradar-client-ip';

/**
 * IP do visitante. Com `trustedHeader` (ex.: x-real-ip, que o proxy da Railway
 * sobrescreve), lê esse cabeçalho; sem ele, o IP da conexão. Nunca confia em
 * x-forwarded-for por padrão, porque o visitante pode inventá-lo.
 * Retorna undefined quando não há como saber (ex.: testes sem socket).
 */
export function resolveClientIp(c: Context, trustedHeader?: string): string | undefined {
  if (trustedHeader) {
    const value = c.req.header(trustedHeader)?.split(',')[0]?.trim();
    return value ? value.slice(0, 64) : undefined;
  }
  try {
    return getConnInfo(c).remote.address;
  } catch {
    return undefined;
  }
}

/** Cópia da requisição com o IP resolvido no cabeçalho interno (e só ele). */
export function withClientIpHeader(request: Request, ip: string | undefined): Request {
  const headers = new Headers(request.headers);
  headers.delete(INTERNAL_CLIENT_IP_HEADER);
  if (ip) headers.set(INTERNAL_CLIENT_IP_HEADER, ip);
  return new Request(request, { headers });
}
