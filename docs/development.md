# Desenvolvimento e testes

## Requisitos

- Node `^22.13.0 || >=24.0.0` (`.nvmrc` = 22; `engine-strict` ativo)
- pnpm `10.28.0` (fixado em `packageManager`)
- PostgreSQL 16

## PostgreSQL local

São usados dois bancos, ambos locais e sem custo:

| Banco              | Uso                            | Variável            |
| ------------------ | ------------------------------ | ------------------- |
| `cryptoradar_dev`  | desenvolvimento                | `DATABASE_URL`      |
| `cryptoradar_test` | testes de integração (isolado) | `TEST_DATABASE_URL` |

### Opção A — instalação nativa (usada no ambiente de desenvolvimento atual)

```bash
sudo service postgresql start
sudo -u postgres psql <<'SQL'
CREATE ROLE cryptoradar LOGIN PASSWORD 'cryptoradar_dev' CREATEDB;
CREATE DATABASE cryptoradar_dev OWNER cryptoradar;
CREATE DATABASE cryptoradar_test OWNER cryptoradar;
SQL
```

`CREATEDB` é necessário para o _shadow database_ do `prisma migrate dev` (fases futuras).

### Opção B — Docker Compose

```bash
docker compose up -d postgres
```

> O `docker-compose.yml` não pôde ser validado no ambiente onde a Fase 1A foi construída (daemon
> Docker indisponível). A configuração é equivalente à Opção A.

## Comandos

| Comando                     | O que faz                                                  |
| --------------------------- | ---------------------------------------------------------- |
| `pnpm install`              | Instala dependências e gera o client Prisma (postinstall)  |
| `pnpm check`                | Formatação + lint + typecheck + todos os testes            |
| `pnpm test:unit`            | Testes unitários (sem banco)                               |
| `pnpm test:integration`     | Testes de integração (exigem `TEST_DATABASE_URL`)          |
| `pnpm typecheck`            | `tsc --noEmit` na raiz e em cada pacote                    |
| `pnpm lint` / `pnpm format` | ESLint / Prettier                                          |
| `pnpm db:generate`          | Regenera o client Prisma                                   |
| `pnpm db:migrate:local`     | Aplica migrações pendentes no banco **local** de dev       |
| `pnpm db:migrate:create`    | Gera nova migração (sem aplicar) a partir do schema, local |
| `pnpm dev:api`              | API com recarga automática (porta `API_PORT`, padrão 3000) |
| `pnpm dev:worker`           | Worker com recarga automática                              |

## Convenções de testes

- Unitários: `*.test.ts` ao lado do código. Dependências externas são injetadas.
- Integração: `*.integration.test.ts`. Usam **apenas** `TEST_DATABASE_URL`, nunca o banco de dev,
  e rodam em sequência. Antes deles, um _global setup_ aplica as migrações (`migrate deploy`) no
  banco de teste, recusando qualquer host não local.
- Dados de mercado em testes: hoje apenas **fixtures sintéticas** declaradas como tal
  (`packages/binance/src/testing/fixtures.ts`, ativos fictícios). Quando houver acesso à Binance,
  respostas reais gravadas poderão ser usadas, com origem e data identificadas. Dados inventados
  nunca são apresentados como reais.

## Prisma 7 — observações

- Generator `prisma-client` com saída em `packages/db/src/generated/prisma` (não versionado),
  gerado automaticamente no `pnpm install`.
- Driver adapter `@prisma/adapter-pg` é obrigatório no Prisma 7. Pool, timeouts e SSL são
  configurados em `packages/db/src/client.ts`.
- `prisma.config.ts` carrega o `.env` da raiz. A CLI usa `DIRECT_URL` ou, localmente,
  `DATABASE_URL` (regras em `packages/db/src/cli-url.ts`). `prisma generate` funciona sem banco.
- Migrações em `packages/db/prisma/migrations`. A inicial (`market_data_init`) é exatamente o SQL
  aprovado na proposta 0001, com nomes qualificados por `cryptoradar` e os CHECKs escritos à mão.
  Ao criar uma nova migração com `db:migrate:create`, revise o SQL antes de aplicar.
- Versões fixadas com `save-exact`: a tag `latest` do npm aponta para o Prisma 8 RC, que não é
  suportado pelo Better Auth.

## Auditoria de dependências

`pnpm audit --prod` (consulta só leitura). Registro das análises:

- **2026-12-08 — `effect` 3.20.0, GHSA-7589-6fvf-x4pw (alta, ReDoS em
  `Schema.TemplateLiteral`).** Chega por `@prisma/config` 7.10.1, que fixa
  exatamente `effect` 3.20.0. Mesmo a versão estável mais recente do Prisma
  (7.10.1) ainda fixa essa versão, então não há correção oficial. O
  `@prisma/config` não usa `Schema.TemplateLiteral` (conferido no código
  instalado) e só lê o arquivo de configuração do próprio projeto, nunca dado
  de visitante. **Sem ação:** forçar outra versão por `overrides` poderia quebrar
  o Prisma. Rever quando sair uma versão do Prisma com `effect` ≥ 3.22.1.

## Supabase

Produção usa PostgreSQL no Supabase. Guia completo de conexão segura: [database.md](database.md).
