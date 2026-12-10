# Banco de dados — conexão com o Supabase

O CryptoK (antigo CryptoRadar) usa **PostgreSQL no Supabase** (projeto exclusivo) com **Prisma 7** como ORM. Em
desenvolvimento e nos testes, usa PostgreSQL local (ver [development.md](development.md)).

> **Regra de ouro:** credenciais vivem apenas no `.env` local (ignorado pelo git) ou no gerenciador
> de segredos da plataforma de hospedagem. Nunca em commits, issues, PRs, logs ou mensagens.

## 1. Tipos de conexão do Supabase

Fonte: documentação oficial do Supabase, "Connect to your database".

| Tipo                                   | Host:porta                          | Rede                           | Uso no CryptoK                                                       |
| -------------------------------------- | ----------------------------------- | ------------------------------ | -------------------------------------------------------------------- |
| Conexão direta                         | `db.[PROJECT_REF].supabase.co:5432` | IPv6 (IPv4 só com add-on pago) | Migrações e execução, **se** o ambiente tiver IPv6                   |
| Pooler compartilhado — **modo sessão** | `[POOLER_HOST]:5432`                | IPv4                           | **Padrão** para execução (API e worker) e migrações em redes só IPv4 |
| Pooler compartilhado — modo transação  | `[POOLER_HOST]:6543`                | IPv4                           | **Não usado.** Indicado para serverless; sem prepared statements     |

`[POOLER_HOST]` tem o formato `aws-[N]-[REGIÃO].pooler.supabase.com`. Copie o valor exato em
**Painel do projeto → Connect**. No pooler, o usuário tem o formato `[USUARIO].[PROJECT_REF]`.

## 2. Variáveis de ambiente

| Variável               | Usada por               | Descrição                                                                             |
| ---------------------- | ----------------------- | ------------------------------------------------------------------------------------- |
| `DATABASE_URL`         | API, worker, `db:check` | Pooler em modo sessão (ou direta). **Sem** parâmetros de SSL na URL.                  |
| `DATABASE_SSL_MODE`    | API, worker             | `verify-full` (obrigatório para banco remoto) ou `disable` (só local).                |
| `DATABASE_SSL_CA_PATH` | API, worker             | Caminho absoluto do certificado CA do Supabase, **fora do repositório**.              |
| `DATABASE_POOL_MAX`    | API, worker             | Conexões por processo (padrão 5, máx. 50).                                            |
| `DIRECT_URL`           | CLI do Prisma           | Direta ou pooler em modo sessão, com `sslmode=require&sslcert=[CA]&sslaccept=strict`. |
| `TEST_DATABASE_URL`    | testes de integração    | Sempre PostgreSQL **local**: URLs remotas são recusadas.                              |

### Por que o SSL é configurado de dois jeitos

São três componentes, com comportamentos verificados nas versões instaladas (código-fonte em
`node_modules` e testes com uma instância PostgreSQL local com CA própria):

| Componente                                       | Versão          | Onde o SSL é definido                           | Como a CA é informada                 |
| ------------------------------------------------ | --------------- | ----------------------------------------------- | ------------------------------------- |
| Prisma CLI / schema engine (migrate, db, studio) | 7.10.1          | Parâmetros da `DIRECT_URL`                      | `sslcert=<CA>` + `sslaccept=strict`   |
| Prisma Client + `@prisma/adapter-pg`             | 7.10.1          | Repassa o objeto de config intacto ao `pg.Pool` | (via `pg`)                            |
| Driver `pg` / `pg-connection-string`             | 8.23.1 / 2.14.1 | Objeto `ssl` explícito (`DATABASE_SSL_*`)       | `ssl.ca` + `rejectUnauthorized: true` |

**Schema engine (CLI)** — `prisma.config.ts` 7.10.1 só aceita `url`/`shadowDatabaseUrl`, sem
driver adapter: a CLI conecta pelo engine nativo, com os parâmetros da URL.

| `DIRECT_URL` (servidor com certificado assinado por CA de teste)        | Resultado                                             |
| ----------------------------------------------------------------------- | ----------------------------------------------------- |
| `sslmode=require&sslcert=<CA certa>&sslaccept=strict`                   | conecta                                               |
| `…&sslcert=<CA errada>&sslaccept=strict`                                | recusa                                                |
| `…&sslcert=<CA certa>&sslaccept=strict`, host divergente do certificado | recusa                                                |
| `sslmode=require&sslcert=<CA errada>` (sem `sslaccept`)                 | **conecta — inseguro**                                |
| `sslmode=require` apenas                                                | **conecta sem verificar nada — inseguro**             |
| `sslrootcert=<CA>`                                                      | ignorado pelo engine (não é um parâmetro reconhecido) |

