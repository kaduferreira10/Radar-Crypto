# Proposta 0003 — Frontend do radar (Fase 3)

- Status: **aprovada** em 2026-12-07 (F1–F5) e **implementada** (ver `docs/web.md`)
- Data: 2026-12-07
- Já implementado sem decisão pendente: a API pública v1 somente leitura
  (`docs/api.md`). Ela usa só dependências que já estavam no projeto.
- Nada desta proposta foi instalado. Pela regra da Fase 1A, as versões são
  apresentadas antes da instalação.

## 1. Decisões que preciso que você aprove

| #   | Decisão                                   | Recomendação                                                                                  |
| --- | ----------------------------------------- | --------------------------------------------------------------------------------------------- |
| F1  | Dependências e versões                    | Conforme §2 (todas estáveis, versão exata, conferidas no npm em 2026-12-07)                   |
| F2  | Páginas e conteúdo                        | Radar, Ativo e Metodologia (§3), em PT-BR, tema escuro                                        |
| F3  | Preço em tempo real (decisão 5 da Fase 0) | **Na v1, sem preço "ao vivo"**: último candle de 15m com horário, atualizado a cada 60 s (§4) |
| F4  | Regras de apresentação do score           | Conforme §5 (nunca "%", "probabilidade" ou "chance"; aviso sempre visível)                    |
| F5  | Hospedagem do frontend                    | Decidir depois. O build é estático e não contrato nada agora (§6)                             |

## 2. Dependências (F1)

Todas foram conferidas em `npm view` hoje: versão `latest`, dist-tags (para
evitar RC, beta ou canary), licença, peer dependencies e engines. As
compatibilidades citadas vêm das peer dependencies publicadas.

| Pacote                                           | Versão                | Licença                | Compatibilidade verificada                                                                                               |
| ------------------------------------------------ | --------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| react / react-dom                                | 19.3.1                | MIT                    | react-dom exige react ^19.3.1                                                                                            |
| @types/react / @types/react-dom                  | 19.3.3 / 19.3.0       | MIT                    | @types/react-dom exige @types/react ^19.3.0                                                                              |
| vite                                             | 8.4.1                 | MIT                    | **Já está no projeto** (é o do Vitest 5.1.2, que aceita vite ^6.4, ^7 ou ^8). Node ^20.19 ou ≥ 22.12; o atual é 22.23.5. |
| @vitejs/plugin-react                             | 6.3.1                 | MIT                    | Exige vite ^8.0.0                                                                                                        |
| tailwindcss + @tailwindcss/vite                  | 4.3.5                 | MIT                    | O plugin aceita vite ^5.2 até ^8                                                                                         |
| shadcn (CLI)                                     | 4.24.1                | MIT                    | Só gera código: os componentes são **copiados** para o repositório e não viram dependência em execução                   |
| radix-ui                                         | 1.8.3                 | MIT                    | Base dos componentes shadcn; aceita react ^19                                                                            |
| class-variance-authority / clsx / tailwind-merge | 0.7.1 / 2.1.1 / 3.7.3 | Apache-2.0 / MIT / MIT | Utilitários de estilo usados pelo shadcn. tailwind-merge 3.x é a linha para o Tailwind 4.                                |
| lucide-react                                     | 1.88.0                | ISC                    | Ícones; aceita react ^19                                                                                                 |
| tw-animate-css                                   | 1.4.0                 | MIT                    | Animações do shadcn para Tailwind 4                                                                                      |
| lightweight-charts                               | 5.3.0                 | Apache-2.0             | Uma única dependência (fancy-canvas 2.1.0). **Exige atribuição à TradingView**, atendida pela opção `attributionLogo`.   |
| @tanstack/react-query                            | 5.108.6               | MIT                    | Cache, nova tentativa e atualização periódica das chamadas à API; aceita react ^19                                       |
| react-router                                     | 8.5.3                 | MIT                    | Usado só no **modo biblioteca**, sem servidor ou SSR. Exige react ≥ 19.2.7 e Node ≥ 22.22.0; o atual é 22.23.5.          |
| @testing-library/react + @testing-library/dom    | 16.3.3 + 10.4.2       | MIT                    | Exige react ^19 e dom ^10                                                                                                |
| jsdom                                            | 31.0.1                | MIT                    | Ambiente dos testes de componentes no Vitest. Node ^22.22.2; o atual é 22.23.5.                                          |

Alternativas que considerei e não recomendo:

- **Next.js ou framework com SSR.** Exige servidor Node para o frontend. Um build
  estático é mais simples e barato, e o SEO da v1 não depende de SSR.
- **TanStack Router no lugar do react-router.** Também é bom, mas o react-router
  em modo biblioteca é mais simples para três páginas.
