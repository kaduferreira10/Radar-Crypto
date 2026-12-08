# Agregadores de dados de mercado (CoinMarketCap, CoinGecko e dashboards indiretos) como concorrentes do CryptoRadar

Data da pesquisa: 2026-12-08.

**Nota de método (importante para o redator):** nesta sessão o acesso direto (WebFetch) a coinmarketcap.com, coingecko.com, docs.coingecko.com e finance.yahoo.com foi **bloqueado pela rede do ambiente** (DNS "ENOTFOUND"). Todo o conteúdo abaixo vem de **trechos indexados por busca** (WebSearch). Legenda usada:

- **[OFICIAL-indexado]** = texto atribuído a uma URL oficial (coinmarketcap.com / coingecko.com / docs / X oficial / press release oficial), lido via índice de busca, não aberto diretamente. Alta confiança, mas pode estar desatualizado em relação à página ao vivo.
- **[PRESS RELEASE]** = comunicado pago/patrocinado (Chainwire, Business Wire). Alegação de marketing.
- **[TERCEIROS]** = review/comparativo de terceiros (alguns são concorrentes ou têm afiliação).
- **não confirmado** = não encontrei fonte confiável.

---

## 1. Recursos de análise técnica (indicadores, heatmaps de RSI, resumos técnicos, screeners, trending, Fear & Greed, altcoin season, sentimento)

### Takeaway

O CoinMarketCap (CMC) já tem um conjunto amplo de "indicadores de mercado" agregados (RSI heatmap, Fear & Greed, Altcoin Season, indicadores de ciclo, liquidation map/heatmap, índices CMC20/CMC100) e páginas de "Price Analysis" geradas por IA por moeda que citam RSI, MACD, SMA e pivôs — a sobreposição mais direta com o CryptoRadar. O CoinGecko é mais fraco em AT: tem Fear & Greed próprio (13 componentes), heatmap e "Advanced Charts" (comparação multi-ativos), mas não encontrei página de indicadores técnicos por moeda nem RSI heatmap próprio.

### Cited Findings

**CoinMarketCap**

