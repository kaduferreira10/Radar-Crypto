# Motor de confluência (Fase 2)

Este documento descreve como o motor está implementado. A metodologia foi
aprovada na [proposta 0002](proposals/0002-motor-de-confluencia.md) (E1–E7) e é
a referência para regras, pesos e limiares.

> O score mede o **alinhamento das evidências técnicas** disponíveis. **Não** é
> probabilidade de alta, de queda ou de lucro.

## 1. Pacotes

| Pacote                | Papel                                                                                                                                                              |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/indicators` | Indicadores puros em float64. Devolvem `null` quando não há histórico suficiente, nunca um valor estimado.                                                         |
| `packages/engine`     | `analyze(input) → resultado`: fatores, score, cobertura, direção e alertas. Puro e determinístico. A configuração fica em `ENGINE_CONFIG` (versão e hash SHA-256). |
| `packages/analysis`   | Carrega os dados do banco, roda os ciclos, grava `analysis` e `analysis_run` e aplica a retenção.                                                                  |
| `apps/worker`         | Job `analysis` a cada minuto: executa o ciclo devido de cada estratégia, uma vez por gatilho.                                                                      |

## 2. Ciclo

1. **Gatilho.** Fechamento do candle de 1h (Day), 4h (Swing) ou 1d (Position),
   com uma carência de 2 min para o candle chegar.
2. **Registro do motor.** `ensureEngineConfig` grava a configuração da versão
   atual. Se a mesma versão já existir com outro hash, o worker **recusa**:
   mudar parâmetros exige uma versão nova.
3. **Dados de cada ativo.** São carregados os últimos 500 candles fechados de cada
   timeframe, até o último candle **fechado** em `as_of`. O motor verifica:
   - se o último candle é o esperado (senão, `STALE`);
   - se há lacunas abertas na janela (se houver, `PARTIAL`);
   - as métricas do perpétuo. Open interest com mais de 2h e funding com mais de
     9h são descartados, porque dado parado não vira evidência.
4. **Gravação.** Cada análise é gravada de forma imutável. Se um ativo falhar,
   vira uma linha `FAILED` com o nome do erro, e o ciclo segue para os outros.
   Se a gravação falhar, o ciclo inteiro fica `FAILED` e é tentado de novo no
   minuto seguinte.
5. **Ciclos perdidos.** Os que caíram enquanto o worker estava parado **não**
   são recriados depois, porque usariam dados de outro momento.

## 3. Garantias no banco (migração `20261207182701_analysis_history`)

- **Imutabilidade.** Um trigger recusa `UPDATE` em `analysis` e em
  `engine_config`.
- **CHECKs:**
  - score entre −100 e 100 e cobertura entre 0 e 100;
  - direção só nos status `COMPLETE` e `PARTIAL`, e obrigatória nesses dois;
  - `FAILED` sem score e com `error_code`.
- **Idempotência.** A chave única é `(ativo, estratégia, as_of, versão do motor)`.
- **Auditoria das execuções.** `analysis_run` guarda as contagens de cada ciclo,
  mesmo depois que a retenção apaga as análises detalhadas.

## 4. Validação

| O quê            | Como                                                                                                  | Resultado                                                                        |
| ---------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Indicadores      | Testes calculados à mão e validação cruzada com `trading-signals` 8.4.1, usando candles reais         | Ver a proposta 0002, §2                                                          |
| Regras do motor  | Cenários **sintéticos** rotulados: alta, baixa, lateral, histórico curto, STALE, lacuna e derivativos | ok                                                                               |
| Banco            | Testes de integração dos CHECKs, imutabilidade, idempotência, falhas e retenção                       | ok                                                                               |
| De ponta a ponta | Worker real com BTCUSDT e ETHUSDT (Spot) no banco local                                               | 3 ciclos e 6 análises `COMPLETE`. Sem derivativos, porque o Futures dá 451 aqui. |

Bugs encontrados na validação com dados reais e corrigidos, com teste de
regressão:

- **Swing caindo em STALE por engano.** O último diário esperado era calculado
  como `as_of − 1 dia`. Para um gatilho de 4h às 16:00, o certo é o diário de
  00:00 do dia anterior.
- **Valor do open interest ausente na auditoria.** A variação do OI não era
  registrada quando faltava a variação de preço. Agora o valor é sempre
  registrado, e só o sinal fica indisponível.

## 5. Espaço (medido)

Cada análise ocupa cerca de **1,6 KB** na tabela e por volta de **1,8 KB** com
índices. Os fatores (JSONB) são comprimidos automaticamente pelo Postgres.
Testei formatos mais compactos, e eles ficaram **maiores** em disco, porque
caem abaixo do limite em que a compressão automática atua. Por isso ficou o
formato aprovado.

|                                              | Estimativa                     |
| -------------------------------------------- | ------------------------------ |
| Análises no 1º ano, com as janelas aprovadas | ~145 MB                        |
| Dados de mercado (Fase 1C)                   | 250–300 MB                     |
| **Total**                                    | **~80–90% dos 500 MB do Free** |

Opções, que dependem de decisão sua: Day com 15 dias, plano pago antes do
lançamento, ou reduzir o histórico de candles de 15m.
