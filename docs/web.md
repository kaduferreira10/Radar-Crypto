# Frontend (`apps/web`)

SPA estática em React 19 + Vite 8 + Tailwind 4, tema claro (design system abaixo), em PT-BR. Implementa a
[proposta 0003](proposals/0003-frontend-radar.md). Só **lê** a API pública v1
([api.md](api.md)); não fala com a Binance nem com o banco.

## Páginas

| Rota             | Conteúdo                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`              | Radar: abas Day/Swing/Position (`?estrategia=`), filtro de direção (`?direcao=`), direção, força 0–100, cobertura, preço de fechamento 15m, variação 24 h, horário e alertas. Sem direção vem no fim, com o motivo. Seções Criptomoedas e Ações tokenizadas (`?secao=acoes`), separadas, com o aviso próprio das ações. Estrela de favorito em cada linha, filtro "Favoritos" (`?favoritos=1`) e bloco "Fora da seleção atual". Ordenação (`?ordem=`), mapa ativo × estratégia (`?visao=mapa`) e regime de mercado. |
| `/ativo/:symbol` | Cartões das três estratégias, gráfico de candles do timeframe principal com EMA 21/50/200 e os níveis do motor, tabela de fatores por categoria, histórico do score com o preço sobreposto e exportação CSV, "Conferir o cálculo", contexto histórico (risco, BTC, volume, OBV, divergências) e o cartão "Resumo em linguagem simples" (regras fixas, sem IA).                                                                                                                                                      |
| `/mudancas`      | Mudanças no alinhamento das criptomoedas, lidas do histórico: desde a análise anterior, em 24 h ou em 7 dias (`?periodo=`), com filtro "só mudanças de direção" (`?direcao=mudou`). Sem notificação: o usuário consulta.                                                                                                                                                                                                                                                                                            |
| `/comparar`      | Até 4 ativos lado a lado (`?ativos=A,B`): preço, 24 h, leitura das três estratégias e o contexto histórico (`?estrategia=`).                                                                                                                                                                                                                                                                                                                                                                                        |
| `/calibracao`    | O que o preço fez depois de cada análise com direção, no horizonte da estratégia, por faixa de score: n, ativos, mediana, P25–P75, pior e melhor caso. Faixas com menos de 20 análises mostram "amostra insuficiente". Exporta a amostra em CSV.                                                                                                                                                                                                                                                                    |
| `/metodologia`   | Como o score é calculado, com pesos, limiares, versão e hash lidos de `/v1/meta`; número de verificações por estratégia; leituras derivadas; glossário (`#glossario-<id>`).                                                                                                                                                                                                                                                                                                                                         |
| `/dados`         | Dados abertos: versão e hash do motor, endpoints da API pública v1 e como exportar e conferir.                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `/mais`          | Itens secundários da navegação (usado no celular e em telas médias).                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `/preferencias`  | Estratégia e seção com que o radar abre, lista de favoritos, exportar/importar em arquivo e "apagar tudo deste navegador".                                                                                                                                                                                                                                                                                                                                                                                          |

## Regras de apresentação (F4)

- O score aparece como "Alinhamento 62/100 · Positivo". A leitura é só o sinal
  matemático do score (Positivo, Negativo ou Neutro): nunca "Alta/Baixa" como
  leitura, "%", "probabilidade", "chance", "sinal de compra/venda", "sinais" ou
  "oportunidades" (há teste para isso).
- A leitura aparece em texto, cor e ícone (+, −, =); a cor nunca é o único
  indicador. Não há setas de direção, que sugerem para onde o preço vai.
- Os horizontes aparecem como Diário, Semanal e Mensal (no código e na API
  continuam `DAY_TRADE`, `SWING_TRADE`, `POSITION_TRADE` e `?estrategia=`).
- Não há lista de "destaques" ou ranking de ativos por leitura.
- O aviso informativo fica visível no topo do radar, do ativo e da metodologia, e
  também no rodapé.
- Preços formatados pelo `tickSize`, sem arredondar o valor exato vindo da API.
- Horários em UTC e no horário local, indicados.
- Uma faixa no topo avisa quando o último heartbeat do worker tem mais de 5 minutos.
- O preço é o último fechamento de 15m, atualizado a cada 60 s (sem preço "ao vivo", F3).

## Gráficos

TradingView Lightweight Charts 5.3.0. A licença exige atribuição: o logo da
TradingView fica no gráfico (`attributionLogo: true`) e o rodapé tem o link.

As EMAs do gráfico são calculadas no navegador com `@cryptoradar/indicators`, só
para visualização, e começam após o mesmo aquecimento mínimo usado pelo motor. Os
valores que entraram na análise estão na tabela de fatores. Suporte e resistência
são exatamente os do fator `level_room` da análise.

