# Site ao vivo na Railway

Montagem da [proposta 0006](proposals/0006-hospedagem.md), opção A: dois
serviços na Railway, região **EU West (Amsterdã)**, a partir deste repositório.
A Binance bloqueia servidores nos EUA (HTTP 451), por isso a região importa.

| Serviço  | O que roda                                    | Endereço público |
| -------- | --------------------------------------------- | ---------------- |
| `api`    | API + site no mesmo endereço, painel `/admin` | Sim              |
| `worker` | Coleta da Binance e análises                  | Não              |

Os dois usam a mesma imagem ([`Dockerfile`](../Dockerfile)), que a Railway
encontra sozinha na raiz do repositório. A variável `CRYPTORADAR_SERVICE`
escolhe o que roda ([`docker/start.sh`](../docker/start.sh)). O banco continua
no Supabase. Nenhum segredo fica no GitHub nem na imagem.

## O que a API faz em produção

- **Entrega o site** (`vite build`, feito na imagem) no mesmo endereço. Rotas do
  React (ex.: `/ativo/BTCUSDT`, `/admin`) recebem o `index.html`; caminhos da API
  (`/v1/...`, `/auth/...`, `/admin/...`, `/health`) continuam em JSON. Arquivos de
  `/assets` têm cache de um ano (o nome muda a cada build).
- **Limite de requisições** em `/v1`: `API_RATE_LIMIT_PER_MINUTE` por IP (padrão
  120). Acima disso, 429 com `Retry-After`. Em memória: vale para uma réplica.
- **IP real atrás do proxy:** com `CLIENT_IP_HEADER=x-real-ip`, o IP vem do
  cabeçalho que o proxy da Railway define. O mesmo IP alimenta o limite de
  tentativas de login (biblioteca de login, ligado em produção). O
  `x-forwarded-for` enviado pelo visitante nunca é usado.
- **Porta:** usa `PORT`, que a Railway define.
- **Verificação de saúde:** `/health` (200 com o banco acessível, 503 sem ele).

## Variáveis

Coladas no painel da Railway (aba **Variables** de cada serviço). `NODE_ENV=production`
já vem da imagem.

### Nos dois serviços

| Variável            | Valor                                                                                                |
| ------------------- | ---------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`      | Supabase → **Connect** → **Session pooler** (porta 5432), usuário `prisma.[PROJECT_REF]`, sem `ssl*` |
| `DATABASE_SSL_MODE` | `verify-full`                                                                                        |
| `DATABASE_SSL_CA`   | Conteúdo do certificado do Supabase (Database → SSL Configuration → Download certificate)            |
| `DATABASE_POOL_MAX` | `4` (API 4 + worker 4 fica abaixo do limite do plano Free)                                           |

`DATABASE_SSL_CA` aceita o texto com quebras de linha ou com `\n` escrito. É o
certificado público do Supabase (não é senha), mas fica fora do repositório.

### Só na `api`

| Variável              | Valor                                                                     |
| --------------------- | ------------------------------------------------------------------------- |
| `CRYPTORADAR_SERVICE` | `api`                                                                     |
| `CLIENT_IP_HEADER`    | `x-real-ip`                                                               |
| `BETTER_AUTH_SECRET`  | 32+ caracteres aleatórios, gerados no seu gerenciador de senhas           |
| `BETTER_AUTH_URL`     | O endereço público gerado pela Railway, com `https://`                    |
| `ADMIN_SETUP_CODE`    | Código que você inventa (16+ caracteres). Apague depois de criar a conta. |

Opcionais: `API_RATE_LIMIT_PER_MINUTE` (padrão 120), `LOG_LEVEL` (padrão `info`).
`API_CORS_ORIGINS` não é necessária: site e API estão no mesmo endereço.

### Só no `worker`

| Variável                  | Valor    |
| ------------------------- | -------- |
| `CRYPTORADAR_SERVICE`     | `worker` |
| `INGESTION_ENABLED`       | `true`   |
| `BINANCE_FUTURES_ENABLED` | `false`  |

Futures começa desligado (proposta 0006, seção 2). Depois de alguns dias no ar,
testar o acesso a `fapi.binance.com` a partir de Amsterdã; se responder 451, o
sistema segue só com Spot, sem contornar nada.

## Configurações de cada serviço (aba Settings)

| Onde                           | `api`               | `worker`            |
| ------------------------------ | ------------------- | ------------------- |
| Deploy → Regions               | EU West (Amsterdam) | EU West (Amsterdam) |
| Deploy → Healthcheck Path      | `/health`           | (vazio)             |
| Deploy → Restart Policy        | On Failure          | Always              |
| Networking → Public Networking | Generate Domain     | (nenhum)            |

## Ordem

1. Supabase: ativar o login do usuário `prisma` com senha (SQL Editor:
   `alter user "prisma" with login password '...';`, senha só alfanumérica para
   não precisar codificar na URL). As migrações já estão aplicadas (até
   `tokenized_stocks`, ver [database.md](database.md)).
2. Railway: projeto a partir do GitHub, serviço `api`, região, domínio, variáveis.
3. Abrir `https://[endereço]/health` → `"status":"ok"`.
4. Duplicar o serviço para o `worker` (ou criar outro do mesmo repositório),
   trocar as variáveis, remover o domínio.
5. Abrir `/admin` e criar a conta com o `ADMIN_SETUP_CODE`; depois apagar a variável.
6. Conferir no painel o heartbeat do worker e o tamanho do banco.

## Solução de problemas

| Sintoma nos logs                         | Causa provável                                                    |
| ---------------------------------------- | ----------------------------------------------------------------- |
| `Defina a variável CRYPTORADAR_SERVICE`  | Falta `CRYPTORADAR_SERVICE` no serviço                            |
| `Configuração de ambiente inválida`      | A lista abaixo da mensagem diz qual variável falta ou está errada |
| `password authentication failed`         | Senha do `prisma` errada ou usuário sem `.[PROJECT_REF]`          |
| `unable to get local issuer certificate` | `DATABASE_SSL_CA` incompleto ou de outro projeto                  |
| `Max client connections reached`         | Soma dos `DATABASE_POOL_MAX` acima do limite do Supabase          |
| HTTP 451 da Binance                      | Região errada (EUA) ou Futures bloqueado na região                |
