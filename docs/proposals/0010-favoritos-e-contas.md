# Proposta 0010 — Favoritos, preferências e contas de usuário (Fase 5)

- Status: **aprovada (F1 a F5) em 2026-12-08; etapa 5A implementada**
  ([docs/web.md](../web.md#favoritos-e-preferências-proposta-0010-etapa-5a)).
  Etapa 5B adiada até a decisão de hospedagem.
- Data: 2026-12-08
- Nada foi implementado. A etapa recomendada agora (5A) **não muda o banco**,
  não instala nada e não tem custo.

## 1. O que é, em palavras simples

A Fase 5 do roadmap prevê "autenticação, favoritos e preferências". Na prática,
o visitante quer três coisas:

1. **Marcar os ativos que acompanha** (favoritos) e ver só eles.
2. **Abrir o site do jeito que prefere** (por exemplo, já em Swing ou já na aba
   de ações).
3. **Ter isso no celular e no computador** ao mesmo tempo.

Os itens 1 e 2 **não precisam de conta**: podem ficar guardados no próprio
navegador. Só o item 3 exige conta de usuário, e conta traz custos e
obrigações que hoje não temos como cumprir. Por isso a proposta divide a fase
em duas etapas.

## 2. Recomendação

| Etapa  | O que é                                             | Depende de                          | Custo                         |
| ------ | --------------------------------------------------- | ----------------------------------- | ----------------------------- |
| **5A** | Favoritos e preferências guardados no navegador     | nada (funciona até na demonstração) | zero                          |
| **5B** | Contas de usuário, para sincronizar entre aparelhos | hospedagem (0006) e envio de e-mail | a definir (serviço de e-mail) |

**Fazer a 5A agora e deixar a 5B para depois da decisão de hospedagem.**

## 3. Etapa 5A — no navegador, sem conta

### O que o visitante ganha

- **Estrela de favorito** em cada linha do radar e na página do ativo.
- **Filtro "Favoritos"** no radar, ao lado de Todas / Alta / Baixa / Neutro.
- **Lista dos favoritos que saíram da seleção.** Quem sai da lista semanal some
  do radar (regra atual). O favorito não é apagado: aparece num bloco "Fora da
  seleção atual", com link para a página e o histórico do ativo.
- **Preferências:** estratégia e seção com que o radar abre (Day/Swing/Position;
  Criptomoedas/Ações tokenizadas). Hoje o padrão fixo é Swing e Criptomoedas.
- **Exportar e importar** os favoritos num arquivo, para levar a outro aparelho
  ou guardar uma cópia. Esse é o substituto simples da sincronização.

### Como funciona

- Tudo fica no `localStorage` do navegador, numa chave versionada
  (`cryptoradar:prefs:v1`). **Nada sai do aparelho**: nenhum dado pessoal,
  nenhum cookie novo, nenhuma chamada nova à API.
- O conteúdo é validado ao ler (com o Zod, que o site já usa). Dado corrompido
  ou de formato desconhecido é ignorado, e o site volta ao padrão sem quebrar.
- Limite de 200 favoritos, para o arquivo e a chave ficarem pequenos.
- O endereço da página continua mandando: um link com `?estrategia=day` abre em
  Day mesmo que a preferência seja Swing.
- Funciona igual no site ao vivo e na demonstração do GitHub Pages.

### Limites (ditos no próprio site)

- Não sincroniza sozinho entre aparelhos (para isso, exportar e importar).
- Limpar os dados do navegador apaga os favoritos.
- Navegação anônima não guarda nada depois de fechada.

### O que a 5A **não** faz

- **Sem alertas ou notificações** de preço ou de mudança de direção. Um alerta
  do tipo "BTC virou Alta" funcionaria como sinal de compra, o que o produto
  evita. Se um dia for desejado, precisa de proposta própria.
- Sem recomendação baseada nos favoritos.
- Sem mudança no motor, na API ou no banco.

### Trabalho

Pequeno a médio: um módulo de preferências com testes, estrela e filtro no
radar, estrela na página do ativo, uma página simples "Preferências" com
exportar/importar, testes do site e atualização da demonstração. Nenhuma
dependência nova.

## 4. Etapa 5B — contas de usuário (para depois)

Fica registrada aqui para a decisão futura. **Nada disso será feito sem nova
aprovação.**

### O que já existe

O painel do administrador já usa a biblioteca de login Better Auth `1.7.29`, com
cadastro público **desligado** e uma única conta. Conferido no pacote instalado,
a mesma versão oferece: confirmação de e-mail (`requireEmailVerification`),
recuperação de senha (`sendResetPassword`), exclusão de conta (`deleteUser`),
papéis de usuário (plugin `admin`) e captcha (plugin `captcha`, com Cloudflare
Turnstile, reCAPTCHA, hCaptcha e outros).

### O que precisaria ser decidido

| #   | Decisão                                                                                                                                                                                                                                                                            |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| U1  | **Cadastro aberto a qualquer pessoa ou só por convite.**                                                                                                                                                                                                                           |
| U2  | **Serviço de envio de e-mail.** A biblioteca não envia e-mails: precisamos fornecer o envio (confirmação de cadastro e recuperação de senha). Isso exige uma conta num serviço de e-mail e, provavelmente, um domínio próprio. Sem isso, quem esquecer a senha perde a conta.      |
| U3  | **Proteção de dados (LGPD).** Com contas, o site passa a guardar e-mails. Seriam necessários: política de privacidade, exclusão da conta pelo próprio usuário, exportação dos dados e prazo de guarda. O texto da política deve ser revisado por alguém com conhecimento jurídico. |
| U4  | **Separar o administrador dos usuários.** Hoje o painel só confere se há sessão aberta, o que é seguro porque não existe cadastro. **Antes** de abrir qualquer cadastro, o painel precisa passar a exigir o papel de administrador.                                                |
| U5  | **Proteção contra robôs:** captcha no cadastro, no login e na recuperação de senha.                                                                                                                                                                                                |
| U6  | **Banco:** tabelas novas e só aditivas (favoritos e preferências por usuário) e o campo de papel no usuário. Uso de espaço desprezível perto dos 500 MB do plano gratuito.                                                                                                         |
| U7  | **Levar os favoritos do navegador para a conta** no primeiro login.                                                                                                                                                                                                                |

Pré-requisitos: a API precisa estar no ar (proposta 0006) e, por causa do cookie
de login (`SameSite=Lax`), o site e a API precisam estar no mesmo domínio, como
já anotado em [docs/admin.md](../admin.md).

## 5. Riscos

- **5A:** baixo. O pior caso é o visitante perder os favoritos ao limpar o
  navegador; o site avisa e oferece o arquivo de cópia.
- **5B:** guardar dados pessoais aumenta a responsabilidade (vazamento, LGPD) e
  o trabalho de manutenção. Abrir o cadastro sem a decisão U4 deixaria qualquer
  pessoa entrar no painel. Esse é o motivo de a U4 vir antes de tudo.

## 6. Decisões para você

| #   | Decisão                                                                          |
| --- | -------------------------------------------------------------------------------- |
| F1  | Fazer agora a etapa 5A (no navegador, sem conta, sem custo, sem mudar o banco)   |
| F2  | Estrela de favorito, filtro "Favoritos" e bloco "Fora da seleção atual"          |
| F3  | Preferências: estratégia e seção com que o radar abre                            |
| F4  | Exportar e importar os favoritos em arquivo                                      |
| F5  | Adiar a etapa 5B (contas) até a decisão de hospedagem, com nova proposta (U1–U7) |
