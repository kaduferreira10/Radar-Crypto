# Banco de dados — conexão com o Supabase

O CryptoRadar usa **PostgreSQL no Supabase** (projeto exclusivo) com **Prisma 7** como ORM. Em
desenvolvimento e nos testes, usa PostgreSQL local (ver [development.md](development.md)).

> **Regra de ouro:** credenciais vivem apenas no `.env` local (ignorado pelo git) ou no gerenciador
> de segredos da plataforma de hospedagem. Nunca em commits, issues, PRs, logs ou mensagens.

## 1. Tipos de conexão do Supabase

Fonte: documentação oficial do Supabase, "Connect to your database".

| Tipo                                   | Host:porta                          | Rede                           | Uso no CryptoRadar                                                   |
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

A execução usa o driver `pg` (via `@prisma/adapter-pg`); a CLI usa o _schema engine_ do Prisma.
Eles interpretam parâmetros de SSL de formas diferentes:

- **Execução:** o SSL vem de `DATABASE_SSL_MODE` e `DATABASE_SSL_CA_PATH` e é aplicado
  explicitamente (`rejectUnauthorized: true` + CA). Por isso parâmetros `ssl*` na `DATABASE_URL`
  são recusados.
- **CLI:** os parâmetros ficam na própria `DIRECT_URL`. Testamos que **sem `sslaccept=strict` o
  Prisma aceita um certificado de CA não confiável**. Por isso o `prisma.config.ts` recusa
  `DIRECT_URL` remota sem `sslmode=require`, `sslcert` e `sslaccept=strict`.

## 3. Travas de segurança automáticas

| Situação                                                  | Comportamento                                               |
| --------------------------------------------------------- | ----------------------------------------------------------- |
| `DATABASE_URL` remota sem `DATABASE_SSL_MODE=verify-full` | API/worker não iniciam                                      |
| `verify-full` sem `DATABASE_SSL_CA_PATH`                  | API/worker não iniciam                                      |
| Parâmetros `ssl*` dentro da `DATABASE_URL`                | API/worker não iniciam                                      |
| Certificado de CA errada ou hostname divergente           | Conexão recusada (validado com CA de teste)                 |
| `DIRECT_URL` remota sem SSL estrito                       | CLI do Prisma recusa                                        |
| `DIRECT_URL` na porta 6543                                | CLI do Prisma recusa                                        |
| `DATABASE_URL` remota sem `DIRECT_URL`                    | CLI do Prisma fica sem URL (não usa a de execução)          |
| `TEST_DATABASE_URL` remota                                | Testes de integração abortam                                |
| Erros de configuração                                     | Mensagens nunca incluem valores ou senhas                   |
| Logs de inicialização                                     | Mostram tipo de conexão, host, porta e banco; nunca a senha |

## 4. Passo a passo para conectar com segurança

### 4.1 Criar um usuário dedicado para o Prisma

Seguindo a recomendação do Supabase, não use o usuário `postgres` na aplicação. No **SQL Editor**
do projeto, execute o script do guia oficial "Prisma" do Supabase (seção _Create a custom user for
Prisma_), trocando a senha por uma gerada no seu gerenciador de senhas (32+ caracteres).

Observações sobre esse script oficial:

- Ele concede `bypassrls` e `createdb` ao usuário `prisma` e privilégios totais no schema `public`.
- O escopo exato de privilégios do CryptoRadar (por exemplo, um usuário só de leitura para a API)
  será proposto junto com o schema de dados, na Fase 1B.

### 4.2 Baixar o certificado CA e ativar SSL obrigatório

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

### 4.3 Decidir sobre a Data API (antes da primeira migração)

O Supabase expõe tabelas do schema `public` pela Data API (PostgREST). Tabelas criadas pelo Prisma
sem RLS ficariam acessíveis com a chave pública do projeto. Como o CryptoRadar acessa o banco só
pelo Prisma, a recomendação é **desativar a Data API** (Settings → API) ou usar um schema não
exposto. Essa decisão será apresentada na Fase 1B.

