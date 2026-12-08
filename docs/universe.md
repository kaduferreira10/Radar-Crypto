# Seleção das moedas acompanhadas (universo)

Implementa a [proposta 0007](proposals/0007-universo-spot.md). Código em
`packages/binance/src/universe/` (`select.ts` puro, `collect.ts` busca os dados).
Critérios versionados: **v2.2.0** (criptomoedas) e **v1.1.0** (ações
tokenizadas, seção própria; ver [abaixo](#ações-tokenizadas-seção-separada)). Toda mudança de regra ou valor muda a versão,
e a versão vai gravada junto com cada seleção.

Histórico de versões:

- **2.2.0** (2026-12-08): ações tokenizadas da lista explícita saem do ranking
  das criptomoedas (`TOKENIZED_STOCK`); par novo com cara de ação tokenizada e
  fora das listas fica de fora até ser revisado (`PENDING_CLASSIFICATION`)
  ([proposta 0008](proposals/0008-acoes-tokenizadas.md)).
- **2.1.0** (2026-12-08): volume mediano mínimo de US$ 5 mi para **US$ 2 mi**,
  decidido após a simulação real (com US$ 5 mi só 35 moedas passavam).
- **2.0.0** (2026-12-07): seleção só com Spot (proposta 0007). Nunca entrou em
  produção.

## Princípio

A escolha usa **somente dados públicos do Spot** da Binance. Futures é opcional:
quando disponível, o perpétuo de mesmo símbolo é apenas **associado** a quem já
foi escolhido, para os fatores de derivativos. Ele nunca decide quem entra.
Bloqueio de Futures (HTTP 451) não impede a seleção.

## Critérios, na ordem em que são aplicados

| #   | Regra                                                                                                                                   | Motivo gravado             |
| --- | --------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| 1   | Cotado em USDT (um par por moeda)                                                                                                       | (fora do escopo)           |
| 2   | `status = TRADING`, `isSpotTradingAllowed` e `SPOT` nas permissões (quando informadas)                                                  | `SPOT_NOT_TRADING`         |
| 3   | Fora da lista de stablecoins, moedas fiduciárias e ouro (`DEFAULT_EXCLUDED_BASE_ASSETS`)                                                | `EXCLUDED_BASE_ASSET`      |
| 4   | Fora da lista de versões embrulhadas/staking de outra moeda: WBTC, WBETH, BETH, BNSOL                                                   | `WRAPPED_ASSET`            |
| 5   | Não é token alavancado: sufixo UP/DOWN ou BULL/BEAR **com o par irmão listado** (BTCUP só sai porque existe BTCDOWN; JUP não é afetado) | `LEVERAGED_TOKEN`          |
| 5a  | Não é ação tokenizada da lista `TOKENIZED_STOCKS` (`packages/binance/src/universe/tokenized-stocks.ts`)                                 | `TOKENIZED_STOCK`          |
| 5b  | Par novo terminado em `B`, com primeiro candle a partir de 11/06/2026 e fora das listas: fica de fora até ser classificado              | `PENDING_CLASSIFICATION`   |
| 6   | Primeiro candle diário há pelo menos **365 dias**                                                                                       | `INSUFFICIENT_HISTORY`     |
| 7   | Os **30 dias** anteriores completos e fechados                                                                                          | `INCOMPLETE_VOLUME_WINDOW` |
| 8   | Nenhum dia da janela com volume zero                                                                                                    | `ZERO_VOLUME_DAY`          |
| 9   | Não se comporta como stablecoin: todos os fechamentos entre 0,97 e 1,03 **e** variação diária mediana ≤ 1%                              | `PEGGED_PRICE`             |
| 10  | Volume diário **mediano** ≥ **US$ 2 milhões**                                                                                           | `LOW_VOLUME`               |
| 11  | Número mediano de negócios por dia ≥ **10 mil**                                                                                         | `LOW_TRADES`               |
| 12  | Ranking pelo volume mediano (empate: ordem alfabética). Entram as **50** primeiras.                                                     | `BELOW_CUTOFF`             |

**Histerese:** quem já está no universo **permanece** enquanto estiver entre os
**60** primeiros elegíveis. Novatos só entram até completar 50. Evita que a
moeda da 50ª posição entre e saia toda semana.

**Menos de 50 elegíveis:** o universo fica menor. Nunca é completado com quem
não passou nos critérios.

**Perpétuo (opcional):** associado se existir com o mesmo símbolo (ou alias
explícito), estiver `TRADING` e tiver pelo menos 90 dias. Caso contrário a moeda
segue só com Spot. `requirePerpetual: true` reproduz o critério antigo.

## Travas de sanidade (antes de trocar a seleção vigente)

Uma seleção nova é **recusada**, e a vigente continua valendo, se:

- houver menos de **30** elegíveis; ou
- mais de **50%** das moedas vigentes saírem de uma vez.

A primeira seleção (sem vigente) só passa pela primeira regra.

## O que fica gravado

Cada seleção vira uma linha em `universe_snapshot` (critérios com a versão,
motivo de cada exclusão, número de elegíveis, `method` = `SPOT_ONLY` ou
`SPOT_WITH_PERPETUAL`, e `changes` = quem entrou, quem saiu com o motivo e quem
ficou em relação à seleção anterior). Os membros ficam em `universe_member`, com
o perpétuo opcional. A seleção anterior nunca é apagada: só deixa de ser a
vigente. A data do primeiro candle diário de cada par escolhido fica em
`instrument.first_daily_open_time`, para não ser consultada de novo.

## Quando a seleção roda (worker)

- **Sem seleção vigente** (primeira vez): logo ao iniciar o worker; se falhar,
  nova tentativa a cada 30 minutos.
- **Toda segunda-feira às 00:30 UTC.** Se o worker estava parado no horário,
  roda assim que ele voltar.
- Recusada pelas travas: a vigente continua valendo até a semana seguinte.
- Futures desligado ou bloqueado (HTTP 451): a seleção sai `SPOT_ONLY` e as
  análises seguem só com Spot até a seleção seguinte.

Detalhes da troca da lista sem parar a coleta em [docs/ingestion.md](ingestion.md#troca-da-lista-sem-parar-a-coleta).

## Custo na Binance

`exchangeInfo` (peso 20) + 2 por candidato para a janela de 30 dias + 2 por
candidato cuja data de listagem ainda não é conhecida. Moedas recentes demais não
têm a janela buscada. Limite publicado pela Binance: 6.000 de peso por minuto.

## Simulação com dados reais (2026-12-07)

`packages/binance/src/scripts/universe-dry-run.ts`, somente leitura, sem banco:

- 3.763 pares no Spot; 520 candidatos após os filtros baratos; **1.798 de peso**
  em 139 s (com o limitador em metade do limite publicado).
- Com os critérios v2.0.0 (US$ 5 mi) eram **35 elegíveis**; com os v2.1.0
  (US$ 2 mi) são **55**, então as 50 vagas são preenchidas. Sensibilidade
  (elegíveis):

| negócios/dia \ volume mediano | US$ 1 mi | 2 mi | 5 mi | 10 mi | 20 mi |
| ----------------------------- | -------- | ---- | ---- | ----- | ----- |
| 5 mil                         | 88       | 55   | 35   | 22    | 13    |
| 10 mil                        | 86       | 55   | 35   | 22    | 13    |
| 20 mil                        | 63       | 53   | 35   | 22    | 13    |

- Excluídos: 334 por volume baixo, 257 sem negociação (inclui os antigos tokens
  alavancados, já deslistados), 151 com histórico curto, 13 stablecoins/fiat/ouro,
  3 embrulhados.

### Validação do fluxo completo (2026-12-08)

`refreshUniverse` contra o Spot real, gravando no banco de **teste local**:
**55 elegíveis, 50 escolhidas**, `SPOT_ONLY`, peso 1.796 na primeira seleção e
1.696 na segunda (as datas de primeiro candle dos membros já estavam gravadas).
Lista: BTC, ETH, SOL, ZEC, XRP, BNB, NEAR, PEPE, UNI, DOGE, TRX, ENA, SUI, LINK,
ADA, LTC, TAO, AVAX, AAVE, WLD, INJ, PUMP, ARB, QNT, TRUMP, FET, ZRO, XLM, ASTER,
WLFI, BCH, ONDO, HBAR, MMT, INIT, XPL, FIL, ICP, PENGU, DOT, DASH, JUP, RENDER,
APT, STRK, ETHFI, POL, JST, TIA, SKY. A segunda seleção, logo em seguida, não
mudou nada.

Só as datas dos **membros** ficam gravadas (`instrument` só existe para quem é
acompanhado), então os demais candidatos ainda custam 2 de peso por semana.
Cerca de 1.700 de peso por semana é pouco perto do limite de 6.000 por minuto.

## Decisões tomadas após a simulação

1. **Limite de volume: US$ 2 mi** (versão 2.1.0). Com US$ 5 mi só 35 moedas
   passavam. Com US$ 2 mi passam 55 e a 50ª posição fica perto de US$ 2,6 mi/dia.
2. **Ações tokenizadas: adiadas** (decisão substituída em 2026-12-08 pela
   [proposta 0008](proposals/0008-acoes-tokenizadas.md): seção separada, ver
   abaixo). A Binance lista ações e ETFs tokenizados
   (ex.: `NVDABUSDT`, `GOOGLBUSDT`, `QQQBUSDT`), todos listados a partir de julho
   de 2026. Eles **não entram no ranking das criptomoedas**:
   - hoje ficam fora pela regra de 365 dias de histórico;
   - o `exchangeInfo` não traz nenhum campo que os identifique, e o sufixo
     `BUSDT` também aparece em criptomoedas (`BNBUSDT`, `ARBUSDT`), então
     identificá-los exige uma lista explícita e revisada;
   - o volume cai muito no fim de semana (bolsa americana fechada), o que
     distorce indicadores feitos para um mercado 24 horas;
   - alguns são ETFs alavancados ou inversos (ex.: SOXL, SOXS).

   **Prazo:** antes de **junho de 2027** (quando os primeiros completam 365 dias)
   é preciso aprovar uma proposta própria: uma seção separada "Ações
   tokenizadas", com lista explícita, limite próprio, exclusão de ETFs
   alavancados e regras para o horário de mercado; ou uma lista de exclusão para
   que continuem fora. Sem isso, os mais negociados entrariam no ranking das
   criptomoedas a partir de julho de 2027.

## Ações tokenizadas (seção separada)

Implementa a [proposta 0008](proposals/0008-acoes-tokenizadas.md). bStocks são
títulos tokenizados de ações e ETFs americanos emitidos pela BTech Holdings
(grupo Binance), negociados no Spot desde 11/06/2026. Ficam numa **seleção
própria** (`universe_snapshot.segment = 'TOKENIZED_STOCK'`), com uma seleção
vigente por seção, e **nunca** entram no ranking das criptomoedas.

- **Lista explícita** (`TOKENIZED_STOCKS`): cada par com nome, tipo (ação, ETF,
  ETF alavancado ou "a revisar") e a fonte da listagem. O `exchangeInfo` não
  identifica ações tokenizadas, por isso a lista é mantida à mão.
- **Critérios v1.1.0** (v1.0.0 + evento corporativo, 2026-12-08): só pares da lista (o resto: `OUT_OF_SCOPE`); ETFs
  alavancados ou inversos saem (`LEVERAGED_TOKEN`); itens "a revisar" saem
  (`PENDING_CLASSIFICATION`); **90 dias** de histórico; volume mediano
  ≥ US$ 2 mi e ≥ 10 mil negócios/dia; até **10** ativos (histerese até a 12ª
  posição).
- **Evento corporativo** (desde v1.1.0, [proposta 0009](proposals/0009-eventos-corporativos.md)):
  se, nos últimos **90 dias**, algum dia fechou ou abriu mais de **40%** longe
  do fechamento anterior, a ação sai (`CORPORATE_EVENT`) e só volta quando o
  salto ficar para trás dos 90 dias. A Binance não ajusta o histórico após um
  desdobramento, e o salto distorceria os indicadores. Caso real: SNDKBUSDT em
  20/11/2026 (748,96 → 81,01), fora até ~18/02/2027. A proporção do
  desdobramento não é estimada.
- **Vela cortada por parada de negociação** (todas as seções): aceita e
  registrada no log (`vela cortada por parada de negociação`), em vez de recusar
  a resposta inteira; só conta como fechada depois do fim normal do intervalo.
- **Travas:** mínimo de **5** elegíveis; no máximo 50% saindo de uma vez.
- **Sem Futures** nesta etapa (seleção sempre `SPOT_ONLY`).
- **Par novo não classificado:** aparece como aviso no painel do administrador
  e fica fora das duas seções até a lista ser revisada (nova versão dos critérios).
- **Mesmo horário** das criptos (segunda 00:30 UTC), job
  `universe:refresh:stocks`. Uma seção recusada não impede a outra.
- **Histórico curto:** o motor precisa de 450 velas por timeframe. Com cerca de
  6 meses de dados (medido em 2026-12-08), Day sai completa; Swing sai com
  cobertura menor (65–75%, os indicadores longos ficam de fora); Position fica
  com dados insuficientes até acumular histórico. O site explica isso na aba.

### Revisão dos pares não classificados (2026-12-08, dados reais)

Na seleção real havia **95 pares** terminados em `B`, listados depois de
11/06/2026 e fora das listas (`PENDING_CLASSIFICATION`): Apple, Amazon,
Broadcom, TSMC etc. Medidos com os critérios das ações (30 dias, 90 de histórico):

- só **3** passariam em volume e negócios: KORUB (US$ 9,0 mi/dia), SOXSB
  (US$ 8,0 mi) e TQQQB (US$ 4,8 mi). São **ETFs alavancados 3×** (SOXS ainda
  inverso), que a regra S3 exclui de qualquer forma;
- todos os outros ficam abaixo de US$ 2 mi/dia (o maior, MRVLB, com US$ 1,3 mi).

Conclusão: nenhum par sem classificação muda a seção de ações hoje, e nenhum
afeta as criptomoedas antes de completar 365 dias (a partir de junho de 2027).
Por isso a lista não foi ampliada agora; cada novo item exige uma fonte. Refazer
esta medição quando o aviso do painel mostrar pares novos com volume alto.
