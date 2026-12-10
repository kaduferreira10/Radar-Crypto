import { BRAND } from '@cryptoradar/core';
import { betterAuth } from 'better-auth/minimal';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import type { PrismaClient } from '@cryptoradar/db';
import { INTERNAL_CLIENT_IP_HEADER } from '../http/client-ip.ts';

export interface AuthOptions {
  db: PrismaClient;
  /** BETTER_AUTH_SECRET: assina cookies e tokens. Só no servidor. */
  secret: string;
  /** BETTER_AUTH_URL: endereço público da API. */
  baseURL: string;
  /** Origens do site autorizadas a usar o login (as mesmas do CORS). */
  trustedOrigins: readonly string[];
  production: boolean;
}

/** Prefixo das rotas da biblioteca de login. */
export const AUTH_BASE_PATH = '/auth';
export const MIN_PASSWORD_LENGTH = 12;

/**
 * Login do painel (proposta 0005). Só e-mail e senha, sem cadastro público: a
 * única conta é criada no primeiro acesso (rota /admin/setup). Senha guardada
 * como hash scrypt (padrão da biblioteca). Telemetria desligada.
 */
export function createAuth(options: AuthOptions) {
  return betterAuth({
    // Só exibição (ex.: emissor de códigos). Não entra no nome dos cookies.
    appName: BRAND.name,
    secret: options.secret,
    baseURL: options.baseURL,
    basePath: AUTH_BASE_PATH,
    trustedOrigins: [...options.trustedOrigins],
    database: prismaAdapter(options.db, { provider: 'postgresql' }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: MIN_PASSWORD_LENGTH,
      maxPasswordLength: 128,
    },
    session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
    advanced: {
      useSecureCookies: options.production,
      // O IP vem resolvido pela API (CLIENT_IP_HEADER ou conexão), nunca do
      // x-forwarded-for enviado pelo visitante, que pode ser inventado.
      ipAddress: { ipAddressHeaders: [INTERNAL_CLIENT_IP_HEADER] },
    },
    // Limite de tentativas da biblioteca (login: poucas por janela, por IP), em produção.
    rateLimit: { enabled: options.production, storage: 'memory' },
    telemetry: { enabled: false },
  });
}

export type Auth = ReturnType<typeof createAuth>;