### 4.4 Preencher o `.env` local

```bash
cp .env.example .env   # se ainda não existir
```

Edite o `.env` (nunca o `.env.example`) e use o bloco "Opção B — Supabase":

```dotenv
DATABASE_URL=postgresql://prisma.[PROJECT_REF]:[SENHA_PRISMA]@[POOLER_HOST]:5432/postgres
DATABASE_SSL_MODE=verify-full
DATABASE_SSL_CA_PATH=/home/[VOCE]/.config/cryptoradar/supabase-prod-ca-2021.crt
DATABASE_POOL_MAX=5
DIRECT_URL=postgresql://prisma.[PROJECT_REF]:[SENHA_PRISMA]@[POOLER_HOST]:5432/postgres?sslmode=require&sslcert=/home/[VOCE]/.config/cryptoradar/supabase-prod-ca-2021.crt&sslaccept=strict
```

- **Senha com caracteres especiais** precisa ser codificada para URL, por exemplo com
  `node -e "console.log(encodeURIComponent(process.argv[1]))" 'SUA_SENHA'`. Rode isso no seu
  terminal local; o comando fica no histórico do shell, então limpe-o ou use um gerador de senhas
  só com caracteres alfanuméricos.
- Se o seu ambiente tiver IPv6, `DIRECT_URL` pode usar a conexão direta
  `db.[PROJECT_REF].supabase.co:5432` com usuário `prisma` (sem o sufixo `.[PROJECT_REF]`).
- `TEST_DATABASE_URL` continua apontando para o PostgreSQL local.

### 4.5 Verificar (somente leitura)

```bash
pnpm db:check    # conexão de execução: versão, usuário, SSL ativo (não altera nada)
pnpm db:status   # CLI do Prisma: estado das migrações (não altera nada)
```

Resultado esperado do `db:check`: `Conexão: OK` e `SSL ativo: true`. O `db:status` deve informar
que ainda não há migrações.

**Não execute** `prisma migrate dev`, `migrate deploy`, `db push` ou `migrate reset` contra o
Supabase. As migrações serão propostas e aprovadas na Fase 1B.

### 4.6 Opcional: restringir IPs

Em **Database Settings → Network Restrictions**, é possível limitar quais IPs conectam ao banco.
Recomendado quando o worker tiver um IP fixo de hospedagem.

## 5. Produção

- Segredos ficam no gerenciador de segredos da plataforma de hospedagem, nunca em arquivos versionados.
- O CA pode ser montado como arquivo, apontado por `DATABASE_SSL_CA_PATH`.
- Para trocar a senha do usuário `prisma`, use o comando `alter user` do guia oficial e atualize os
  segredos.
- O "Pool Size" do pooler limita as conexões em modo sessão. Some o `DATABASE_POOL_MAX` de todos
  os processos e mantenha o total abaixo desse limite.

## 6. Solução de problemas

| Erro                                                                                | Causa provável                                                                               |
| ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `Bancos remotos exigem DATABASE_SSL_MODE=verify-full`                               | Falta configurar o SSL de execução                                                           |
| `unable to verify the first certificate` / `unable to get local issuer certificate` | CA errado ou ausente em `DATABASE_SSL_CA_PATH` / `sslcert`                                   |
| `Hostname/IP does not match certificate` / `IP address mismatch`                    | Host diferente do certificado (use o hostname, não o IP)                                     |
| `DIRECT_URL remota exige SSL verificado`                                            | Faltam `sslmode=require`, `sslcert` ou `sslaccept=strict`                                    |
| `ENETUNREACH` / timeout na conexão direta                                           | Rede sem IPv6: use o pooler em modo sessão                                                   |
| `Max client connections reached`                                                    | Soma dos pools acima do "Pool Size" do projeto                                               |
| `password authentication failed`                                                    | Senha errada ou sem codificação para URL; no pooler, usuário deve ser `prisma.[PROJECT_REF]` |
