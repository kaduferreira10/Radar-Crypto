# Proposta 0002 — Motor de confluência e histórico de análises

- Status: **aprovada** em 2026-12-07 (E1–E7) e **implementada**; migração `20261207182701_analysis_history`
  aplicada no PostgreSQL local e no Supabase (registro em `docs/database.md`, seção 5.8)
- Data: 2026-12-07
- Pré-requisito já implementado: `packages/indicators` (§2). Funções puras, sem
  efeito no banco.
- Nada desta proposta foi migrado ou aplicado. Depois da aprovação, sigo o mesmo
  rito da 0001: migração local, testes e, só com a sua autorização, Supabase.

O score mede o **alinhamento das evidências técnicas** disponíveis. **Não** é
probabilidade de alta, de queda ou de lucro, e a interface sempre o rotulará assim.

## 1. Decisões que preciso que você aprove

| #   | Decisão                                   | Recomendação                                                                         |
| --- | ----------------------------------------- | ------------------------------------------------------------------------------------ |
| E1  | Fonte dos preços da análise               | Candles **Spot**. Futures entra só como evidência de derivativos (§3.1)              |
| E2  | Estratégia × horizonte × timeframes       | Day = diário (1h + 15m) · Swing = semanal (1d + 4h) · Position = mensal (1w + 1d)    |
| E3  | Fatores e regras de sinal                 | Conforme §4 (v1, parâmetros versionados)                                             |
| E4  | Escala do score, direção e cobertura      | Score de −100 a +100; direção a ±30; sem direção se a cobertura for < 60% (§5)       |
| E5  | Funding e long/short como sinal contrário | Funding extremo pontua (contrário); long/short e liquidações só como contexto (§4.6) |
| E6  | Quando analisar                           | No fechamento de **1h** (Day), **4h** (Swing) e **1d** (Position) (§6)               |
| E7  | Tabelas e retenção do histórico           | Conforme §7; Day 30 dias, Swing 90 dias, Position sem expurgo                        |

## 2. Indicadores (já implementados, sem decisão pendente)

`packages/indicators` usa float64 e devolve `null` quando não há histórico
suficiente: um indicador indisponível nunca é estimado.

| Indicador                         | Definição                                                                                                                     |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| EMA 9/21/50/200                   | α = 2/(n+1), semeada com a SMA dos n primeiros                                                                                |
| SMA 50/200                        | Média simples                                                                                                                 |
| RSI 14                            | Wilder (RMA)                                                                                                                  |
| MACD 12/26/9                      | Linha, sinal e histograma                                                                                                     |
| Bollinger 20/2                    | Desvio-padrão populacional; também %B e largura                                                                               |
| ATR 14                            | Wilder; também ATR como % do preço                                                                                            |
| Volume relativo 20                | Volume ÷ média dos 20 candles **anteriores**                                                                                  |
| Suportes e resistências estimados | Pivôs confirmados por 3 candles de cada lado nos últimos 200, agrupados a 0,5 × ATR. Até 3 de cada lado, com número de toques |

**Histórico mínimo.** EMA, RSI, ATR e MACD só são publicados com pelo menos
3 × o período (por exemplo, 63 candles para a EMA 21 e 450 para a EMA 200). Assim
a semente da média deixa de ter influência relevante.

Consequência: no **semanal**, moedas com menos de cerca de 8,5 anos não terão
EMA 200. Com 1 ano de histórico (o mínimo do universo), há 52 candles semanais:
a EMA 9 fica disponível, mas a EMA 21 e as maiores não. A cobertura (§5) reflete
isso.

**Validação cruzada** com a biblioteca `trading-signals` 8.4.1 (MIT), usada só
como referência no ambiente temporário e **não instalada no projeto**. Os dados
foram candles **reais** de BTCUSDT, 2.159 de 1h e 1.094 de 1d.

| Indicador                  | Diferença máxima                             |
| -------------------------- | -------------------------------------------- |
| SMA, RSI, ATR, Bollinger   | ≤ 6e-15 (precisão da máquina)                |
| EMA 9/21/50, último candle | 0                                            |
| EMA 200, último candle     | 1e-11 (1h) e 3,7e-6 (1d)                     |
| MACD, ao longo da série    | ≤ 1,2e-5 do preço; histograma final idêntico |

As diferenças de EMA e MACD vêm só da semente: a biblioteca semeia com o
primeiro preço, e nós com a SMA.

## 3. Estrutura da análise

### 3.1 Unidade de análise (E1)

Uma análise é feita por **ativo do universo × estratégia**. Os indicadores técnicos
usam os candles **Spot**, que têm histórico mais longo e são o preço de
referência. As métricas do **perpétuo** (open interest, funding) entram como fatores
de derivativos. Se o worker estiver sem Futures, esses fatores ficam indisponíveis
e a cobertura cai, mas a análise continua.

### 3.2 Estratégias, horizontes e timeframes (E2)

| Estratégia     | Horizonte | TF principal (peso 0,6) | TF de gatilho (peso 0,4) |
| -------------- | --------- | ----------------------- | ------------------------ |
| Day Trade      | Diário    | 1h                      | 15m                      |
| Swing Trade    | Semanal   | 1d                      | 4h                       |
| Position Trade | Mensal    | 1w                      | 1d                       |

