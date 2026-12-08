# Proposta 0009 — Desdobramentos e paradas de negociação nas ações tokenizadas

- Status: **aprovada (E1 e E2) e implementada** em 2026-12-08
- Data: 2026-12-08
- Não muda o banco. Critérios das ações: v1.1.0. Regras em
  [docs/universe.md](../universe.md#ações-tokenizadas-seção-separada).

## 1. O que aconteceu (dados reais, Spot)

Na primeira coleta real das ações tokenizadas, o **SNDKB (Sandisk)** mostrou um
desdobramento de ações em 20/11/2026:

| Vela 1h (UTC)    | Abertura | Fechamento | Observação                                  |
| ---------------- | -------- | ---------- | ------------------------------------------- |
| 19/11 23:00      | 754,12   | 748,96     | normal                                      |
| 20/11 00:00      | 748,76   | 747,36     | **termina às 00:29:59** (negociação parada) |
| (00:30 às 13:59) | —        | —          | sem velas                                   |
| 20/11 14:00      | 88,00    | 88,58      | volta com o preço cerca de 8,5× menor       |

A Binance **não ajusta** o histórico. Dois efeitos:

1. **A vela cortada é rejeitada.** O validador exige que toda vela dure o
   intervalo inteiro; a de 00:00 dura 30 min. A resposta inteira é recusada, o
   reparo de lacunas falha a cada ciclo e o SNDKB fica como "dados
   desatualizados", sem direção.
2. **O desdobramento parece uma queda de 89%.** Se a vela fosse aceita, médias,
   RSI e bandas veriam um "crash" que não aconteceu, por meses (a média de 200
   dias, por exemplo).

Varredura das 20 ações mais negociadas nos últimos ~83 dias: **só o SNDKB** tem
o problema. Nenhuma cripto foi afetada.

## 2. Proposta

- **E1 — Aceitar velas cortadas por parada de negociação.** Vela com
  `closeTime` antes do fim normal (mas depois da abertura) passa a ser aceita e
  registrada no log, em vez de derrubar a resposta inteira. As outras regras de
  integridade continuam iguais. O banco não guarda `closeTime`, então nada muda
  nas tabelas. Vale para todos os mercados.
- **E2 — Detectar evento corporativo e tirar a ação da seção.** Na seleção das
  ações (critérios v1.1.0): se, nos últimos 90 dias, algum dia teve
  abertura/fechamento variando mais de **40%** em relação ao fechamento
  anterior, a ação sai com o motivo `CORPORATE_EVENT` e só volta quando tiver
  90 dias de histórico depois do evento. Hoje isso tira o SNDKB até ~18/02/2027
  (entraria a 11ª colocada). Não inventa proporção de desdobramento.
- **Não proposto agora:** ajustar o histórico pela proporção do desdobramento.
  Exigiria uma fonte oficial da proporção para cada evento.

## 3. Sem a aprovação

O SNDKB continua sem direção ("dados desatualizados"), o painel mostra o reparo
de lacunas falhando a cada 5 minutos, e a foto nova da demonstração fica em
espera para não publicar indicadores distorcidos.

## 4. Decisões

| #   | Decisão                                                           |
| --- | ----------------------------------------------------------------- |
| E1  | Aceitar vela cortada por parada de negociação                     |
| E2  | Excluir ação com salto > 40% em um dia, por 90 dias após o evento |
