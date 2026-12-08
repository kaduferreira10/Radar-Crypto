# Roadmap

| Fase | Escopo                                                                                                | Status                                                                                                                                                                                                                      |
| ---- | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0    | Auditoria e planejamento                                                                              | ✅ aprovada                                                                                                                                                                                                                 |
| 1A   | Fundação do monorepo, PostgreSQL local, testes, documentação                                          | ✅ concluída                                                                                                                                                                                                                |
| 1B   | Schema de dados de mercado (proposta → aprovação → migração), `packages/binance`, seleção do universo | ✅ concluída — migração aplicada no local e no Supabase; Spot validado com dados reais                                                                                                                                      |
| 1C   | Backfill histórico, ingestão em tempo real, métricas de Futures, detecção de lacunas                  | ✅ concluída — Spot validado com dados reais; Futures testado com dados sintéticos (451 neste ambiente)                                                                                                                     |
| 2    | Indicadores e motor de confluência                                                                    | ✅ concluída — indicadores e motor v1.0.0 ([proposta 0002](proposals/0002-motor-de-confluencia.md)); histórico aplicado no Supabase                                                                                         |
| 3    | API pública do radar e frontend                                                                       | ✅ concluída — API v1 ([docs/api.md](api.md)) e frontend ([docs/web.md](web.md), [proposta 0003](proposals/0003-frontend-radar.md)); hospedagem fica para a Fase 6                                                          |
| 4    | Integração com IA (adaptador desacoplado)                                                             | 🔄 resumo gratuito por regras ✅ ([interpretação](interpretation.md)); IA paga: [proposta 0004](proposals/0004-interpretacao-ia.md) aguardando aprovação; painel do administrador ✅ ([admin](admin.md), Supabase pendente) |
| 5    | Autenticação, favoritos e preferências                                                                | —                                                                                                                                                                                                                           |
| 6    | Hardening, observabilidade e deploy                                                                   | —                                                                                                                                                                                                                           |

## Prazos marcados

- **Até junho de 2027:** decidir as ações tokenizadas
  ([docs/universe.md](universe.md#decisões-tomadas-após-a-simulação)). A partir
  de julho de 2027 elas cumprem a regra de 365 dias de histórico.
- **Seleção só com Spot** ([proposta 0007](proposals/0007-universo-spot.md)):
  etapa 1 feita (critérios v2.1.0); etapa 2 (banco) feita no local, Supabase pendente; etapa 3 (worker) pendente.