O horizonte acompanha a estratégia (1:1). Isso evita nove combinações que não
teriam significado diferente.

## 4. Fatores v1 (E3)

Cada fator produz um sinal em {−1, −0,5, 0, +0,5, +1}. Um fator indisponível fica
fora da soma e reduz a cobertura. Os pesos abaixo valem dentro de cada timeframe.

### 4.1 Tendência (peso 0,35)

| Fator         | +1                              | −1                         | 0             |
| ------------- | ------------------------------- | -------------------------- | ------------- |
| `trend_stack` | Fechamento > EMA21 > EMA50      | Fechamento < EMA21 < EMA50 | Outros casos  |
| `trend_long`  | Acima da EMA200 **e** da SMA200 | Abaixo de ambas            | Entre as duas |
| `trend_cross` | SMA50 > SMA200                  | SMA50 < SMA200             | Iguais        |
| `trend_short` | EMA9 > EMA21                    | EMA9 < EMA21               | Iguais        |

### 4.2 Momento (peso 0,25)

| Fator       | Regra                                                                                                                                                                                                                      |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `rsi_zone`  | +1 se 55 ≤ RSI < 70; −1 se 30 < RSI ≤ 45. Abaixo de 30 ou a partir de 70, o sinal é **0** com o alerta `sobrecomprado` ou `sobrevendido`: extremos não são tratados como previsão de reversão. Entre 45 e 55, o sinal é 0. |
| `macd_hist` | +1 se o histograma é > 0 e subindo; +0,5 se é > 0 e caindo; o mesmo, espelhado, para valores < 0                                                                                                                           |

### 4.3 Posição na volatilidade (peso 0,10)

| Fator         | Regra                                                                                                              |
| ------------- | ------------------------------------------------------------------------------------------------------------------ |
| `bb_position` | +0,5 se o %B está entre 0,5 e 1; −0,5 se está entre 0 e 0,5; **0** fora das bandas, com o alerta `fora_das_bandas` |

O alerta `compressao` é ligado quando a largura das bandas está no menor quintil
dos últimos 120 candles. É só contexto: não entra no score.

### 4.4 Volume (peso 0,10)

| Fator            | Regra                                                                                                                      |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `volume_confirm` | Se o volume relativo é ≥ 1,5: +1 para candle de alta (fechamento > abertura) e −1 para candle de baixa. Caso contrário, 0. |

### 4.5 Níveis (peso 0,20)

| Fator        | Regra                                                                                                                                                                                                  |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `level_room` | Compara a distância até a resistência mais próxima com a distância até o suporte mais próximo. Razão ≥ 1,5: +1. Razão ≤ 0,67: −1. Entre as duas: 0. Se faltar um dos lados, o fator fica indisponível. |

### 4.6 Derivativos (peso extra 0,20, só nos TFs de 1h, 4h e 1d; E5)

| Fator                    | Regra                                                                                                                                                                                                 |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `oi_price`               | Compara a variação de 24h do open interest com a do preço. OI ≥ +3% com preço subindo: +1. OI ≥ +3% com preço caindo: −1. OI caindo ou estável: 0.                                                    |
| `funding_extreme`        | Média das 3 últimas taxas. Acima de +0,05%: −0,5 (posições compradas lotadas). Abaixo de −0,03%: +0,5. Entre os dois: 0. Esta é a única leitura **contrária** do motor, e por isso tem peso reduzido. |
| Long/short e liquidações | **Só contexto**, como valores e alertas no histórico, sem pontuar. As liquidações são uma amostra do stream, e a leitura do long/short como sinal contrário não tem consenso.                         |

Todos os limiares (3%, 0,05% etc.) são **valores iniciais declarados**, não
calibrados. Ficam em uma configuração versionada (`engine_version` mais o hash da
configuração). Mudar um limiar gera uma versão nova do motor, e o histórico
registra qual versão produziu cada análise.

## 5. Score, direção e cobertura (E4)

Para cada TF, o score do timeframe é a média ponderada dos sinais disponíveis:

```
score_tf = Σ(peso × sinal) / Σ(peso dos fatores disponíveis)      (entre −1 e +1)
score    = round(100 × (0,6 × score_principal + 0,4 × score_gatilho))
```

A cobertura é a soma dos pesos disponíveis dividida pela soma de todos os pesos,
nos dois TFs, em %.

| Condição        | Resultado                                                                               |
| --------------- | --------------------------------------------------------------------------------------- |
| Cobertura < 60% | **Sem direção** (`INSUFFICIENT_DATA`). O score é gravado, mas não é exibido como sinal. |
| score ≥ +30     | BULLISH                                                                                 |
| score ≤ −30     | BEARISH                                                                                 |
| Entre os dois   | NEUTRAL                                                                                 |

Na interface aparecem: a força do alinhamento (|score|, de 0 a 100), a direção, a
cobertura e a lista de fatores com os valores. A medição posterior dos resultados
(`analysis_outcome`, fase futura) serve para mostrar com transparência como as
análises se comportaram, **nunca** para converter o score em probabilidade.