## Integridade dos dados

- Todas as respostas da API são validadas com Zod (`src/lib/api.ts`). Se o formato
  mudar, a tela mostra erro em vez de exibir dado mal interpretado.
- Os decimais continuam como texto; viram número apenas para desenhar gráficos.

## Configuração

| Variável            | Uso                                                                         |
| ------------------- | --------------------------------------------------------------------------- |
| `VITE_API_BASE_URL` | URL pública da API, embutida no build. Não é segredo. Vazia = mesma origem. |

Na API, a origem do site precisa estar em `API_CORS_ORIGINS`.

```bash
pnpm --filter @cryptoradar/web dev      # desenvolvimento
pnpm --filter @cryptoradar/web build    # arquivos estáticos em apps/web/dist
```

A hospedagem será escolhida na Fase 6 (F5). Por ser SPA, o servidor estático
precisa devolver `index.html` para rotas desconhecidas.

## Testes

Projeto `web` do Vitest (jsdom), com dados **sintéticos** rotulados em
`src/testing/fixtures.ts` (símbolos fictícios AAA, BBB, CCC). Os gráficos são
substituídos por marcadores nos testes, porque o jsdom não tem canvas. A
verificação visual foi feita com Playwright contra a API local com dados reais de
BTC e ETH.

## Componentes

Os componentes de `src/components/ui` seguem o padrão do shadcn, mas foram
escritos à mão: o registro do shadcn não era acessível a partir do ambiente de
desenvolvimento.

## Design system ("Clean Minimal + Emerald", dez/2026)

Tokens em `src/index.css` (variáveis CSS lidas pelo Tailwind via `@theme`):

| Token                          | Valor                 | Uso                                              |
| ------------------------------ | --------------------- | ------------------------------------------------ |
| `--primary` / `--bullish`      | Emerald `#087F5B`     | Ações, seleção, logotipo e texto de alta         |
| `--bullish-fill`               | Green `#16A36A`       | Barras e gráficos (nunca texto: contraste < 4,5) |
| `--bearish` / `--bearish-fill` | `#B42318` / `#E0564B` | Texto de baixa / barras e gráficos               |
| `--neutral` / `--neutral-fill` | `#5B6472` / `#9CA3AF` | Neutro e informação secundária                   |
| `--warning`                    | `#9A5B00`             | Alertas técnicos e avisos                        |
| `--foreground`                 | Graphite `#111827`    | Texto                                            |
| `--background` / `--card`      | `#F5F7F6` / `#FFFFFF` | Fundo / superfícies                              |

- Texto colorido sempre com contraste ≥ 4,5:1; a cor continua nunca sendo o
  único indicador (texto + seta junto).