Por isso a CLI exige `sslmode=require` + `sslcert` absoluto e existente + `sslaccept=strict` e recusa
`sslrootcert` (`packages/db/src/cli-url.ts`). As URLs dos exemplos genéricos de Prisma + Supabase
não trazem parâmetros de SSL; **não as use como estão**.

**`pg` (execução)** — no `pg-connection-string` 2.14.1, parâmetros de SSL na URL **sobrescrevem** o
objeto `ssl` explícito: `sslmode=require` vira `{}` e `sslnegotiation=direct` vira `true`, ambos
descartando a CA. Por isso qualquer parâmetro `ssl*` (e `uselibpqcompat`) na `DATABASE_URL` é
recusado. Sem esses parâmetros, o objeto explícito prevalece, e `PGSSLMODE` no ambiente é ignorado.
O `pg` define o SNI/hostname a partir do host da URL, e o TLS do Node valida cadeia e hostname.

| Execução (`DATABASE_SSL_MODE=verify-full`) | Resultado                         |
| ------------------------------------------ | --------------------------------- |
| CA certa                                   | conecta, `pg_stat_ssl.ssl = true` |
| CA errada                                  | recusa                            |
| Hostname divergente do certificado         | recusa                            |

## 3. Orçamento de conexões no plano gratuito

Limites oficiais do compute **Nano (plano Free)**, conforme a documentação "Compute and Disk" do
Supabase: **60** conexões máximas no Postgres, **200** clientes no pooler, até 0,5 GB de memória.

No **modo sessão**, cada conexão de cliente ocupa uma conexão do Postgres pelo tempo em que fica
aberta, até o limite **Pool Size** (Database Settings → Connection pooling). Os serviços internos do
Supabase (Storage, PostgREST, health check) também mantêm conexões próprias.

| Processo                              | `DATABASE_POOL_MAX` recomendado |
| ------------------------------------- | ------------------------------- |
| API                                   | 4                               |
| worker                                | 4                               |
| CLI do Prisma / `db:check` (eventual) | ~1–2                            |
| **Total**                             | **≤ 10**                        |

- Confirme no painel que o Pool Size é **≥ 12**. Se for menor, reduza `DATABASE_POOL_MAX`.
- Conexões ociosas são fechadas após 30 s (`idleTimeoutMillis`). O tempo limite de conexão é de 10 s.
- Cada processo se identifica por `application_name` (`cryptoradar-api`, `cryptoradar-worker`,
  `cryptoradar-db-check`), visível nos relatórios de conexões do Supabase.
- ⚠️ No plano Free, o projeto entra em **modo somente leitura** quando o tamanho do banco passa de
  **500 MB** (um projeto novo já ocupa cerca de 40–60 MB). Projetos Free com pouca atividade por 7
  dias são **pausados**. Estratégia adotada: Free agora, plano pago com o crescimento (ADR 0004).
- ⚠️ O tamanho de banco **recomendado** para o Nano é **500 MB**. A estimativa de candles da Fase 0
  (cerca de 1–1,5 GB por ano para 50 ativos × 2 mercados × 5 intervalos) **excede** esse valor. A
  política de retenção e o plano precisam ser definidos na Fase 1B.

## 4. Travas de segurança automáticas

| Situação                                                  | Comportamento                                               |
| --------------------------------------------------------- | ----------------------------------------------------------- |
| `DATABASE_URL` remota sem `DATABASE_SSL_MODE=verify-full` | API/worker não iniciam                                      |
| `verify-full` sem `DATABASE_SSL_CA_PATH`                  | API/worker não iniciam                                      |
| Parâmetros `ssl*` ou `uselibpqcompat` na `DATABASE_URL`   | API/worker não iniciam                                      |
| `DATABASE_SSL_CA_PATH` relativo                           | API/worker não iniciam                                      |
| Certificado de CA errada ou hostname divergente           | Conexão recusada (validado com CA de teste)                 |
| `DIRECT_URL` remota sem SSL estrito                       | CLI do Prisma recusa                                        |
| `sslcert` relativo, inexistente, ou `sslrootcert` na URL  | CLI do Prisma recusa                                        |
| `DIRECT_URL` na porta 6543                                | CLI do Prisma recusa                                        |
| `DATABASE_URL` remota sem `DIRECT_URL`                    | CLI do Prisma fica sem URL (não usa a de execução)          |
| `TEST_DATABASE_URL` remota                                | Testes de integração abortam                                |
| Erros de configuração                                     | Mensagens nunca incluem valores ou senhas                   |
| Logs de inicialização                                     | Mostram tipo de conexão, host, porta e banco; nunca a senha |

