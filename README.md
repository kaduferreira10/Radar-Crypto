# CryptoK

> Antigo **CryptoRadar** (renomeado em dezembro de 2026; veja [`docs/brand.md`](docs/brand.md)).

Plataforma **exclusivamente informativa** de inteligência e análise de criptoativos. Identifica
cenários de alta, baixa ou neutralidade, explica os fatores técnicos envolvidos e mantém histórico
auditável das análises.

> O CryptoK não executa ordens, não conecta contas de exchanges e não promete rentabilidade.
> O score de confluência mede o alinhamento de evidências técnicas — **não** é probabilidade de lucro.

## Status

**Fase 1B — em andamento.** Cliente de dados públicos da Binance e seleção do universo prontos
(sem acesso de rede ainda); schema de dados de mercado **proposto e aguardando aprovação**
([`docs/proposals/0001-market-data-schema.md`](docs/proposals/0001-market-data-schema.md)). Ainda não há
migração, motor de análise, IA nem frontend. Veja [`docs/roadmap.md`](docs/roadmap.md).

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

| Caminho            | Responsabilidade                                                               |
| ------------------ | ------------------------------------------------------------------------------ |
| `apps/api`         | API HTTP (Hono). Somente leitura dos dados de mercado.                         |
| `apps/worker`      | Processo contínuo de coleta e processamento (único a falar com a Binance).     |
| `packages/binance` | Cliente de dados públicos da Binance (REST, WS, limites, seleção do universo). |
| `packages/config`  | Validação de variáveis de ambiente (Zod).                                      |
| `packages/core`    | Vocabulário de domínio compartilhado e aviso informativo.                      |
| `packages/db`      | Prisma 7 (schema, client, health check).                                       |
| `packages/logger`  | Log estruturado em JSON.                                                       |
| `docs/`            | Arquitetura, guia de desenvolvimento e ADRs.                                   |

## Documentação

- [Marca (CryptoK) e identificadores técnicos](docs/brand.md)
- [Arquitetura](docs/architecture.md)
- [Desenvolvimento e testes](docs/development.md)
- [Banco de dados e conexão com o Supabase](docs/database.md)
- [Integração com a Binance](docs/binance.md)
- [Proposta 0001 — schema de dados de mercado](docs/proposals/0001-market-data-schema.md)
- [Roadmap](docs/roadmap.md)
- [Decisões de arquitetura (ADRs)](docs/adr/)
