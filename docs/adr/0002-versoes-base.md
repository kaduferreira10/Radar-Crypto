# ADR 0002 — Versões base: Prisma 7 e TypeScript 6

- Status: aceito
- Data: 2026-12-07

## Contexto

Consultado no registro npm em 2026-12-07:

- A dist-tag `latest` do `prisma` aponta para `8.0.0-rc.40` (release candidate). O Better Auth
  1.7.30 declara peer `prisma ^5 || ^6 || ^7`, e sua documentação afirma que o Prisma 8 ainda não
  é suportado.
- A dist-tag `latest` do `typescript` é `7.0.2`, mas o `typescript-eslint` 8.74.0 declara peer
  `typescript >=4.8.4 <6.1.0`.

## Decisão

- `prisma`, `@prisma/client` e `@prisma/adapter-pg` fixados em **7.10.1** (último estável da linha 7).
- `typescript` fixado em **6.0.3**.
- `.npmrc` com `save-exact=true` e `engine-strict=true`.
- Nenhuma versão RC, beta ou alpha.

## Consequências

- (+) Ecossistema inteiro dentro dos intervalos de peer declarados.
- (−) A migração para Prisma 8 e TypeScript 7 será um trabalho planejado futuro, condicionado ao
  suporte do Better Auth e do typescript-eslint.