- [OFICIAL-indexado] Página "Crypto Relative Strength Index (RSI)" em /charts/rsi/: heatmap de RSI do mercado (BTC, ETH, XRP etc.), RSI médio do mercado, status sobrecomprado/sobrevendido e valores históricos (ontem, 7, 30, 90 dias). Limiares: >70 sobrecomprado, <30 sobrevendido; avisa que RSI pode ficar sobrecomprado por longos períodos — [CMC RSI](https://coinmarketcap.com/charts/rsi/)
- [OFICIAL-indexado] Fear & Greed do CMC: escore 0–100 agregando volatilidade, momentum, volume, dominância e dados sociais — [CMC Charts](https://coinmarketcap.com/charts/) ; [Market Cycle Indicators](https://coinmarketcap.com/charts/crypto-market-cycle-indicators/)
- [OFICIAL-indexado] Altcoin Season Index: compara top 100 (excl. stablecoins e wrapped) vs BTC em janela móvel de 90 dias; ≥75% superando BTC = Altcoin Season; ≤25% = Bitcoin Season — [CMC Altcoin Season Index](https://coinmarketcap.com/charts/altcoin-season-index/)
- [OFICIAL-indexado] "Crypto Market Cycle Indicators" (inclui RSI de 22 dias, entre outros) — [CMC Market Cycle Indicators](https://coinmarketcap.com/charts/crypto-market-cycle-indicators/)
- [OFICIAL-indexado] Liquidation Map (distribuição atual de níveis de liquidação) e Liquidation Heatmap (evolução no tempo) — [Liquidation Map](https://coinmarketcap.com/charts/liquidation-map/) ; [Liquidation Heatmap](https://coinmarketcap.com/charts/liquidation-heatmap/?type=exact&coin=bitcoin)
- [OFICIAL-indexado] Crypto Heat Map (cores por variação de preço) — [CMC Heatmap](https://coinmarketcap.com/crypto-heatmap/) ; índices próprios CMC20 e CMC100 — [CMC20](https://coinmarketcap.com/charts/cmc20/) ; [CMC100](https://coinmarketcap.com/charts/cmc100/)
- [OFICIAL-indexado] Páginas "Latest {coin} Price Analysis" geradas por CMC AI, por moeda, citam indicadores: ex. Quant (QNT) "rompeu abaixo da SMA de 30 dias ($207,15) e do pivô diário ($199,75)"; Sleepless AI "RSI 43,09 momentum neutro, histograma MACD baixista"; misturam contexto de mercado (dominância BTC, Altcoin Season Index) — [QNT Price Analysis](https://coinmarketcap.com/cmc-ai/quant/price-analysis/) ; [Sleepless AI](https://coinmarketcap.com/cmc-ai/sleepless-ai/price-analysis/) ; [BTC Price Analysis](https://coinmarketcap.com/cmc-ai/bitcoin/price-analysis/)
- [OFICIAL-indexado] CMC Toolkit anuncia "sinais pré-computados: MACD, RSI, EMA, Fear & Greed e mais" via Agent Hub; doc do MCP lista SMA, EMA, MACD, RSI, Fibonacci e pivot points — [CMC Toolkit](https://coinmarketcap.com/api/resources/cmc-toolkit/) ; [CMC MCP docs](https://pro.coinmarketcap.com/api/documentation/ai-agent-hub/skills/cmc-mcp)
- [TERCEIROS] Gráficos interativos por moeda, com modo TradingView — [Captain Trading guide](https://captain-trading.com/en/free-trading-course/coinmarketcap-guide) ; [Gate review](https://www.gate.com/crypto-wiki/article/coinmarketcap-review)
- [TERCEIROS] Screener do CMC é básico: "não é um screener tradicional como TradingView ou altFINS – filtragem mais básica" (market cap, volume) — [UEEx 5 Best Crypto Screeners 2026](https://blog.ueex.com/5-best-crypto-screeners-ueex/)

**CoinGecko**

- [OFICIAL-indexado] Fear & Greed Index próprio: 0–100, **13 componentes em 5 pilares**, um deles "dominância e rotação de altcoins" (participação do BTC + quantas top-100 superam BTC) — [CoinGecko F&G](https://www.coingecko.com/en/charts/fear-and-greed-index) ; [Suporte CoinGecko](https://support.coingecko.com/articles/3479066751-understanding-Coingecko-s-fear-greed-index) ; [Learn](https://www.coingecko.com/learn/crypto-fear-and-greed-index)
- [OFICIAL-indexado] Heatmap: participação de mercado das top moedas + variação 24h, mostra F&G e dominância ao lado — [CoinGecko Heatmap](https://www.coingecko.com/en/heatmap)
- [OFICIAL-indexado] Páginas "Trending crypto" por país (ex.: Brasil) — [Trending Brazil](https://www.coingecko.com/he/highlights/trending-crypto/brazil)
- [PRESS RELEASE, 22/04/2026] "Advanced Charts": comparar preços de várias criptos numa janela, compartilhar/baixar gráficos; comparação de market cap "nos próximos meses". Nenhuma lista de indicadores técnicos — [Business Wire](https://www.businesswire.com/news/home/20260422278803/en/CoinGecko-Expands-Beyond-Price-Tracking-With-Market-Intelligence-and-Unified-Ads-Partner-Platform) ; [Fintech Singapore](https://fintechnews.sg/130221/crypto/coingecko-market-intelligence/)

**Outros (indiretos)**

- [TERCEIROS] RSI heatmaps concorrentes: CoinGlass (5 faixas: ≥70 sobrecomprado, 60–70 forte, 40–60 neutro, 30–40 fraco, <30 sobrevendido) — [CoinGlass RSI Heatmap](https://www.coinglass.com/RsiHeatMap); Datawallet (top 100 por RSI) — [Datawallet](https://www.datawallet.com/crypto-rsi-heatmap); CoinGlass também tem página de indicadores por moeda — [CoinGlass BTC indicators](https://www.coinglass.com/currencies/BTC/indicators)

### Inferences

- O CMC já ocupa o espaço "RSI heatmap + F&G + Altcoin Season + resumo de AT por moeda em linguagem natural". O diferencial do CryptoRadar precisa ser: escore de confluência multi-fator e multi-timeframe **determinístico/auditável** (regras, histórico) vs. texto gerado por IA não auditável do CMC; e estratégias Day/Swing/Position explícitas.
- Nenhum dos dois agregadores parece expor um escore numérico de confluência por estratégia/timeframe, nem open interest + funding integrados num score por ativo (CMC tem liquidation maps, mas separados).

### Gaps

- Não confirmei se o CMC tem página de "technical analysis summary" (estilo comprar/vender TradingView) por moeda além das páginas CMC AI; nem quais timeframes o RSI heatmap usa (não confirmado).
- Não confirmei se o CoinGecko tem Altcoin Season Index próprio ou indicadores técnicos nos gráficos de moeda (não confirmado).
- Leituras numéricas de F&G nos snippets eram inconsistentes (29 vs 3), cache — não usar.

---

## 2. Recursos de IA (CMC AI, CoinGecko AI / MCP / API)

### Takeaway

Ambos investiram pesado em IA em 2025–2026. CMC: "CMC AI" (Ask CMC AI, páginas de Price Analysis/Prediction por moeda, AI Alerts), com planos pagos por créditos (Essential/Plus/Max) e um "AI Agent Hub" (MCP, CLI, Chat Completions, x402 a US$0,01/req). CoinGecko: MCP server oficial (beta, desde jun/2025), e em abr/2026 "Market Insights" (resumos de IA do porquê dos movimentos), "Portfolio Insights" e "Gecko AI" (chat em linguagem natural, para Premium).

### Cited Findings

**CoinMarketCap**

- [PRESS RELEASE, mai/2025] Primeira fase do CMC AI lançada — [The Block](https://www.theblock.co/press-releases/354872/coinmarketcap-launches-first-phase-of-cmc-ai) ; [The Defiant](https://thedefiant.io/news/markets/coinmarketcap-launches-first-phase-of-cmc)
- [OFICIAL-indexado] Ask CMC AI = superfície de pesquisa sobre ativos; páginas por ativo com "latest updates", "price analysis" e "price prediction"; "AI Alerts"; avisos de que "IA pode errar" e "não é conselho financeiro"; respostas usam dados de mercado, on-chain e sociais do CMC — [CMC Academy – Features](https://coinmarketcap.com/academy/article/coinmarketcap-features-track-research-and-build-with-crypto-data)
- [OFICIAL-indexado] Página de eventos CMC AI lista "em breve": Real-time Chart Price Analysis (usando notícias e redes sociais), comparação de tokens, histórico de conversa entre dispositivos (status de lançamento não confirmado) — [CMC AI events](https://coinmarketcap.com/events/cmc-ai/)
- [OFICIAL-indexado] Planos CMC AI (página de pricing em promoção Black Friday, ~nov/2026): **Free** 200 créditos/mês (≥4 "Pro questions"/mês); **Essential** US$4,90/mês promo (normal US$7) 3.000 créditos (≥60 Pro questions); **Plus** US$9,80 promo (normal US$14) 9.000 créditos (≥180); **Max** US$49 promo (normal US$70) 50.000 créditos (≥1.000). Pro question pode custar até 50 créditos. Price alerts: **3 no Free, ilimitados nos pagos**; alertas recorrentes limitados a 1/dia — [CMC AI Pricing](https://coinmarketcap.com/cmc-ai/pricing/) (preços promocionais podem ter expirado)
- [PRESS RELEASE, 10/09/2026] Nova família de endpoints "CMC AI" na Pro API expõe os insights de IA da home e páginas de moeda; no lançamento só Enterprise; uma cota mensal de créditos de IA para todos os planos (incl. free) "virá em release posterior" — [Unchained/Chainwire](https://unchainedcrypto.com/press-release/new-cmc-ai-endpoints-make-coinmarketcaps-industry-leading-api-even-more-powerful/) ; [Crypto Briefing](https://cryptobriefing.com/new-cmc-ai-endpoints-make-coinmarketcaps-industry-leading-api-even-more-powerful/)
- [OFICIAL-indexado] AI Agent Hub: Chat Completions, x402, MCP e CMC CLI; x402 = pagamento por requisição a **US$0,01 USDC** por requisição bem-sucedida; integrações "em beta" — [CMC AI Agent Hub](https://coinmarketcap.com/api/documentation/ai-agent-hub)

**CoinGecko**

- [OFICIAL – X] MCP server oficial (beta) anunciado em 10/06/2025: preços ao vivo, on-chain, trending, NFT, OHLCV histórico; funciona com Claude Desktop, n8n etc. — [CoinGecko no X](https://x.com/coingecko/status/1932403122523299892)
- [OFICIAL-indexado] Servidor remoto keyless gratuito (limites compartilhados) + servidor com chave (limites maiores, conjunto completo de ferramentas) + pacote npm local; docs ainda dizem "beta" — [CoinGecko MCP docs](https://docs.coingecko.com/docs/mcp-server) ; [mcp.api.coingecko.com](https://mcp.api.coingecko.com/) ; [Pro MCP](https://mcp.pro-api.coingecko.com/)
- [PRESS RELEASE, 22/04/2026] "Market Insights": resumos gerados por IA explicando o que move preços de moedas, categorias e mercado, usando notícias e discussões sociais; "Portfolio Insights": rastrear carteiras por endereço público com resumos de IA (só redes EVM); "Partner Platform" para anunciantes/projetos — [Business Wire](https://www.businesswire.com/news/home/20260422278803/en/CoinGecko-Expands-Beyond-Price-Tracking-With-Market-Intelligence-and-Unified-Ads-Partner-Platform) ; [BeInCrypto](https://beincrypto.com/coingecko-market-intelligence-partner-platform/)
- [TERCEIROS, fonte única] "Gecko AI": chat de pesquisa em linguagem natural em coingecko.com/chat, para assinantes Premium, "consultas ilimitadas, sem anúncios" — [KuCoin News](https://www.kucoin.com/news/flash/coingecko-launches-gecko-ai-an-ai-powered-crypto-research-tool-for-premium-users) (data e gating não confirmados no site oficial)

**Outros**

- [OFICIAL-indexado] Messari AI / Copilot: framework agêntico sobre dados Messari, respostas com fontes — [Messari AI](https://messari.io/ai)
- [TERCEIROS] CoinStats: agente de IA que responde sobre holdings, "Deep Research" (Premium/Degen), AI backtesting (Degen), "AI Bull Market Price" — [CopyTradeInsider](https://www.copytradeinsider.com/blog/best-ai-crypto-portfolio-trackers-2026/)

### Inferences

- O CMC AI já entrega "análise técnica em linguagem natural por moeda" — exatamente a proposta do resumo do CryptoRadar — mas é LLM (com disclaimer "pode errar"), freemium por créditos e sem auditabilidade. O resumo **baseado em regras** e reproduzível do CryptoRadar é um contraponto claro ("mesmo input, mesmo texto; histórico auditável").
- Tendência do setor: expor dados para agentes (MCP, x402). Um eventual endpoint/MCP do escore de confluência seria alinhado ao mercado, mas fora do escopo atual.

### Gaps

- Limites exatos do Gecko AI (consultas, gating, idiomas) não confirmados em fonte oficial.
- Se a cota de créditos de IA na API free do CMC já foi lançada até dez/2026: não confirmado.
- Qualidade/precisão das análises de IA: nenhuma avaliação independente encontrada.

---

## 3. Dashboards, watchlists, portfólio e alertas

### Takeaway

Ambos oferecem watchlist, portfólio (manual + carteiras) e alertas de preço gratuitos com conta; o CMC limita alertas a 3 no free do CMC AI (segundo página de pricing do CMC AI). O CryptoRadar não tem alertas nem portfólio — escolha deliberada, mas é a lacuna funcional mais visível vs. agregadores.

### Cited Findings

- [OFICIAL-indexado] CMC: portfólio, alertas, indicadores, DEX discovery, CMC AI; alertas de preço no app móvel e "AI Alerts" no CMC AI — [CMC Academy – Features](https://coinmarketcap.com/academy/article/coinmarketcap-features-track-research-and-build-with-crypto-data) ; registro de transações com data, taxa e notas — [CMC Made Simple](https://coinmarketcap.com/academy/article/coinmarketcap-made-simple-a-breakdown-of-cmc-products-features)
- [OFICIAL-indexado] CMC price alerts: 3 (free) vs ilimitado (pago) — [CMC AI Pricing](https://coinmarketcap.com/cmc-ai/pricing/); contradito por [TERCEIROS] review 2026 que diz não haver limites — [CEX.IO University](https://university.cex.io/best-crypto-price-alerts-app/)
- [TERCEIROS] Alertas de preço do CMC só no app móvel, por e-mail ou push — [Captain Trading](https://captain-trading.com/en/free-trading-course/coinmarketcap-guide)
- [OFICIAL-indexado] CoinGecko Premium: rastrear até **100 carteiras on-chain** no portfólio, sem anúncios, multiplicador 1,2× de Candy, newsletter premium, e-books — [Suporte CoinGecko](https://support.coingecko.com/hc/en-us/articles/4538151655833-How-to-Subscribe-to-CoinGecko-Premium)
- [OFICIAL – App Store] App CoinGecko descreve alertas de preço e "large mover alerts" (sem vincular a plano pago) — [App Store](https://apps.apple.com/us/app/coingecko-crypto-tracker/id1390323960)
- [TERCEIROS] CoinGecko Premium: rastreamento ampliado de carteiras, transações manuais ilimitadas — [CryptoAdventure 2026](https://cryptoadventure.com/coingecko-review-2026-trust-score-accuracy-portfolio-tracking-and-api-pricing/)
- [TERCEIROS] CoinStats: Basic grátis até 10 portfólios e 20.000 transações, alertas de preço customizados no free; Degen até 500 portfólios e 1.000.000 transações — [CopyTradeInsider](https://www.copytradeinsider.com/blog/best-ai-crypto-portfolio-trackers-2026/) ; [U.Today](https://u.today/coinstats-app-launches-degen-plan-with-unlimited-daily-syncs-details)

### Inferences

- Para usuário brasileiro de varejo, "acompanhar + ser avisado" é atendido gratuitamente por CMC/CoinGecko/CoinStats. O CryptoRadar compete em "entender o estado técnico agora", não em tracking.

### Gaps

- Limite de itens em watchlist do CMC/CoinGecko e limite de alertas no free do CoinGecko: não confirmado.

---

## 4. Planos free vs pagos (consumidor e API) e anúncios

### Takeaway

Consumidor: CoinGecko Premium ≈ US$9,90/mês ou US$99,90/ano (sem anúncios + Gecko AI); CMC monetiza IA via planos CMC AI (US$7–70/mês preço normal) e não há assinatura "ad-free" do site confirmada. APIs: CMC free 15k créditos/mês, pagos US$29–699/mês; CoinGecko Demo free 10k/mês, pagos US$35–999/mês+.

### Cited Findings

**CMC API (TERCEIROS consistentes; página oficial inacessível)**

- Basic grátis ~15.000 créditos/mês, ~50 req/min (uso comercial: fontes conflitam); Hobbyist US$29/mês 150k; Startup US$79/mês 450k, 600 req/min; Standard US$299/mês 2M; Professional US$699/mês 5M, 1.200 req/min; anual até ~20% desconto; 1 crédito por 100 pontos de dados — [apis.io](https://apis.io/plans/coinmarketcap/coinmarketcap-plans-pricing/) ; [devrels.xyz](https://devrels.xyz/articles/coinmarketcap-api-pricing-and-builder-guide) ; [rfp.wiki](https://www.rfp.wiki/crypto/digital-assets-nfts/crypto-data-analytics-market-risk/coinmarketcap). Conflito: altFINS lista Builder US$35/Startup US$95/Growth US$375/Professional US$875 — [altFINS](https://altfins.com/knowledge-base/coinmarketcap-api/) (provavelmente desatualizado/errado).
- [OFICIAL-indexado] x402 pay-per-request US$0,01 USDC — [CMC AI Agent Hub](https://coinmarketcap.com/api/documentation/ai-agent-hub)

**CoinGecko API (TERCEIROS)**

- Demo grátis 10.000 créditos/mês, 30 ou 100 req/min (conflito), atribuição obrigatória; Basic US$35/mês (US$29 anual) 100k, 250–300/min (conflito); Analyst US$129/mês 500k, 500/min, histórico desde 2013, WebSocket, webhooks; Lite US$499/mês (US$399,20 anual) 2M; Pro US$999/mês 5M, até 1.000/min; Pro+ 8M US$1.598, 10M US$1.998, 15M US$2.997; Enterprise acima — [apicostcalc](https://apicostcalc.com/coingecko.html) ; [costbench](https://costbench.com/software/blockchain-data-api/coingecko-api/) ; [tradingtoolsdirectory (nov/2026)](https://tradingtoolsdirectory.com/tools/coingecko-api/) ; [spark.money](https://www.spark.money/tools/crypto-api-pricing-comparison)

**Consumidor**

- [OFICIAL-indexado] CoinGecko Premium: "14 dias grátis, depois US$99,9/ano" — [CoinGecko Premium Pricing](https://www.coingecko.com/en/premium/pricing); App Store: mensal US$9,90 / anual US$99,90 — [App Store](https://apps.apple.com/us/app/coingecko-crypto-tracker/id1390323960); promo Black Friday 23/11–06/12/2026 (US$6,08/mês anual no 1º ano, encerrada) — [CoinGecko Black Friday 2026](https://www.coingecko.com/black-friday-2026)
- [OFICIAL-indexado] Planos CMC AI: Free / Essential US$7 / Plus US$14 / Max US$70 (preços normais por mês) — [CMC AI Pricing](https://coinmarketcap.com/cmc-ai/pricing/)
- [TERCEIROS] CoinStats Premium ~US$13,99/mês (out/2026), 7 dias de trial; Degen preço conflitante (~US$89/mês, lifetime US$399, ou não publicado) — [CryptoTicker](https://cryptoticker.io/en/coinstats-review-portfolio-tracker/) ; [FruitPunch](https://fruitpunch.ai/review/coinstats)

**Anúncios**

- [TERCEIROS] CMC free com "interface poluída, anúncios intrusivos, elementos sobrepostos"; CoinGecko tem anúncios a menos que pague US$9,90/mês (fonte é a concorrente Coinranking) — [Coinranking blog](https://coinranking.com/blog/coinmarketcap-vs-coingecko-vs-coinranking-app/) ; [Startupik](https://startupik.com/coinmarketcap-vs-coingecko-which-crypto-data-platform-is-better/)
- [PRESS RELEASE] CoinGecko lançou "Partner Platform" unificada de Ads & Partners (abr/2026) — reforça modelo de receita por publicidade — [Business Wire](https://www.businesswire.com/news/home/20260422278803/en/CoinGecko-Expands-Beyond-Price-Tracking-With-Market-Intelligence-and-Unified-Ads-Partner-Platform)
- Plano pago "sem anúncios" no site CMC: não confirmado.

### Inferences

- O CryptoRadar ser 100% grátis e (presumivelmente) sem anúncios é um diferencial de UX frente a sites monetizados por ads/conteúdo patrocinado; e o modelo por créditos do CMC AI (4 Pro questions/mês no free) mostra que "análise explicada" é tratada como recurso premium pelo líder.

### Gaps

- Preços oficiais das APIs não verificados ao vivo (sites bloqueados); tratar como "terceiros consistentes".

---

## 5. Padrões de UX (rankings, heatmaps, visão de mercado, densidade) e o que usuários elogiam/criticam

### Takeaway

Padrão dominante: tabela-ranking densa por market cap + barra de indicadores globais (F&G, altcoin season, dominância) + heatmaps de treemap + páginas de moeda com gráfico e, agora, bloco de IA. Críticas recorrentes ao CMC: poluição visual/anúncios e conflito de interesse (Binance). CoinGecko: elogiado pelo visual limpo e independência, criticado por ser menos polido e ter ads.

### Cited Findings

- [TERCEIROS] CMC "mais carregado"; CoinGecko "design limpo, direto" — [Startupik](https://startupik.com/coingecko-vs-coinmarketcap-which-crypto-data-site-is-better/); outra visão: CoinGecko "mais focado em dados, menos polido visualmente"; CMC indicado para traders experientes que querem detalhe — [CryptoProsperity (2025)](https://cryptoprosperity.org/coinmarketcap-vs-coingecko/)
- [TERCEIROS] CMC criticado por rankings imprecisos e priorizar projetos ligados à Binance (dona); preocupações históricas com cálculo de volume — [BitDegree](https://www.bitdegree.org/crypto/coinmarketcap-review) ; [2 Crypto Guys](https://2cryptoguys.com/coinmarketcap)
- [TERCEIROS] Reviews de app do CMC: usuários reclamam de anúncios — [JustUseApp](https://justuseapp.com/en/app/1282107098/coinmarketcap-crypto-prices/reviews)
- [OFICIAL-indexado] Heatmap do CoinGecko combina treemap + F&G + dominância numa só tela — [CoinGecko Heatmap](https://www.coingecko.com/en/heatmap)
- [TERCEIROS, sem fonte primária] CoinGecko buscando venda a ~US$500M (jan/2026) — [MEXC News](https://www.mexc.com/news/473828)
- Coin360 (heatmap treemap clássico): nenhuma fonte encontrada nesta pesquisa — não confirmado.
- [PRESS RELEASE, 11/06/2026] Blockworks adquiriu a Messari; [TERCEIROS] preço ~US$10M vs pico de ~US$300M — [Business Wire](https://www.businesswire.com/news/home/20260611031601/en/Blockworks-Acquires-Messari-Combining-the-Two-Largest-Crypto-Data-Platforms) ; [LiveBitcoinNews](https://www.livebitcoinnews.com/blockworks-buys-messari-for-10m-after-a-300m-valuation-peak/). Status dos planos Lite/Pro da Messari conflitante — [Coinranking blog](https://coinranking.com/blog/best-crypto-market-data-apis/)
- [TERCEIROS] Coinranking API: free 10k req/mês e plano pago desde US$24 por 500k (conflita com outra fonte que diz 20k) — [CoinStats blog](https://coinstats.app/blog/top-coinmarketcap-api-alternatives-for-crypto-data/) ; [Coinranking blog](https://coinranking.com/blog/best-coingecko-alternatives/)

### Inferences

- Usuários já estão acostumados a "uma tela de mercado com gauge de sentimento + heatmap". O CryptoRadar pode adotar o padrão de heatmap/tabela, mas colorindo pelo **escore de confluência** (por estratégia) em vez de variação 24h — algo que nenhum agregador oferece.
- Atenção à densidade: crítica ao CMC é excesso; elogio ao CoinGecko é limpeza.

### Gaps

- Pesquisas quantitativas de satisfação (NPS, notas por recurso) não encontradas. Coin360 sem dados.

---

## 6. Localização em português (Brasil)

### Takeaway

Ambos têm versão pt-br do site; a do CoinGecko parece mais completa; a do CMC é parcial (FAQ com respostas em inglês). Nenhum tem foco editorial/brasileiro em AT; conteúdo de IA em pt-br não confirmado.

### Cited Findings

- [OFICIAL-indexado] CoinGecko pt-br: seletor com "Português (PT-BR)" entre idiomas populares; interface traduzida ("Capitalização de mercado", "Carteiras"); página de BRL; trending por país (Brasil) — [CoinGecko BRL](https://www.coingecko.com/pt-br/currencies/brl) ; [Derivativos pt-br](https://www.coingecko.com/pt-br/derivatives)
- [OFICIAL – App Store] App CoinGecko lista só inglês como idioma — [App Store pt-BR](https://apps.apple.com/us/app/coingecko-%E5%8A%A0%E5%AF%86%E8%B2%A8%E5%B9%A3%E8%BF%BD%E8%B9%A4%E5%99%A8/id1390323960?l=pt-BR)
- [OFICIAL-indexado] CMC pt-br: "Bem-vindo ao CoinMarketCap.com!"; FAQ pt-br com várias respostas ainda em inglês (ex.: metodologia de preços) — [CMC pt-br](https://coinmarketcap.com/pt-br/5) ; [CMC FAQ pt-br](https://coinmarketcap.com/pt-br/faq/)
- [TERCEIROS] Tutorial em português de uso do CMC (2026) — [DEXTools](https://www.dextools.io/tutorials/how-to-use-coinmarketcap-crypto-research-tutorial-2026-pt)

### Inferences

- Um produto nativo em PT-BR, com textos explicativos de AT escritos para brasileiros, tem espaço — os líderes traduzem interface, não o raciocínio técnico.

### Gaps

- Se CMC AI / Gecko AI / Market Insights respondem em português: não confirmado. Preço em BRL no Premium/CMC AI: não confirmado.
