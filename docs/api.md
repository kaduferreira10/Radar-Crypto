# API pública v1 (somente leitura)

A API é implementada em `apps/api` com Hono. Ela só **lê** o banco, nunca acessa
a Binance e não tem rotas de escrita. Toda resposta que contém análise leva o
campo `disclaimer` com `INFORMATIONAL_DISCLAIMER`. O score mede o
**alinhamento de evidências**, não a probabilidade de alta ou de lucro.

| Rota                                                         | Conteúdo                                                                                                                                                                                                                                                                 |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /health`                                                | Saúde da API e do banco                                                                                                                                                                                                                                                  |
| `GET /v1/meta`                                               | Versão do motor, hash e configuração completa (pesos e limiares), estratégias e último heartbeat do worker                                                                                                                                                               |
| `GET /v1/radar?strategy=…&direction=…&assetClass=…`          | Análise mais recente de cada ativo na estratégia. `assetClass` = `CRYPTO` (padrão) ou `TOKENIZED_STOCK`; as duas seções nunca se misturam. Vêm primeiro as que têm direção, depois as ordenadas por força (\|score\|). Inclui o último preço de 15m e a variação em 24h. |
| `GET /v1/assets/:symbol`                                     | Última análise de cada estratégia, com fatores, valores usados, janela de dados e contexto                                                                                                                                                                               |
| `GET /v1/assets/:symbol/history?strategy=…&limit=…&before=…` | Histórico de análises, do mais novo para o mais antigo. `limit` vai até 500; `before` serve para paginar.                                                                                                                                                                |
| `GET /v1/assets/:symbol/candles?interval=…&limit=…&before=…` | Candles fechados em ordem cronológica, como `[openTime, open, high, low, close, volume]`. `limit` vai até 1000.                                                                                                                                                          |

Rotas do painel do administrador (`/auth/*`, `/admin/*`): ver [docs/admin.md](admin.md).

## Regras

- **Só a seleção vigente.** O radar lista apenas ativos que estão numa seleção
  vigente (`universe_snapshot.is_active`). Quem saiu da lista não aparece mais
  no radar, mas o detalhe e o histórico continuam acessíveis para auditoria.
  Sem nenhuma seleção (modo de símbolos fixos), lista todos.
- **Ações tokenizadas.** Radar, detalhe do ativo e histórico trazem `assetDisclaimer`:
  o aviso próprio das ações tokenizadas (`TOKENIZED_STOCK_DISCLAIMER`) ou `null` para
  criptomoedas. Radar e detalhe trazem também `assetClass`.
- **Valores exatos.** Preços e volumes saem como **texto** decimal exato. Zeros à
  direita são removidos com `trim_scale`, sem alterar o valor.
- **tickSize.** O radar e o detalhe do ativo trazem `tickSize` (texto exato, sem
  notação exponencial, ou `null`) para o frontend formatar o preço sem inventar casas.
- **Ativos públicos.** Só ativos Spot com pelo menos uma análise da versão atual
  do motor. Os demais respondem 404.
- **Validação.** Os parâmetros são validados com Zod. Erros respondem 400 com
  `{ error: { code: 'VALIDATION_ERROR', issues } }`.
- **Cache.** As respostas usam `Cache-Control: public, max-age=30, stale-while-revalidate=60`,
  porque os dados só mudam no fechamento de candle.
- **CORS.** Só para as origens listadas em `API_CORS_ORIGINS`, com os métodos GET e
  HEAD e sem credenciais. Se a variável não estiver definida, não há cabeçalho CORS.
- **Resumo.** Cada análise do detalhe do ativo traz `summary`: texto em linguagem
  simples montado por regras fixas (`kind: 'rules'`, `version`), com listas a favor,
  contra, neutros e limitações. É `null` em análises que falharam. Ver
  [docs/interpretation.md](interpretation.md).
- **Consultas.** O SQL é fixo e parametrizado, e as consultas usam os índices de
  `analysis` e a chave primária de `candle`.

## Pendente antes do lançamento público (Fase 6)

- Monitoramento e alertas.

## Limite de requisições

`/v1/*` aceita `API_RATE_LIMIT_PER_MINUTE` requisições por minuto por IP (padrão
120; 0 desliga). Acima disso responde **429** `RATE_LIMITED` com `Retry-After`.
As respostas trazem `RateLimit-Limit`, `RateLimit-Remaining` e `RateLimit-Reset`.
O IP vem de `CLIENT_IP_HEADER` (Railway: `x-real-ip`) ou da conexão. Contagem em
memória, por processo. Ver [deploy-railway.md](deploy-railway.md).
