# Proposta 0005 — Painel do administrador

- Status: **aprovada (A1–A5) em 2026-12-07 e implementada** — ver [docs/admin.md](../admin.md). Migração aplicada no Supabase com autorização em 2026-12-08.
- Data: 2026-12-07
- Nada desta proposta foi instalado. Custo: **zero** (biblioteca gratuita, MIT;
  tabelas pequenas no mesmo banco).

## 1. O que é, em palavras simples

Uma área fechada do site, em `/admin`, onde só você entra com e-mail e senha.
Nela você vê se o sistema está saudável e escolhe como os resumos são feitos:
hoje por regras (grátis); no futuro, por IA, quando você decidir.

## 2. O que o painel mostra

| Seção         | Conteúdo                                                                                                                                                                                                                              |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Saúde         | Último sinal do worker, horário da última análise por estratégia, ativos com dados atrasados, espaço usado no banco frente ao limite do plano Free.                                                                                   |
| Resumos       | Modo atual: **Regras (grátis)**. Opção **IA** aparece desligada, com o motivo ("proposta 0004 não aprovada" ou "chave não configurada"). Quando liberada: provedor, modelo, teto de gasto mensal e política (quais análises usam IA). |
| Gastos com IA | Quantas interpretações foram feitas e o custo estimado no mês. Fica vazio enquanto a IA estiver desligada.                                                                                                                            |
| Histórico     | Toda mudança de configuração: o quê, de qual valor para qual, quem e quando. Não dá para apagar pelo painel.                                                                                                                          |

O painel **não** executa ordens, **não** mexe nas regras do motor e **não**
apaga dados.

## 3. Segurança

- **Sem cadastro público.** Só existe a conta do administrador.
- **Primeiro acesso por código.** Enquanto não houver administrador, a página
  `/admin/primeiro-acesso` pede um código. Esse código é um segredo que **você**
  cria no painel da hospedagem (`ADMIN_SETUP_CODE`). Depois que a conta é criada,
  a página deixa de funcionar. Nem o código nem a senha passam pelo chat ou pelo
  GitHub.
- **Chave da IA nunca é digitada no painel.** Ela fica como segredo do servidor
  (`ANTHROPIC_API_KEY`, se a 0004 for aprovada). O painel só mostra
  "configurada" ou "não configurada".
- **Senha protegida.** Guardada só como hash (scrypt, padrão da biblioteca).
  Sessão em cookie `httpOnly`, `sameSite=lax`, `secure` em produção.
- **Limite de tentativas.** A biblioteca bloqueia tentativas repetidas de login
  (ativo por padrão em produção).
- **Sem telemetria.** A biblioteca tem envio de estatísticas de uso desligado por
  padrão; vamos deixar `telemetry: { enabled: false }` explícito.

## 4. Biblioteca de login (versão verificada)

| Pacote        | Versão   | Por quê                                                                                                                                         |
| ------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `better-auth` | `1.7.29` | Estável (não é RC nem beta), MIT, publicada em 2026-11-28. A `1.7.30` saiu hoje; prefiro a anterior, já com alguns dias de uso, fixada sem `^`. |

Compatibilidade conferida no registro npm e no código do pacote:

- Prisma: aceita `prisma` e `@prisma/client` `^5 || ^6 || ^7` (usamos `7.10.1`).
- Zod: depende de `^4.6.6` (usamos `4.6.7`).
- Hono `4.13.23`: a biblioteca expõe um handler padrão `Request → Response`,
  montado em `/api/auth/*`.
- Adaptador Prisma: `@better-auth/prisma-adapter` `1.7.29`, já incluído.
- A ferramenta de linha de comando `@better-auth/cli` (`1.4.21`) é mais antiga que
  a biblioteca; **não** vamos usá-la. As tabelas serão escritas à mão no
  `schema.prisma`, seguindo o formato do pacote.
- Variáveis novas: `BETTER_AUTH_SECRET` (mínimo de 32 caracteres, aleatório) e
  `BETTER_AUTH_URL`. Ficam só no servidor.

Observação: o site da documentação (better-auth.com) está bloqueado neste
ambiente. As opções acima foram conferidas no código publicado no npm. Antes de
instalar, confiro de novo.

## 5. Tabelas novas (só acréscimos)

| Tabela              | Para quê                                                      |
| ------------------- | ------------------------------------------------------------- |
| `auth_user`         | A conta do administrador                                      |
| `auth_session`      | Sessões de login                                              |
| `auth_account`      | Hash da senha                                                 |
| `auth_verification` | Tokens temporários da biblioteca                              |
| `app_setting`       | Configurações do painel (chave, valor, quem e quando alterou) |
| `setting_change`    | Histórico de alterações, só inclusão                          |

Nenhuma tabela existente muda. A migração pode ser desfeita removendo as seis
tabelas novas. Ocupam poucos KB. Primeiro roda no banco local e nos testes;
**no Supabase só com sua autorização separada**.

## 6. Limite importante

Hoje o CryptoRadar roda só aqui no ambiente de desenvolvimento. O painel será
construído e testado agora, mas **você só consegue entrar nele quando o site
estiver no ar** (item 3, hospedagem). Até lá, mostro capturas de tela.

## 7. Decisões para você

| #   | Decisão                                                                   |
| --- | ------------------------------------------------------------------------- |
| A1  | Instalar `better-auth` `1.7.29` na API                                    |
| A2  | Uma única conta de administrador, sem cadastro público                    |
| A3  | Primeiro acesso por código que você define na hospedagem                  |
| A4  | Criar as seis tabelas (local agora; Supabase só com autorização separada) |
| A5  | Conteúdo do painel como na seção 2 (IA visível, mas desligada até a 0004) |