## 5. Passo a passo para conectar com segurança

### 5.1 Criar um usuário dedicado para o Prisma

> **Estado em 2026-12-07:** o usuário `prisma` já existe no projeto "Crypto Radar", criado **sem login e sem
> senha** junto com a migração inicial (ver seção 5.7). Para usá-lo, falta apenas ativá-lo no SQL Editor:
> `alter user "prisma" with login password '[SENHA_GERADA]';` — os `grant` abaixo já foram aplicados.

Seguindo a recomendação do Supabase, não use o usuário `postgres` na aplicação. O script do guia
oficial "Prisma" do Supabase concede privilégios no schema `public`, que o CryptoK não usa
(decisão D1). No **SQL Editor** do projeto, execute esta versão adaptada, com o mínimo de
privilégios. Gere a senha no seu gerenciador (32+ caracteres alfanuméricos) e digite-a só no painel:

```sql
-- Usuário da aplicação e das migrações (sem bypassrls/createdb: não usamos RLS nem shadow DB remoto)
create user "prisma" with password '[SENHA_GERADA]';

-- Como no guia oficial: permite ver no painel os objetos criados pelo prisma
grant "prisma" to "postgres";

-- Permite ao prisma criar o schema cryptoradar (do qual será o dono) na primeira migração
grant create on database postgres to "prisma";
```

- O usuário `prisma` passa a ser o dono do schema `cryptoradar` e de tudo o que a migração cria.
- Nenhum privilégio no `public` é concedido.
- Para trocar a senha: `alter user "prisma" with password '[NOVA_SENHA]';`

### 5.2 Baixar o certificado CA e ativar SSL obrigatório

1. **Database Settings → SSL Configuration → Download certificate** (`prod-ca-2021.crt`).
2. Salve **fora do repositório**, por exemplo:
   ```bash
   mkdir -p ~/.config/cryptoradar
   mv ~/Downloads/prod-ca-2021.crt ~/.config/cryptoradar/supabase-prod-ca-2021.crt
   chmod 600 ~/.config/cryptoradar/supabase-prod-ca-2021.crt
   ```
   O `.gitignore` também bloqueia `*.crt`, `*.pem`, `*.key`, `certs/` e `secrets/`.
3. Ative **Enforce SSL on incoming connections**. Segundo o Supabase, isso reinicia o banco
   rapidamente; num projeto novo e vazio, não há impacto.

### 5.3 Desligar a Data API (decisão D1 aprovada — ação manual sua)

O Supabase expõe o schema `public` pela Data API (PostgREST), e tabelas novas em `public` recebem
grants para `anon`/`authenticated`. O CryptoK não usa a Data API. Decisão aprovada (proposta 0001):

1. Todas as tabelas ficam no schema **`cryptoradar`**, inclusive `_prisma_migrations`: a CLI força
   `schema=cryptoradar` na URL (`packages/db/src/cli-url.ts`).
2. A migração inicial revoga `anon`/`authenticated` desse schema (defesa em profundidade).
3. **No painel:** _Integrations → Data API_ → desligue **Enable Data API**. Faça isso **antes** de aplicar
   a migração no Supabase. Não adicione `cryptoradar` em "Exposed schemas".

### 5.4 Preencher o `.env` local

```bash
cp .env.example .env   # se ainda não existir
```

Edite o `.env` (nunca o `.env.example`) e use o bloco "Opção B — Supabase":

```dotenv
DATABASE_URL=postgresql://prisma.[PROJECT_REF]:[SENHA_PRISMA]@[POOLER_HOST]:5432/postgres
DATABASE_SSL_MODE=verify-full
DATABASE_SSL_CA_PATH=/home/[VOCE]/.config/cryptoradar/supabase-prod-ca-2021.crt
DATABASE_POOL_MAX=4
DIRECT_URL=postgresql://prisma.[PROJECT_REF]:[SENHA_PRISMA]@[POOLER_HOST]:5432/postgres?sslmode=require&sslcert=/home/[VOCE]/.config/cryptoradar/supabase-prod-ca-2021.crt&sslaccept=strict
```