- Fonte: pilha do sistema (Inter se instalada). Nenhuma fonte web é baixada.
- Componentes de página reutilizáveis em `src/components/page.tsx`:
  `PageHeader`, `SectionTitle`, `LoadingState`, `ErrorState` (com "Tentar de
  novo"), `EmptyState` e `Stat`; `ui/skeleton.tsx` para carregamento.
- Botão `variant="chip"` para filtros liga/desliga (sempre com `aria-pressed`).
- Gráficos: cores em hex em `CHART_COLORS` (`components/charts.tsx`), porque o
  canvas não lê variáveis CSS.

### Responsividade

- Abaixo de 768 px (`useIsMobile`): o radar vira lista de cartões e os fatores do
  ativo viram cartões com os valores em "Ver valores usados" (nada é omitido,
  só recolhido). Renderiza-se só um layout, não os dois escondidos por CSS.
- No celular, as listas do "Resumo em linguagem simples" (a favor, contra,
  neutros, limitações) ficam recolhidas com a contagem; o texto principal fica
  sempre visível.
- Navegação: no topo a partir de 768 px; no celular, barra inferior fixa.
- Abas de seção e estratégia ocupam a largura toda no celular; filtros rolam na
  horizontal.

### Panorama e leitura geral

São **apresentação** dos dados já publicados, sem cálculo novo:

- Radar: contagem das leituras do horizonte (positivos, neutros, negativos, sem
  leitura), mediana da variação em 24 h e dispersão dos scores. A lista "Maior
  alinhamento agora" foi retirada em dez/2026 (adequação a produto informativo).
- Ativo: contagem dos fatores por sinal (alta, baixa, neutro, indisponível) e
  as direções das três estratégias lado a lado. O texto deixa claro que a
  contagem não é o score (o score pondera os fatores).

### Leituras derivadas (não mudam o score)

Calculadas no navegador (`src/lib/analytics.ts`) a partir dos endpoints
existentes. Motor, API, Binance e Supabase não mudaram.

- **Ações tokenizadas:** só dados brutos (preço, variação, cobertura, status). A
  interface não mostra direção, alinhamento nem sinal por fator
  (`publishesDirection`). A API continua devolvendo esses campos; tirá-los de lá
  depende do parecer jurídico.
- **Regime de mercado:** quando 60% ou mais dos ativos com direção estão numa
  mesma direção, "Amplitude de alta/baixa" (ou "Predomínio neutro"); abaixo
  disso, "Leitura mista"; com menos da metade dos ativos com direção, "Leitura
  incompleta". Também mostra a mediana da variação em 24 h e a dispersão dos
  scores.
- **Conferir o cálculo:** `reproduceScore` refaz a média ponderada por
  timeframe, a combinação 0,6/0,4 e a cobertura com os fatores publicados. O
  score publicado é sempre o que vale. Ele bateu em todas as análises reais da
  foto de dados.
- **Mudanças:** `changeOf` compara a análise mais recente com a anterior ou
  com a mais próxima antes do período.
- **Calibração:** `forwardSamples` usa o último candle principal fechado até o
  `asOf` e o fechamento N candles depois (1h: 24; 1d: 7; 1w: 4). `bandStats`
  só publica números com 20 análises ou mais na faixa.
- **Contexto do ativo:**
  - risco nos últimos 90 candles: variação, volatilidade, ATR/preço e maior queda;
  - desempenho relativo e beta contra o BTC;
  - volume do último candle contra a mediana dos 20 anteriores;
  - saldo do OBV em 20 candles;
  - divergência entre RSI e preço;
  - posição em relação aos níveis do motor.

  São textos descritivos, sem direção.

- **Selos de confiança** (`TrustBadges`): cobertura, verificações com dado,
  status, "Sem derivativos" e data.
- **Glossário:** `src/lib/glossary.ts`; cada fator aponta para o seu verbete.
- **Barra de alinhamento:** divergente a partir do zero (direita para score
  positivo, esquerda para negativo); `aria-valuenow` continua sendo a força.
- **Linguagem:** um teste varre o código da interface e falha se encontrar
  termos de recomendação, como "oportunidade(s)", "sinais", "ponto de entrada",
  "sinal de compra/venda" ou ícones de seta de direção.

## Termos de uso e privacidade

Páginas `/termos` e `/privacidade` (`src/pages/legal.tsx`), com links no rodapé e
em "Mais". Os dados do responsável ficam em `src/lib/legal.ts`; enquanto houver
campo "[preencher", as páginas mostram uma faixa de rascunho. Ver
[legal.md](legal.md).

## Modo demonstração (foto dos dados)

Para mostrar o site sem servidor, o build pode ler uma **foto** das respostas da
API gravada em arquivos JSON, em vez da API ao vivo:

```bash
# com a API local rodando (ex.: porta 3999)
VITE_SNAPSHOT=1 pnpm --filter @cryptoradar/web exec vite build --outDir <pasta>
pnpm --filter @cryptoradar/web exec tsx scripts/snapshot.ts http://localhost:3999 <pasta>
```

- O script grava as respostas exatamente como a API devolveu, sem alterar valores.
  Exceção: em dez/2026 os textos do aviso informativo e do resumo por regras da
  foto foram atualizados para a versão 1.1.0 das regras (só texto, nenhum número).
- Uma faixa no topo informa que é uma foto, o horário em que foi tirada e que não
  se atualiza. A navegação fica em memória (sem URLs próprias).
- Os dados vêm do banco local (só Spot neste ambiente, sem derivativos).

## Favoritos e preferências (proposta 0010, etapa 5A)

- Guardados **só no navegador** (`localStorage`, chave `cryptoradar:prefs:v1`),
  em `src/lib/preferences.ts`. Sem conta, sem cookie, sem chamada à API: nada
  sai do aparelho.
- Formato validado com Zod ao ler; dado corrompido ou desconhecido é ignorado
  e o site volta ao padrão. Favoritos repetidos são removidos; limite de 200.
- Cada favorito guarda o símbolo e a seção (`CRYPTO` ou `TOKENIZED_STOCK`), para
  o bloco "Fora da seleção atual" mostrar só os da aba aberta.
- O endereço manda: `?estrategia=` e `?secao=` valem mais que a preferência.
- Navegador que não deixa guardar (navegação restrita, cota cheia): tudo
  funciona só na memória da aba, e a página de preferências avisa.
- Exportação em JSON (`app: "CryptoRadar"`, `kind: "favoritos"`, `version: 1`);
  a importação junta aos atuais sem repetir e recusa arquivo de outro formato
  ou com mais de 100 KB.
- Sem alertas nem notificações (fora do escopo de propósito).
