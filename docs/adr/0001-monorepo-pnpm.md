# ADR 0001 — Monorepo com pnpm workspaces

- Status: aceito (Fase 0 aprovada)
- Data: 2026-12-07

## Contexto

O sistema tem processos distintos (API, worker, futuro frontend) que compartilham tipos de domínio,
acesso a dados e configuração.

## Decisão

Monorepo com pnpm workspaces: `apps/*` (processos executáveis) e `packages/*` (bibliotecas internas).
Pacotes internos exportam TypeScript diretamente; execução via `tsx` em desenvolvimento.

## Consequências

- (+) Contratos compartilhados com checagem de tipos de ponta a ponta; um único lockfile.
- (+) O isolamento estrito do pnpm impede imports de dependências não declaradas.
- (−) Será necessário definir uma estratégia de build/bundle antes do deploy de produção.