- **Senha com caracteres especiais** precisa ser codificada para URL, por exemplo com
  `node -e "console.log(encodeURIComponent(process.argv[1]))" 'SUA_SENHA'`. Rode isso no seu
  terminal local; o comando fica no histórico do shell, então limpe-o ou use um gerador de senhas
  só com caracteres alfanuméricos.
- Se o seu ambiente tiver IPv6, `DIRECT_URL` pode usar a conexão direta
  `db.[PROJECT_REF].supabase.co:5432` com usuário `prisma` (sem o sufixo `.[PROJECT_REF]`).
- `TEST_DATABASE_URL` continua apontando para o PostgreSQL local.

### 5.5 Verificar (somente leitura)

```bash
pnpm db:check    # conexão de execução: versão, usuário, SSL ativo (não altera nada)
pnpm db:status   # CLI do Prisma: estado das migrações (não altera nada)
```

Resultado esperado do `db:check`: `Conexão: OK` e `SSL ativo: true`. O `db:status` lista as
migrações versionadas ainda não aplicadas no Supabase.

**Aplicar migrações no Supabase exige autorização explícita do responsável.** Nunca execute
`prisma migrate dev`, `db push` ou `migrate reset` contra o Supabase. Os comandos `db:migrate:local`
e `db:migrate:create` esvaziam `DIRECT_URL` e só funcionam com a `DATABASE_URL` local.

### 5.6 Opcional: restringir IPs

Em **Database Settings → Network Restrictions**, é possível limitar quais IPs conectam ao banco.
Recomendado quando o worker tiver um IP fixo de hospedagem.

### 5.7 Registro: aplicação da migração inicial no Supabase (2026-12-07)

Aplicada com autorização do responsável, que estava sem acesso a um computador, pelo conector Supabase (MCP), em
**uma única transação**:

1. `CREATE ROLE prisma NOLOGIN`, `GRANT prisma TO postgres`, `GRANT CREATE ON DATABASE postgres TO prisma`.
2. `SET LOCAL ROLE prisma`, para que o dono de tudo seja `prisma`, como no `prisma migrate deploy`.
3. Criação de `cryptoradar._prisma_migrations` no formato do Prisma 7.10.1 e execução do arquivo
   `20261207170351_market_data_init/migration.sql` sem alterações.
4. Registro da migração com o checksum SHA-256 do arquivo
   (`8ab9f42aee643df857abe3c3894c87ee62f451a6968f1004b11eb9db3fae58d5`), `applied_steps_count = 1`.

Verificações feitas:

- O mesmo script foi ensaiado antes num banco local descartável. Lá, o `prisma migrate status` respondeu
  "Database schema is up to date!" e o `migrate diff` contra o schema não encontrou diferença.
- No Supabase, a impressão digital estrutural (colunas, tipos, defaults, constraints, índices e enums; 150 itens) é
  idêntica à do banco local: `0c432277db5138196a47567832679b77`.
- 12 tabelas, todas com dono `prisma`. Nenhuma tabela no `public`. `anon` e `authenticated` sem acesso ao schema.
  `prisma` sem `bypassrls`, `createdb` ou superusuário.

Quando o `.env` estiver configurado, `pnpm db:status` deve confirmar "Database schema is up to date!".

### 5.8 Registro: migração do histórico de análises no Supabase (2026-12-07)

Aplicada com autorização do responsável ("Pode aplicar a migração no Supabase"), pelo conector Supabase (MCP),
em **uma única transação**, pelo mesmo rito da 5.7:

1. `SET LOCAL ROLE prisma`, para que o dono continue sendo `prisma`.
2. Execução do arquivo `20261207182701_analysis_history/migration.sql` sem alterações (proposta 0002).
3. Registro em `_prisma_migrations` com o checksum
   `13252a3c5ea105a74132ada5410b695cf03ca51d9f650011e88f3b7bad985cc9` e `applied_steps_count = 1`.

Verificações feitas:

- **Ensaio prévio** num banco local descartável, com as duas migrações aplicadas pelos mesmos scripts. O
  `prisma migrate status` respondeu "Database schema is up to date!" e o `migrate diff` saiu vazio. O banco e o
  papel do ensaio foram removidos depois.
