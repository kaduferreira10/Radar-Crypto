# Roadmap

| Fase | Escopo                                                                                                | Status                                                                                                                                                                                                   |
| ---- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0    | Auditoria e planejamento                                                                              | ✅ aprovada                                                                                                                                                                                              |
| 1A   | Fundação do monorepo, PostgreSQL local, testes, documentação                                          | ✅ concluída                                                                                                                                                                                             |
| 1B   | Schema de dados de mercado (proposta → aprovação → migração), `packages/binance`, seleção do universo | ✅ concluída — migração aplicada no local e no Supabase; Spot validado com dados reais                                                                                                                   |
| 1C   | Backfill histórico, ingestão em tempo real, métricas de Futures, detecção de lacunas                  | ✅ concluída — Spot validado com dados reais; Futures testado com dados sintéticos (451 neste ambiente)                                                                                                  |
| 2    | Indicadores e motor de confluência                                                                    | ✅ concluída — indicadores e motor v1.0.0 ([proposta 0002](proposals/0002-motor-de-confluencia.md)); histórico aplicado no Supabase                                                                      |
| 3    | API pública do radar e frontend                                                                       | ✅ concluída — API v1 ([docs/api.md](api.md)) e frontend ([docs/web.md](web.md), [proposta 0003](proposals/0003-frontend-radar.md)); hospedagem fica para a Fase 6                                       |
| 4    | Integração com IA (adaptador desacoplado)                                                             | 🔄 resumo gratuito por regras ✅ ([interpretação](interpretation.md)); IA paga: [proposta 0004](proposals/0004-interpretacao-ia.md) aguardando aprovação; painel do administrador ✅ ([admin](admin.md)) |
| 5    | Autenticação, favoritos e preferências                                                                | —                                                                                                                                                                                                        |
| 6    | Hardening, observabilidade e deploy                                                                   | —                                                                                                                                                                                                        |

## Prazos marcados

- ~~Até junho de 2027: decidir as ações tokenizadas~~ — decidido: seção
  separada ([proposta 0008](proposals/0008-acoes-tokenizadas.md)), implementada;
  migração `tokenized_stocks` aplicada só no local (Supabase pendente de
  autorização). Desdobramentos tratados pela
  [proposta 0009](proposals/0009-eventos-corporativos.md) (critérios v1.1.0).
- **Seleção só com Spot** ([proposta 0007](proposals/0007-universo-spot.md)):
  etapas 1 a 3 feitas (critérios v2.1.0); migração aplicada no Supabase.
