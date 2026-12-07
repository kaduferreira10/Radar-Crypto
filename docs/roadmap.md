# Roadmap

| Fase | Escopo                                                                                                | Status                                                                                                  |
| ---- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| 0    | Auditoria e planejamento                                                                              | ✅ aprovada                                                                                             |
| 1A   | Fundação do monorepo, PostgreSQL local, testes, documentação                                          | ✅ concluída                                                                                            |
| 1B   | Schema de dados de mercado (proposta → aprovação → migração), `packages/binance`, seleção do universo | ✅ concluída — migração aplicada no local e no Supabase; Spot validado com dados reais                  |
| 1C   | Backfill histórico, ingestão em tempo real, métricas de Futures, detecção de lacunas                  | ✅ concluída — Spot validado com dados reais; Futures testado com dados sintéticos (451 neste ambiente) |
| 2    | Indicadores e motor de confluência                                                                    | —                                                                                                       |
| 3    | API pública do radar e frontend                                                                       | —                                                                                                       |
| 4    | Integração com IA (adaptador desacoplado)                                                             | —                                                                                                       |
| 5    | Autenticação, favoritos e preferências                                                                | —                                                                                                       |
| 6    | Hardening, observabilidade e deploy                                                                   | —                                                                                                       |