- **Estado do Supabase antes da aplicação:** apenas a migração inicial e 150 itens estruturais, sem mudanças desde
  a 5.7.
- **Depois da aplicação,** a impressão digital estrutural do Supabase (agora incluindo triggers, com 214 itens) é
  **idêntica** à do banco local: `ecd8652c40a6c6f434cb96f7b9f174cb`.
- **Permissões e acessos:**
  - 15 tabelas, todas com dono `prisma`; a função `reject_update` também pertence a `prisma`;
  - nenhuma tabela no `public`;
  - `anon` sem acesso ao schema, às tabelas e à função;
  - `prisma` continua `NOLOGIN`, sem superusuário, `bypassrls` ou `createdb`.
- **Avisos de segurança do Supabase (advisors):** nenhum.

### 5.9 Registro: ações tokenizadas no Supabase (2026-12-08)

Aplicada com autorização do responsável ("Autorizo aplicar a migração no Supabase"), pelo mesmo rito: uma
transação, `SET LOCAL ROLE prisma`, o arquivo `20261208133949_tokenized_stocks/migration.sql` sem alterações
(proposta 0008) e o registro em `_prisma_migrations` com o checksum
`f0fb14e1d9b65c983b73490016ba7a585eb05dcd42beb30496d84fc7c05f9f57`.

- **Antes:** quatro migrações aplicadas (até `universe_spot_only`), como esperado.
- **Depois:** impressão digital estrutural (colunas, restrições, índices, enums e triggers; 303 itens) **idêntica**
  à local: `74659f04069ae5cc0616a3ec84544210`. A consulta remove o prefixo `cryptoradar.` dos textos, porque o
  Supabase o escreve nas referências e o banco local (com `search_path` no schema) não.
- `anon` e `authenticated` continuam sem acesso ao schema e às tabelas.
- **Advisors de segurança:** nenhum aviso (consulta refeita depois, porque o serviço tinha respondido
  "Bad Gateway" nas duas primeiras tentativas).
- **Advisors de desempenho** (só nível INFO): 11 índices "não usados", porque o Supabase ainda não recebe
  tráfego (worker e API rodam só no local), e 6 chaves estrangeiras sem índice próprio. Essas chaves apontam
  para tabelas das quais nada é apagado (`instrument`, `engine_config`, `analysis_run`, `universe_snapshot`),
  e as consultas do radar não dependem delas. **Nenhum índice criado nem removido**: rever quando houver
  tráfego real (Fase 6), porque cada índice ocupa espaço no plano gratuito (500 MB).

## 6. Produção

- Segredos ficam no gerenciador de segredos da plataforma de hospedagem, nunca em arquivos versionados.
- O CA pode ser montado como arquivo, apontado por `DATABASE_SSL_CA_PATH`, ou, em hospedagens sem
  arquivos (Railway), colado como texto em `DATABASE_SSL_CA`. Use uma das duas. Ver
  [deploy-railway.md](deploy-railway.md).
- Para trocar a senha do usuário `prisma`, use o comando `alter user` do guia oficial e atualize os
  segredos.
- O "Pool Size" do pooler limita as conexões em modo sessão. Some o `DATABASE_POOL_MAX` de todos
  os processos e mantenha o total abaixo desse limite.

## 7. Solução de problemas

| Erro                                                                                | Causa provável                                                                               |
| ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `Bancos remotos exigem DATABASE_SSL_MODE=verify-full`                               | Falta configurar o SSL de execução                                                           |
| `unable to verify the first certificate` / `unable to get local issuer certificate` | CA errado ou ausente em `DATABASE_SSL_CA_PATH` / `sslcert`                                   |
| `Hostname/IP does not match certificate` / `IP address mismatch`                    | Host diferente do certificado (use o hostname, não o IP)                                     |
| `DIRECT_URL remota exige SSL verificado`                                            | Faltam `sslmode=require`, `sslcert` ou `sslaccept=strict`                                    |
| `ENETUNREACH` / timeout na conexão direta                                           | Rede sem IPv6: use o pooler em modo sessão                                                   |
| `Max client connections reached`                                                    | Soma dos pools acima do "Pool Size" do projeto                                               |
| `password authentication failed`                                                    | Senha errada ou sem codificação para URL; no pooler, usuário deve ser `prisma.[PROJECT_REF]` |
