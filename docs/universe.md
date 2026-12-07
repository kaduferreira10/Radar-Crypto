# Seleção das moedas acompanhadas (universo)

Implementa a [proposta 0007](proposals/0007-universo-spot.md). Código em
`packages/binance/src/universe/` (`select.ts` puro, `collect.ts` busca os dados).
Critérios versionados: **v2.0.0**. Toda mudança de regra ou valor muda a versão,
e a versão vai gravada junto com cada seleção.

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
| 6   | Primeiro candle diário há pelo menos **365 dias**                                                                                       | `INSUFFICIENT_HISTORY`     |
| 7   | Os **30 dias** anteriores completos e fechados                                                                                          | `INCOMPLETE_VOLUME_WINDOW` |
| 8   | Nenhum dia da janela com volume zero                                                                                                    | `ZERO_VOLUME_DAY`          |
| 9   | Não se comporta como stablecoin: todos os fechamentos entre 0,97 e 1,03 **e** variação diária mediana ≤ 1%                              | `PEGGED_PRICE`             |
| 10  | Volume diário **mediano** ≥ **US$ 5 milhões**                                                                                           | `LOW_VOLUME`               |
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

## Custo na Binance

`exchangeInfo` (peso 20) + 2 por candidato para a janela de 30 dias + 2 por
candidato cuja data de listagem ainda não é conhecida. Moedas recentes demais não
têm a janela buscada. Limite publicado pela Binance: 6.000 de peso por minuto.

## Simulação com dados reais (2026-12-07)

`packages/binance/src/scripts/universe-dry-run.ts`, somente leitura, sem banco:

- 3.763 pares no Spot; 520 candidatos após os filtros baratos; **1.798 de peso**
  em 139 s (com o limitador em metade do limite publicado).
- **35 elegíveis** com US$ 5 mi e 10 mil negócios. Sensibilidade (elegíveis):

| negócios/dia \ volume mediano | US$ 1 mi | 2 mi | 5 mi | 10 mi | 20 mi |
| ----------------------------- | -------- | ---- | ---- | ----- | ----- |
| 5 mil                         | 88       | 55   | 35   | 22    | 13    |
| 10 mil                        | 86       | 55   | 35   | 22    | 13    |
| 20 mil                        | 63       | 53   | 35   | 22    | 13    |

- Excluídos: 334 por volume baixo, 257 sem negociação (inclui os antigos tokens
  alavancados, já deslistados), 151 com histórico curto, 13 stablecoins/fiat/ouro,
  3 embrulhados.

## Pontos em aberto

1. **Limite de volume.** Com US$ 5 mi há só 35 elegíveis (o alvo é 50). Com
   US$ 2 mi seriam 55. Decisão do responsável pelo produto.
2. **Ações tokenizadas.** A Binance lista ações e ETFs tokenizados (ex.:
   `AAPLBUSDT`, `AMZNBUSDT`, `COINBUSDT`; 122 pares terminados em `BUSDT`),
   listados a partir de julho de 2026. Hoje saem só pela regra de 365 dias. O
   `exchangeInfo` **não traz nenhum campo** que os diferencie de criptomoedas, então
   é preciso decidir uma regra antes de julho de 2027.
