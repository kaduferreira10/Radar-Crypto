# Painel do administrador

Implementa a [proposta 0005](proposals/0005-painel-admin.md). Rota do site:
`/admin`. Só existe uma conta (a sua); não há cadastro público.

## Como ligar (quando o site estiver no ar)

Na hospedagem, defina como **segredos do servidor da API** (nunca no GitHub nem
no chat):

| Variável             | O que é                                                                         |
| -------------------- | ------------------------------------------------------------------------------- |
| `BETTER_AUTH_SECRET` | Texto aleatório com pelo menos 32 caracteres (ex.: `openssl rand -base64 32`).  |
| `BETTER_AUTH_URL`    | Endereço público da API, com `https://` em produção.                            |
| `ADMIN_SETUP_CODE`   | Código que você inventa (16+ caracteres) para o primeiro acesso.                |
| `API_CORS_ORIGINS`   | Só se o site estiver em outro endereço (na Railway, site e API são o mesmo).    |
| `ANTHROPIC_API_KEY`  | Opcional, só se a proposta 0004 for aprovada. O painel só mostra se ela existe. |

Sem `BETTER_AUTH_SECRET` e `BETTER_AUTH_URL` o painel fica desligado (`/admin` e
`/auth` respondem 503) e o resto do site funciona normalmente.

## Primeiro acesso

1. Abra `/admin`. Enquanto não houver conta, aparece "Primeiro acesso".
2. Digite o código, seu nome, e-mail e uma senha de 12 caracteres ou mais.
3. A conta é criada uma única vez. Depois disso, remova `ADMIN_SETUP_CODE` da
   hospedagem.

Proteções: código comparado em tempo constante; no máximo 10 códigos errados
por hora; criação recusada se já houver conta.

## O que o painel mostra

- **Saúde do sistema:** último sinal do worker, último ciclo de cada estratégia,
  lacunas de dados abertas e espaço usado no banco (alerta a partir de 80%).
- **Resumos em linguagem simples:** modo "Regras fixas" (grátis). A opção de IA
  aparece bloqueada, com o motivo, até a proposta 0004 ser aprovada e
  implementada. Modelo, teto mensal e política ficam guardados para depois.
- **Gastos com IA:** vazio enquanto a IA estiver desligada.
- **Histórico de alterações:** cada mudança de configuração, com valor antigo,
  novo, quem e quando. Um trigger no banco recusa `UPDATE` e `DELETE`.

## Segurança

- Biblioteca de login: Better Auth `1.7.29` (fixa), modo mínimo, adaptador Prisma.
- Senha guardada só como hash scrypt. Sessão de 7 dias em cookie `httpOnly`,
  `SameSite=Lax`, `Secure` em produção.
- Limite de tentativas de login da biblioteca, ligado por padrão em produção.
  Atrás de proxy, conferir na Fase 6 qual cabeçalho traz o IP real.
- Telemetria da biblioteca desligada (`telemetry: { enabled: false }`). Não
  defina `BETTER_AUTH_TELEMETRY`.
- Respostas do painel com `Cache-Control: no-store`. CORS com credenciais só
  para as origens de `API_CORS_ORIGINS`.

Observação sobre cookies: `SameSite=Lax` exige que o site e a API fiquem no
mesmo domínio (ex.: `exemplo.com` e `api.exemplo.com`). Isso entra na decisão
de hospedagem.

## Rotas da API

| Rota                           | Acesso  | Conteúdo                                   |
| ------------------------------ | ------- | ------------------------------------------ |
| `GET /admin/setup`             | público | Se o primeiro acesso está pendente         |
| `POST /admin/setup`            | público | Cria a conta (código, nome, e-mail, senha) |
| `POST /auth/sign-in/email`     | público | Login (biblioteca)                         |
| `POST /auth/sign-out`          | sessão  | Sair                                       |
| `GET /admin/me`                | sessão  | Nome e e-mail                              |
| `GET /admin/status`            | sessão  | Saúde do sistema                           |
| `GET /admin/universe?segment=` | sessão  | Seleção vigente de uma seção (ver abaixo)  |
| `GET /admin/settings`          | sessão  | Configuração atual e disponibilidade da IA |
| `PUT /admin/settings/:key`     | sessão  | Altera e registra no histórico             |
| `GET /admin/changes?limit=`    | sessão  | Histórico, do mais novo para o mais antigo |

O cartão **Moedas acompanhadas** (`GET /admin/universe`) mostra a seleção
vigente (quantas moedas, quantas passaram nos critérios, versão dos critérios,
se Futures estava disponível), quem entrou e quem saiu na última seleção com o
motivo, a lista com o volume mediano diário, a última tentativa de atualização
(com os motivos, se foi recusada) e a próxima atualização agendada.

O cartão **Ações tokenizadas acompanhadas** (`?segment=TOKENIZED_STOCK`) mostra
o mesmo para a seção de ações e avisa quando aparece um par novo com cara de
ação tokenizada que ainda não está na lista oficial (`pendingClassification`):
ele fica fora das duas seções até a lista ser revisada.

## Banco

Migração `20261207224013_admin_panel`: seis tabelas novas (`auth_user`,
`auth_session`, `auth_account`, `auth_verification`, `app_setting`,
`setting_change`), sem mudar nenhuma existente. Aplicada no PostgreSQL
local e, com autorização, no Supabase em 2026-12-08 (estrutura conferida idêntica
à local; `anon` e `authenticated` sem acesso).