- **`fetch` manual no lugar do React Query.** Exigiria reimplementar cache,
  atualização periódica e estados de erro.

## 3. Páginas (F2)

### Radar (`/`)

- Abas Day, Swing e Position, cada uma com o horizonte indicado (diário, semanal
  e mensal).
- Filtro por direção.
- Uma linha por ativo, com:
  - a direção, em cor e texto (Alta, Baixa ou Neutro);
  - a força do alinhamento, de 0 a 100, com barra;
  - a cobertura;
  - o último preço e a variação em 24h;
  - o horário da análise e os alertas (sobrecomprado, sem derivativos etc.).
- Análises sem direção aparecem no fim, com o motivo: "Dados desatualizados" ou
  "Evidências insuficientes".

### Ativo (`/ativo/:symbol`)

- Gráfico de candles (Lightweight Charts) no timeframe principal da estratégia
  escolhida, com EMA 21, 50 e 200 e as linhas de suporte e resistência
  **calculadas pelo motor** (as mesmas da análise).
- Cartões das três estratégias.
- Tabela de fatores agrupada por categoria, com o valor usado, o sinal e o peso.
- Gráfico do score ao longo do tempo, a partir do histórico.

### Metodologia (`/metodologia`)

- Como o score é calculado, com pesos e limiares lidos de `/v1/meta`. Assim a
  página nunca fica desatualizada.
- O que o score **não** é.
- Versão e hash do motor e o aviso informativo completo.

Em todas as páginas:

- O rodapé tem o aviso informativo e a atribuição da TradingView.
- Um aviso no topo aparece se o último heartbeat do worker tiver mais de 5
  minutos: "dados podem estar desatualizados".

## 4. Preço em tempo real (F3)

A Fase 0 sugeria preço ao vivo pela nossa própria API, via SSE. Para a v1,
recomendo **não** ter preço ao vivo:

- O radar é atualizado no fechamento de candle, e um preço tique a tique ao lado
  de uma análise de horas atrás sugere uma precisão que a análise não tem.
- SSE exige conexões persistentes na API, uma infraestrutura que ainda não
  existe e não é gratuita em escala.
- A alternativa de o navegador falar direto com a Binance foi recusada na Fase 0:
  sofre o bloqueio geográfico do usuário e perde a rastreabilidade da origem.

Na v1: o último candle de 15m é mostrado com o horário ("preço de fechamento
15m, 18:15 UTC") e a tela se atualiza a cada 60 s. O preço ao vivo pode entrar na
Fase 6, se você quiser.

## 5. Regras de apresentação (F4)

- **Como aparece o score:** "Alinhamento 62/100 · Alta". Nunca "62%",
  "probabilidade", "chance", "sinal de compra" ou "venda".
- **Direção:** em texto e cor (verde, vermelho ou cinza). A cor nunca é o único
  indicador, por acessibilidade.
- **Cobertura:** sempre visível. Abaixo de 60%, não há direção (regra E4).
- **Aviso informativo:** visível no radar e no ativo, sem precisar rolar até o
  rodapé.
- **Preços:** formatados pelo `tickSize` do instrumento, sem arredondar o valor
  exato vindo da API.
- **Horários:** em UTC e no horário local do navegador, com indicação clara.

## 6. Build e hospedagem (F5)

- `apps/web` gera arquivos estáticos (`vite build`). A URL da API fica em
  `VITE_API_BASE_URL`, e o CORS da API é liberado por `API_CORS_ORIGINS`.
- Não contrato nem configuro hospedagem agora. Opções gratuitas para estáticos,
  como Cloudflare Pages ou Vercel, foram listadas na Fase 0. A escolha fica para
  a Fase 6, junto com o servidor do worker e da API.

## 7. Após a aprovação

1. Instalar exatamente as versões do §2, com versão exata no `package.json` e
   lockfile versionado.
2. `apps/web`: tema escuro, componentes shadcn, cliente tipado da API e as três
   páginas.
3. Testes de componentes com dados **sintéticos** rotulados, mais uma verificação
   visual com o Playwright já instalado no ambiente, rodando contra a API local
   com dados reais de BTC e ETH.

## 8. Implementação (2026-12-07)

- Versões instaladas exatamente como no §2, com uma diferença: o **CLI do shadcn
  não foi instalado**. O registro `ui.shadcn.com` não é acessível a partir do
  ambiente de desenvolvimento, então os componentes (button, card, badge, tabs,
  table) foram escritos à mão no mesmo padrão (radix-ui + cva + tailwind-merge).
- `zod` 4.6.7 entrou também no `apps/web` (a mesma versão já usada no projeto)
  para validar as respostas da API.
- A API passou a devolver `tickSize` no radar e no detalhe do ativo (§5).
