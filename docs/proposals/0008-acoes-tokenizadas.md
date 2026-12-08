# Proposta 0008 — Ações tokenizadas (bStocks)

- Status: **aprovada (S1 a S5) e implementada** em 2026-12-08
- Data: 2026-12-08
- Migração `20261208133949_tokenized_stocks` aplicada no PostgreSQL local e,
  com autorização, no Supabase em 2026-12-08 (estrutura idêntica à local).
- Regras em [docs/universe.md](../universe.md#ações-tokenizadas-seção-separada).

## 1. O que são

A Binance negocia desde 11/06/2026 os **bStocks**: versões tokenizadas de ações e
ETFs americanos, cotadas em USDT e negociadas 24 horas por dia no Spot. Segundo
as notas de lançamento:

- são emitidos pela **BTech Holdings Limited**, empresa do grupo Binance;
- **não dão posse direta da ação**: representam um direito sobre ações mantidas
  pelo emissor (lastro 1:1);
- **só estão disponíveis em algumas jurisdições**, e a lista muda com o tempo.

Fontes: [anúncio de lançamento](https://www.binance.com/en-NG/square/post/06-10-2026-binance-launches-bstocks-supports-1-1-tokenization-of-select-us-stocks-and-etfs-and-24-7-trading-on-binance-spot-332572456768258),
[página bStocks da Binance](https://www.binance.com/learn/bstocks),
[primeiros pares](https://coingape.com/binance-lists-circle-nvidia-tesla-bstocks-trading-pairs-is-spacex-next/).

O CryptoRadar só mostraria **informação** sobre eles, como faz com as criptos.

## 2. Dados reais (Spot, 30 dias até 2026-12-08)

Pares com volume mediano diário de pelo menos US$ 2 mi:

| Par        | Ativo (pela sigla)          | Listado em | Volume/dia  | Observação              |
| ---------- | --------------------------- | ---------- | ----------- | ----------------------- |
| NVDABUSDT  | NVIDIA                      | 2026-06-11 | US$ 58,7 mi |                         |
| SOXLBUSDT  | ETF de semicondutores 3x    | 2026-07-07 | US$ 46,0 mi | **alavancado: excluir** |
| SPCXBUSDT  | SpaceX                      | 2026-06-12 | US$ 21,1 mi |                         |
| MUBUSDT    | Micron                      | 2026-06-11 | US$ 15,0 mi |                         |
| SNDKBUSDT  | Sandisk                     | 2026-06-11 | US$ 13,0 mi |                         |
| MSTRBUSDT  | Strategy (MicroStrategy)    | 2026-06-23 | US$ 12,5 mi |                         |
| CRCLBUSDT  | Circle                      | 2026-06-11 | US$ 12,2 mi |                         |
| ANTBUSDT   | a confirmar                 | 2026-11-19 | US$ 11,3 mi | só 19 dias de dados     |
| GOOGLBUSDT | Alphabet (Google)           | 2026-07-07 | US$ 9,9 mi  |                         |
| KORUBUSDT  | ETF Coreia 3x (a confirmar) | 2026-07-22 | US$ 9,0 mi  | **alavancado: excluir** |
| SOXSBUSDT  | ETF semicondutores inverso  | 2026-07-29 | US$ 8,0 mi  | **inverso: excluir**    |
| QQQBUSDT   | ETF Nasdaq-100              | 2026-06-30 | US$ 7,8 mi  |                         |
| SKHYBUSDT  | SK hynix (a confirmar)      | 2026-07-13 | US$ 7,0 mi  |                         |
| INTCBUSDT  | Intel                       | 2026-06-23 | US$ 6,7 mi  |                         |
| TQQQBUSDT  | ETF Nasdaq 3x               | 2026-07-22 | US$ 4,8 mi  | **alavancado: excluir** |
| NBISBUSDT  | Nebius                      | 2026-07-07 | US$ 3,9 mi  |                         |
| TSLABUSDT  | Tesla                       | 2026-06-11 | US$ 2,6 mi  |                         |

Sem os alavancados/inversos sobram cerca de 12. Volume no fim de semana cai a um
terço ou menos (ex.: NVIDIA US$ 75 mi em dia útil, US$ 20 mi no sábado e domingo).

**Identificação:** a Binance não marca bStocks no `exchangeInfo`. O padrão do nome
(terminar em `B`) também pega criptomoedas (BNB, ARB) e há siglas ambíguas na
lista (ex.: ANTB, BNCB, QNTB). Por isso a classificação tem de vir de uma **lista
explícita**, conferida nos anúncios oficiais de listagem, com data e fonte de
cada item. Nada é classificado por adivinhação.

## 3. O que o motor consegue analisar

O motor precisa de até 450 candles por timeframe (média de 200 períodos). Com
cerca de 6 meses de dados:

| Estratégia | Timeframes | Situação hoje                                                  |
| ---------- | ---------- | -------------------------------------------------------------- |
| Day        | 1h e 15m   | Histórico suficiente: análise completa                         |
| Swing      | 1d e 4h    | 1d tem ~180 candles de 450: **parcial ou dados insuficientes** |
| Position   | 1w e 1d    | ~26 candles semanais: **dados insuficientes** por vários anos  |

O motor já marca isso sozinho (status `PARTIAL` / `INSUFFICIENT_DATA`); não
inventamos dado nem mudamos o motor para ações. Os números exatos serão
medidos na implementação.

## 4. Proposta

- **S1 — Seção separada.** Uma aba "Ações tokenizadas" no radar, separada das
  50 criptos. As ações **nunca** entram no ranking das criptos.
- **S2 — Lista explícita versionada** de bStocks (`TOKENIZED_STOCK_BASE_ASSETS`),
  com fonte de cada item. A seleção das criptos passa a excluir esses pares
  (motivo `TOKENIZED_STOCK`), o que também resolve o prazo de junho de 2027.
  Par novo terminado em `B` e listado depois de 11/06/2026 que não esteja em
  nenhuma lista gera **aviso no painel** para revisão, sem entrar sozinho.
- **S3 — Critérios próprios (v1.0.0):** até **10** ativos; volume mediano
  ≥ US$ 2 mi e ≥ 10 mil negócios/dia (os mesmos das criptos); **90 dias** de
  histórico no lugar de 365; **exclusão de ETFs alavancados e inversos** por
  lista explícita (SOXL, SOXS, TQQQ, SQQQ, KORU e semelhantes); mesmas travas
  de sanidade, ajustadas (mínimo de 5 elegíveis). Atualização semanal junto com
  as criptos.
- **S4 — Avisos.** Na aba e em cada ativo: "Título tokenizado emitido pela BTech
  Holdings (grupo Binance). Não dá posse direta da ação. Disponibilidade depende
  do país. Fora do horário da bolsa americana, o preço pode se afastar da ação."
  Mais o aviso geral de que o CryptoRadar é só informativo.
- **S5 — Sem Futures** para ações nesta etapa.

## 5. O que muda no banco (precisa de aprovação)

Só acréscimos, como nas anteriores:

- `universe_snapshot.segment` (`CRYPTO` | `TOKENIZED_STOCK`, padrão `CRYPTO`
  para as seleções existentes) e o índice "uma seleção vigente" passa a ser
  **por segmento**;
- `instrument.asset_class` (`CRYPTO` | `TOKENIZED_STOCK`), para a API e o site
  separarem as abas.

Aplicação no Supabase de novo só com autorização separada.

## 6. Hospedagem

Com a decisão de ficar por enquanto só no GitHub Pages, **nada roda ao vivo**: o
site no GitHub mostra uma foto congelada de dados reais. Depois de implementado,
eu coleto os dados reais aqui (banco local), gero uma foto nova com a aba de
ações e publico no GitHub Pages. Ela não se atualiza sozinha.

## 7. Riscos

- Lista de bStocks precisa de manutenção a cada listagem nova (o aviso do S2
  ajuda, mas a decisão é humana).
- Análises Swing e Position das ações ficam fracas por muito tempo (seção 3).
- Questão regulatória: mostrar informação sobre títulos tokenizados é diferente
  de oferecê-los, mas os avisos do S4 são indispensáveis.
- Mais 10 ativos aumentam o banco em cerca de 20% (estimativa a medir), num
  Supabase Free que já tinha projeção de 80–90% no primeiro ano.

## 8. Complexidade

Média: lista e critérios (pequeno), migração (pequeno), seleção por segmento no
worker (médio), API e aba no site (médio), testes e foto nova (médio).

## 9. Decisões

| #   | Decisão                                                              |
| --- | -------------------------------------------------------------------- |
| S1  | Aba separada, fora do ranking das criptos                            |
| S2  | Lista explícita com fonte + aviso de pares novos não classificados   |
| S3  | Até 10; US$ 2 mi; 10 mil negócios; 90 dias; sem alavancados/inversos |
| S4  | Textos de aviso da seção 4                                           |
| S5  | Migração da seção 5 (local; Supabase só com autorização)             |