## 6. Quando analisar e frescor dos dados (E6)

| Estratégia | Gatilho                             | Análises por dia (50 ativos) |
| ---------- | ----------------------------------- | ---------------------------- |
| Day        | Fechamento de cada candle de **1h** | 1.200                        |
| Swing      | Fechamento de cada candle de **4h** | 300                          |
| Position   | Fechamento de cada candle de **1d** | 50                           |

Alternativa recusada: disparar o Day a cada candle de 15m daria 4.800 análises
por dia e não caberia no plano Free (§7).

Antes de analisar, o motor confere os dados:

- Se o último candle de algum TF não for o último fechado esperado, a análise
  fica como **STALE**: é registrada, mas não tem direção.
- Se houver uma lacuna aberta (`data_gap` OPEN) dentro da janela usada, a análise
  fica como **PARTIAL**, com o alerta `lacuna_nos_dados`.

## 7. Tabelas (E7)

| Tabela          | Conteúdo                                                                                                                                                                                     |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `engine_config` | `version` (PK), `config_hash`, `config` (JSONB com todos os parâmetros, pesos e limiares), `created_at`. Imutável.                                                                           |
| `analysis_run`  | Uma linha por ciclo de gatilho: `engine_version`, gatilho (intervalo e `open_time`), início e fim, status (SUCCEEDED, PARTIAL ou FAILED), contagens (ok, sem direção, falhas) e `error_code` |
| `analysis`      | Uma linha por ativo × estratégia × ciclo, **inclusive as falhas** (status FAILED com `error_code`)                                                                                           |

Colunas de `analysis`:

| Coluna                                     | Conteúdo                                                  |
| ------------------------------------------ | --------------------------------------------------------- |
| `run_id`                                   | Ciclo que gerou a análise                                 |
| `spot_instrument_id`, `usdm_instrument_id` | Ativo; o perpétuo pode ser nulo                           |
| `strategy`, `horizon`                      | Estratégia e horizonte (§3.2)                             |
| `as_of`                                    | Fechamento do candle gatilho                              |
| `status`                                   | COMPLETE, PARTIAL, INSUFFICIENT_DATA, STALE ou FAILED     |
| `direction`                                | Direção; nula sem direção                                 |
| `score`                                    | smallint, com CHECK entre −100 e 100                      |
| `coverage`                                 | 0 a 100                                                   |
| `factors`                                  | JSONB compacto: id, TF, valores usados, sinal e peso      |
| `data_window`                              | Por TF: primeiro e último `open_time` e número de candles |
| `flags`                                    | Lista de alertas                                          |
| `engine_version`                           | Versão do motor que produziu a análise                    |

Regras do banco:

- Chave única `(spot_instrument_id, strategy, as_of, engine_version)`, para que o
  reprocessamento seja idempotente.
- **Análises imutáveis**: um trigger rejeita `UPDATE`. Só a retenção pode apagar.
- Índice `(strategy, as_of DESC)` para o radar e `(spot_instrument_id, strategy, as_of DESC)`
  para o histórico de cada ativo.

Não haverá tabela separada de "snapshot de indicadores": os valores usados já
ficam em `factors`, o que economiza espaço.

**Volume e espaço** (estimativa; o tamanho por linha será **medido** na migração
local antes de ir ao Supabase):

| Estratégia | Retenção    | Linhas em regime |
| ---------- | ----------- | ---------------- |
| Day        | 30 dias     | 36 mil           |
| Swing      | 90 dias     | 27 mil           |
| Position   | Sem expurgo | 18 mil por ano   |

Com cerca de 1 KB por linha, são **cerca de 80 MB no 1º ano**. Somados aos
250–300 MB dos dados de mercado (Fase 1C), o total fica em 70–75% do plano
Free, o que dispara o alerta de 70% do `storage-check`.

> **Medido em 2026-12-07 (análises reais de BTCUSDT e ETHUSDT, banco local):**
> cerca de **1,6 KB por linha** na tabela, e por volta de 1,8 KB com os índices.
> A estimativa de 1 KB estava **otimista**. Com as janelas aprovadas, o 1º ano
> fica em **cerca de 145 MB**, e o total previsto vai a **cerca de 80–90% do Free**.
> Sem mudar nada aprovado, o `storage-check` alerta antes do limite. Ver
> `docs/engine.md` §5 para as opções.

**Recomendação:** começar com essas janelas no Free e ampliá-las quando migrar
para um plano pago. As análises expurgadas continuam contadas no `analysis_run`,
mas o detalhe dos fatores some. Se preferir manter **todo** o histórico desde
o início, isso exige o plano pago antes do lançamento. Essa decisão é sua.

## 8. Após a aprovação

1. `packages/engine` com a função pura
   `analyze(inputs, config) → resultado`, testada com cenários sintéticos rotulados
   e com dados reais do banco local.
2. Schema e migração local em `cryptoradar`, com medição do tamanho real das linhas.
3. Job no worker disparado pelo fechamento de candle, com auditoria em `analysis_run`.
4. Aplicação no Supabase **só com a sua autorização**, como na 0001.
