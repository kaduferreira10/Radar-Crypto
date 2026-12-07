# CryptoRadar

Plataforma **exclusivamente informativa** de inteligência de mercado de criptomoedas. Identifica
cenários de alta, baixa ou neutralidade, explica os fatores técnicos envolvidos e mantém histórico
auditável das análises.

> O CryptoRadar não executa ordens, não conecta contas de exchanges e não promete rentabilidade.
> O score de confluência mede o alinhamento de evidências técnicas — **não** é probabilidade de lucro.

## Status

**Fase 1A — fundação do monorepo** (concluída). Ainda não há integração com a Binance, modelo de
dados de mercado, motor de análise, IA nem frontend. Veja [`docs/roadmap.md`](docs/roadmap.md).

## Início rápido

Requisitos: Node `^22.13` ou `>=24`, pnpm `10.28.0`, PostgreSQL 16 local. Banco gerenciado:
Supabase — veja [`docs/database.md`](docs/database.md).

```bash
pnpm install                 # instala dependências e gera o client Prisma
cp .env.example .env         # ajuste se necessário
# PostgreSQL local: veja docs/development.md (nativo ou docker compose)
pnpm check                   # formatação + lint + typecheck + testes
pnpm dev:api                 # API em http://localhost:3000/health
pnpm dev:worker              # worker (heartbeat)
pnpm db:check                # diagnóstico da conexão (somente leitura)
```

## Estrutura

| Caminho           | Responsabilidade                                                           |
| ----------------- | -------------------------------------------------------------------------- |
| `apps/api`        | API HTTP (Hono). Somente leitura dos dados de mercado.                     |
| `apps/worker`     | Processo contínuo de coleta e processamento (único a falar com a Binance). |
| `packages/config` | Validação de variáveis de ambiente (Zod).                                  |
| `packages/core`   | Vocabulário de domínio compartilhado e aviso informativo.                  |
| `packages/db`     | Prisma 7 (schema, client, health check).                                   |
| `packages/logger` | Log estruturado em JSON.                                                   |
| `docs/`           | Arquitetura, guia de desenvolvimento e ADRs.                               |

## Documentação

- [Arquitetura](docs/architecture.md)
- [Desenvolvimento e testes](docs/development.md)
- [Banco de dados e conexão com o Supabase](docs/database.md)
- [Roadmap](docs/roadmap.md)
- [Decisões de arquitetura (ADRs)](docs/adr/)
