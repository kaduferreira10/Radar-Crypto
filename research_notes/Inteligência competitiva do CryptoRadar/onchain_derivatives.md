# On-chain and derivatives analytics platforms as indirect competitors of CryptoRadar (CryptoQuant, Glassnode, CoinGlass, Santiment; brief notes on Coinalyze, Laevitas, Velo)

Research date: 2026-12-08.

**How this was checked.** Direct fetches failed for cryptoquant.com, glassnode.com, coinglass.com and santiment.net: their hosts are outside this session's allowed network, so the pages could not be loaded. All findings come from web-search results. These include snippets the search engine indexed from official pages (cryptoquant.com/pricing, docs.cryptoquant.com, studio.glassnode.com/pricing, app.santiment.net/pricing, academy.santiment.net, coinglass.com, laevitas.ch) and from third-party reviews.

**Labels used below:**

- **[OFFICIAL-snippet]**: from an official domain, but seen only through a search result, not a full page read.
- **[3P]**: a third-party source.
- **[UNCONFIRMED]**: sources conflict, or only weak sources support it.

Re-check every price on the live official pricing pages before publishing. To fetch them directly, the four domains above must be added to the session's network allowlist.

## 1. Core data offered (on-chain, exchange flows, derivatives, social)

### Takeaway

Each product has a different focus:

- **CryptoQuant and Glassnode** are mainly on-chain and exchange-flow platforms, with derivatives data added on.
- **CoinGlass** is a derivatives specialist: open interest, funding, liquidations and heatmaps, long/short ratios and options.
- **Santiment** is the social and sentiment specialist, layered on top of on-chain data.

None of them computes a technical-indicator confluence score of the kind CryptoRadar produces.

### Cited Findings

**CryptoQuant**

- The homepage advertises real-time alerts by email and Telegram on fund movements, whale transactions and preset market signals. [OFFICIAL-snippet] — [CryptoQuant](https://cryptoquant.com/)
- Its MCP page cites "200+ on-chain metrics across 490+ assets" for the broader dataset. The MCP server's asset groups are BTC, ETH, XRP, TRON, stablecoins, ERC-20 tokens and alts. [OFFICIAL-snippet] — [CryptoQuant MCP](https://cryptoquant.com/mcp); [MCP Server (Beta) user guide](https://userguide.cryptoquant.com/api/mcp-server-beta)
- The API supported-assets catalog lists BNB, SOL, DOGE, ADA and many other coins. [OFFICIAL-snippet] — [Supported Assets](https://docs.cryptoquant.com/catalog/supported-assets)
- Plans are split into "market data" and "on-chain data". On-chain data starts on the Professional plan, while market data is available on every plan at a resolution that depends on the plan. [OFFICIAL-snippet] — [CryptoQuant](https://cryptoquant.com/); [Pricing](https://cryptoquant.com/pricing)

**Glassnode**

- The Advanced plan is described as "300+ metrics" for personal charting and research. [OFFICIAL-snippet] — [Glassnode Studio pricing](https://studio.glassnode.com/pricing)
- Glassnode has expanded its ERC-20 token coverage. [OFFICIAL-snippet] — [Glassnode research: ERC-20 support](https://research.glassnode.com/glassnode-expands-erc-20-token-support/)
- It offers point-in-time (non-revised) metrics. The 2026 changelog reports a publication lag of about 9.5 minutes (P99 over 30 days) for point-in-time data. Computing a metric usually takes 1 to 10 minutes. [OFFICIAL-snippet] — [Point-in-Time Metrics](https://docs.glassnode.com/data/point-in-time-metrics); [Changelog 2026](https://docs.glassnode.com/introduction/changelog/2026); [Data Availability](https://docs.glassnode.com/data/general-information/data-availability)
- A 2026 review covers Glassnode's derivatives data alongside its on-chain metrics. [3P] — [CryptoAdventure Glassnode review 2026](https://cryptoadventure.com/glassnode-review-2026-on-chain-metrics-derivatives-data-alerts-and-pricing/)

**CoinGlass**

- Each coin's futures page shows open interest, OI-weighted funding (per 8 hours plus an annualized figure), 24h liquidations, long/short ratios and OI broken out by exchange. [OFFICIAL-snippet] — [BTC Futures](https://www.coinglass.com/currencies/BTC/futures); [SOL Futures](https://www.coinglass.com/currencies/SOL/futures)
- The homepage shows options OI. The API covers options max pain and exchange-level options OI and volume history. [OFFICIAL-snippet] — [CoinGlass](https://www.coinglass.com/); [CoinGlass API docs](https://docs.coinglass.com/)
- The API covers "30+ exchanges", in tiers from a free Hobbyist plan up to Enterprise. Whale alerts and WebSocket streams are limited to higher tiers. [OFFICIAL-snippet] — [CoinGlass API docs](https://docs.coinglass.com/)
- The liquidation heatmap has three models (Model 1, 2 and 3). [3P] — [DEV Community heatmap guide](https://dev.to/deanding/coinglass-liquidation-heatmap-guide-2026-advanced-reading-backtested-rules-and-api-integration-18hi); [swiftedge](https://swiftedge.uk/best-liquidation-heatmap)
- One review calls the heatmaps reconstructions from throttled exchange feeds, best read as "pressure zones". [3P] — [cryptoticker review](https://cryptoticker.io/en/coinglass/reviews/)
- CoinGlass also tracks Hyperliquid whales (positions above $1M per wallet). [3P] — [GitHub gist review](https://gist.github.com/deeg5086/886b445b3b5e586ab95434017ab8bc61)
- Coin pages exist for newer assets such as HYPE and LIT. [OFFICIAL-snippet] — [HYPE Futures](https://www.coinglass.com/currencies/HYPE/futures)

**Santiment**

- Its social metrics are social_volume_total, social_dominance_total and sentiment_weighted_total, plus per-source variants for Twitter, Telegram and Reddit. [OFFICIAL-snippet] — [Santiment MCP Connector](https://academy.santiment.net/mcp-connector/)
- "Social Volume" detects genuine mentions of an asset across several social platforms. [OFFICIAL-snippet] — [Case study: social volume](https://academy.santiment.net/education-and-use-cases/case-study-social-volume/)
- Santiment also offers on-chain metrics such as network growth, whale moves, exchange flows and MVRV. [3P] — [blockchain.news on Santiment alerts](https://blockchain.news/flashnews/santiment-alerts-automate-btc-eth-xrp-link-signals-with-whale-5-moves-50-network-growth-1-000-eth-exchange-drop-500-social-spikes-mvrv-buy-zone); [CryptoAdventure Santiment review 2026](https://cryptoadventure.com/santiment-review-2026-on-chain-metrics-social-signals-alerts-and-api-limits/)

**Coinalyze, Laevitas, Velo (brief)**

- **Coinalyze** offers aggregated OI, funding, long/short ratios and liquidation estimates, free and with alerts. [3P] — [Buildix blog](https://www.buildix.trade/blog/coinalyze-vs-buildix-vs-laevitas-best-crypto-orderflow-platform-2026); [aperiodic pricing comparison](https://aperiodic.io/compare/pricing)
- **Laevitas** focuses on derivatives and options. [OFFICIAL-snippet] — [Laevitas](https://www.laevitas.ch/)
- **Velo** is a derivatives data and charting platform. [3P] — [aperiodic: Velo](https://aperiodic.io/compare/vendors/velo); [captain-trading Velo guide](https://captain-trading.com/en/free-trading-course/velo-data)

### Inferences

- CoinGlass is the closest overlap with CryptoRadar's derivatives factors (OI vs price, funding extremes). It shows the raw data for nearly every perp-listed coin, for free, but does not turn it into a per-asset score.
- CryptoQuant, Glassnode and Santiment overlap with CryptoRadar mainly in the "market context" role. Their core differentiators (on-chain flows, social data) are absent from CryptoRadar.

### Gaps

- No exact official count of coins with full on-chain coverage for Glassnode, or for Santiment's "full metric" assets. CryptoQuant's 490+ assets figure is for its broader dataset; full on-chain depth is concentrated in BTC, ETH and a few others, which is my inference.
- Total CoinGlass coin and exchange count on the web app was not confirmed. "30+ exchanges" is the API figure.

## 2. Technical-analysis and signal features, screeners, dashboards, AI

### Takeaway

None of these platforms offers a technical-indicator confluence score; their "signals" are on-chain or derivatives alerts and analyst commentary. AI work in 2025–2026 has gone mainly into **MCP servers**, which let external AI assistants such as Claude or ChatGPT query their data. None of them has an AI built into its own interface that explains the market to beginners. Santiment adds NLP-based social metrics.

### Cited Findings

**CryptoQuant**

- **QuickTake** is short-form analysis posted on the platform by community "Verified Authors". [OFFICIAL-snippet] — [Become a Verified Author](https://cryptoquant.com/verified-author); [CryptoQuant MCP](https://cryptoquant.com/mcp)
- The **MCP Server (Beta)** gives AI assistants tools to search CryptoQuant research and QuickTake posts. Research and QuickTakes are free in the MCP beta. [OFFICIAL-snippet] — [MCP Server (Beta)](https://userguide.cryptoquant.com/api/mcp-server-beta); [MCP guide](https://docs.cryptoquant.com/guides/mcp-server)
- One review says the MCP server supports 245+ metrics with natural-language queries and AI interpretation. [3P, UNCONFIRMED] — [CryptoAdventure CryptoQuant review 2026](https://cryptoadventure.com/cryptoquant-review-2026-on-chain-analytics-exchange-flows-and-market-intelligence/); [aisystemscommerce](https://www.aisystemscommerce.com/post/cryptoquant-review-on-chain-analytics-and-ai-market-timing-for-crypto-operators)
- The homepage offers "preset market signals" as alerts. [OFFICIAL-snippet] — [CryptoQuant](https://cryptoquant.com/)

**Glassnode**

- An MCP server for AI agents is listed in both paid tiers. [OFFICIAL-snippet] — [Studio pricing](https://studio.glassnode.com/pricing)
- "Agentic payments" let AI agents pay per call: $0.05 per metric call and $0.01 per metadata call, in USDC on Base. [OFFICIAL-snippet] — [Glassnode research: Agentic Payments](https://research.glassnode.com/agentic-payments-glassnode-data-for-your-ai-agent/)
- I found no evidence of a Glassnode in-app AI assistant. [UNCONFIRMED]

**Santiment**

- A **screener** filters and ranks assets by any metric, using thresholds or percentage changes. [OFFICIAL-snippet] — [MCP Connector](https://academy.santiment.net/mcp-connector/)
- "Social Volume AI" is a metric built with NLP and named-entity recognition. The AI also detects narratives within daily message volume. [OFFICIAL-snippet] — [Sanbase chart: Social Volume AI](https://app.santiment.net/charts/new-metric-social-volume-ai-13356)
- **Social Trends** is a feature in Sanbase. [OFFICIAL-snippet] — [Social Trends](https://academy.santiment.net/sanbase/social-trends/)
- Community and analyst **Insights** include weekly anomaly reports. For example, a "Social Dominance Spike" fires when a value is more than 3 standard deviations above its 30-day level. [OFFICIAL-snippet] — [Weekly Anomaly Report](https://app.santiment.net/insights/read/the-weekly-anomaly-report-august-12th-19th-11170)
- An MCP connector lets AI assistants read insights, screen assets and pull metrics. [OFFICIAL-snippet] — [MCP Connector](https://academy.santiment.net/mcp-connector/)

**CoinGlass**

- Mostly dashboards: heatmaps, a funding table, OI and liquidation charts, and a "crowded leverage" gauge based on OI relative to market cap on coin pages. [OFFICIAL-snippet] — [BTC Futures](https://www.coinglass.com/currencies/BTC/futures)
- I found no AI feature in the sources reviewed. [UNCONFIRMED]

### Inferences

- An in-app, Portuguese-language "explain this score" experience for beginners is not offered by any of these four. AI here is aimed at power users who run their own agents via MCP.
- Santiment's screener is the nearest equivalent to a multi-asset scan, but it filters on raw metric thresholds rather than a composite score.

### Gaps

- Could not confirm whether CryptoQuant has a native in-app AI chat, beyond MCP and reviews.
- Could not confirm whether Glassnode has an in-app AI assistant.
- Could not confirm whether CoinGlass has AI features.

## 3. Alerts (types and limits)

### Takeaway

All of them except free CoinGlass gate alert counts by plan:

| Platform    | Alert limits                                                         |
| ----------- | -------------------------------------------------------------------- |
| CryptoQuant | 1 on Free (third-party figure) / 5 on Advanced / 20 on Professional  |
| Glassnode   | 10 on Advanced / 500 on Professional                                 |
| Santiment   | 3 on Free (active for 30 days) / 20 on Pro / 50 on Max (conflicting) |
| Velo        | No alerts on the free tier                                           |
| Coinalyze   | Free alerts                                                          |

### Cited Findings

- **CryptoQuant:** Advanced includes 5 custom alerts and Professional 20 [OFFICIAL-snippet] — [Pricing](https://cryptoquant.com/pricing). The free plan has 1 alert [3P] — [Gate review](https://www.gate.com/crypto-wiki/article/cryptoquant-review). Delivery is by email and Telegram, for fund movements, whale transactions and preset signals [OFFICIAL-snippet] — [CryptoQuant](https://cryptoquant.com/).
- **Glassnode:** Advanced has 10 alerts and Professional 500. [OFFICIAL-snippet] — [Studio pricing](https://studio.glassnode.com/pricing)
- **Santiment:** Free has 3 alerts, active for 30 days. The Academy lists Pro at 20 and Max at 50 [OFFICIAL-snippet] — [Sanbase Plans (Academy)](https://academy.santiment.net/products-and-plans/sanbase-plans/). Santiment's API plans page shows 20 for both Pro and Max, so the two official pages conflict [OFFICIAL-snippet] — [SanAPI Plans](https://academy.santiment.net/products-and-plans/sanapi-plans/). Alerts can be set on almost any metric, including social volume and trending words [OFFICIAL-snippet] — [Social trend alerts](https://academy.santiment.net/education-and-use-cases/social-trend-alerts/).
- **CoinGlass:** alerts cover price, volume, volatility, OI, wallets and whales, delivered through several channels. Tier limits are not stated. [3P] — [cryptoticker](https://cryptoticker.io/en/coinglass/reviews/); [gate.com CoinGlass review](https://www.gate.com/crypto-wiki/article/coinglass-review-liquidation-data-features)
- **Velo:** no alerts on the free tier. **Coinalyze:** free with alerts. [3P] — [captain-trading Velo guide](https://captain-trading.com/en/free-trading-course/velo-data); [Substack tools post](https://substack.com/home/post/p-146913086)

### Inferences

- Alerts are a standard paid lever across the category. CryptoRadar has no alerts, which is a gap relative to all of them. Its free, no-signup model is the counter-position.

### Gaps

- The Santiment Max alert count conflicts between official pages, and the Academy page may be about 13 months old.
- The CryptoQuant free-plan alert count comes from a third party only.
- CoinGlass alert limits per tier were not found.

## 4. Plans, prices and exact free-plan limits

### Takeaway

Two gaps stand out on the free side:

- **CryptoQuant Free** is very limited: daily market data, 30 days of history, no on-chain data.
- **Glassnode** may no longer have a free tier; sources conflict.

On price:

- **Santiment Free** has a 30-day lag on restricted metrics.
- **CoinGlass** has the most generous free tier; its paid Prime plan ($28/month) mainly unlocks the heatmap.
- Entry paid prices run from about $28 to $49 a month.

### Cited Findings

**CryptoQuant** [OFFICIAL-snippet unless noted] — [Pricing](https://cryptoquant.com/pricing); [Homepage](https://cryptoquant.com/); [Plans & Limits](https://docs.cryptoquant.com/guides/plans-and-limits); [API Credits](https://docs.cryptoquant.com/guides/api-credits)

| Plan         | Price                                                                                                                       | What you get                                                                                                                  |
| ------------ | --------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Basic        | Free                                                                                                                        | 10,000 API credits a month; market data at daily resolution; 30 days of history                                               |
| Advanced     | $39/month, or $29/month billed yearly                                                                                       | Hourly market data; 1 year of history; 5 alerts; API at 60 requests a minute                                                  |
| Professional | $109/month, or $99/month billed yearly                                                                                      | Market data down to the minute; on-chain data at daily resolution; 1 year of history; 20 alerts; API at 120 requests a minute |
| Premium      | About $799/month, or about $699/month billed yearly [3P, UNCONFIRMED] — [cryptint](https://cryptint.io/compare/cryptoquant) | Full history; hourly, 10-minute and per-block on-chain data; unlimited credits; commercial licence                            |

- Another listing shows "Professional from $584/month billed annually", which conflicts with the official $109. [UNCONFIRMED] — [cryptint](https://cryptint.io/compare/cryptoquant)
- A 7-day trial is reported only by affiliate pages. [3P] — [affiliateweapons](https://affiliateweapons.com/affiliate-tools/cryptoquant/)
- The Black Friday promotion page appears to be stale; it is about 565 days old. — [Promotion](https://cryptoquant.com/promotion)

**Glassnode**

- **Advanced:** $49/month. Daily (24h) resolution, 300+ metrics, 10 alerts, and an "API Light" for 14 days. [OFFICIAL-snippet] — [Studio pricing](https://studio.glassnode.com/pricing)
  - One third-party site says $99 monthly, or $49 billed yearly (as of 2026-07-16). [3P] — [ComparEdge](https://comparedge.com/tools/glassnode/pricing)
  - The "Light API" is said to be capped at 50 calls a day. [3P, UNCONFIRMED] — [cryptint](https://cryptint.io/compare/glassnode)
- **Professional:** resolution down to 10 minutes and 500 alerts. No public fixed price; third parties cite either about $999/month or "custom". [OFFICIAL-snippet + 3P] — [Studio pricing](https://studio.glassnode.com/pricing); [ordertide](https://www.ordertide.org/news/glassnode-review)
- **Free tier: conflicting.**
  - The pricing page snippet shows no free tier. [OFFICIAL-snippet] — [Studio pricing](https://studio.glassnode.com/pricing)
  - An older support FAQ says a "Standard (Free)" account gets all Basic metrics at 24h resolution, which may be outdated. — [Support FAQ](https://support.glassnode.com/)
  - Third parties split: "free tier gone" ([ordertide](https://www.ordertide.org/news/glassnode-review)) versus "Standard $0, T1 metrics, 24h, 1 alert, lagged data" ([cryptint](https://cryptint.io/compare/glassnode)). [UNCONFIRMED]

**CoinGlass**

- **Prime** (web only): $28/month, $78/quarter or $268/year. It unlocks the liquidation heatmap for all coins, longer ranges and auto-refresh. The free heatmap covers BTC and ETH only. [3P, consistent across multiple sources] — [swiftedge](https://swiftedge.uk/best-liquidation-heatmap); [cryptoticker](https://cryptoticker.io/en/coinglass/reviews/); [GitHub gist](https://gist.github.com/deeg5086/886b445b3b5e586ab95434017ab8bc61)
- **Free tier:** core dashboards (liquidations, OI, funding, long/short) can be viewed without an account. The main limit is historical depth. [3P] — [GitHub gist](https://gist.github.com/wbugg6/a9a8cbe01ba52a789bbd8337178beda6)
  - The 24h heatmap view is free without login. [3P] — [DEV Community](https://dev.to/deanding/coinglass-liquidation-heatmap-guide-2026-advanced-reading-backtested-rules-and-api-integration-18hi)
  - Free-account ranges for BTC and ETH differ between sources (up to 1 year, versus 6 and 12 months). [UNCONFIRMED]
- **API:** a free Hobbyist tier, with paid tiers from about $29/month [OFFICIAL-snippet + 3P] — [API docs](https://docs.coinglass.com/). The heatmap endpoint sits on the "Professional" plan, quoted at either $699/month or $879/month; these figures conflict [UNCONFIRMED] — [swiftedge](https://swiftedge.uk/best-liquidation-heatmap).
- **Ownership:** CoinMarketCap reportedly acquired CoinGlass in September 2026, with the brand and pricing unchanged. This comes from a single third-party review. [UNCONFIRMED] — [swiftedge](https://swiftedge.uk/best-liquidation-heatmap)

**Santiment**

| Plan        | Price                     | Notes                                                                                                         |
| ----------- | ------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Free        | $0                        | 30-day lag on restricted metrics in Sanbase [OFFICIAL-snippet] — [Pricing](https://app.santiment.net/pricing) |
| Sanbase Pro | $49/month or $529/year    | Has a "Start Free Trial" button                                                                               |
| Sanbase Max | $249/month or $2,700/year | Minimum plan for real-time API data with no time lag                                                          |

- Paying with the SAN token gives a 20% discount on Pro and Max. [OFFICIAL-snippet] — [Pricing](https://app.santiment.net/pricing)
- Free-plan history: the Academy says partial access to restricted metrics, 2 years of history with the last 30 days cut off [OFFICIAL-snippet] — [Sanbase Plans](https://academy.santiment.net/products-and-plans/sanbase-plans/). A 2026 review says 1 year of history and a 30-day lag for both Free and Pro, removed on Max [3P] — [CryptoAdventure](https://cryptoadventure.com/santiment-review-2026-on-chain-metrics-social-signals-alerts-and-api-limits/). [Conflict]
- Pro API: 1 year of history with the last 30 days cut off. [OFFICIAL-snippet] — [SanAPI Plans](https://academy.santiment.net/products-and-plans/sanapi-plans/)

**Others**

- **Laevitas:** Free at $0 (1 week of history); Premium at $50/month per seat (1 year of history, CSV export); Enterprise at $500/month per seat (API history). [OFFICIAL-snippet] — [Laevitas](https://www.laevitas.ch/)
- **Velo:** $129/month removes the news delay; $199/month adds the API with full history. Entry price checked 2026-10-01. [3P] — [aperiodic: Velo](https://aperiodic.io/compare/vendors/velo)
- **Coinalyze:** free; API at 40 calls a minute. A third-party blog claims paid plans of $17–69, which I could not confirm. [3P] — [aperiodic](https://aperiodic.io/compare/pricing)

### Inferences

- For Brazilian retail users, the free options that actually compete with CryptoRadar are:
  - CoinGlass free (raw derivatives data, English, but CoinGlass also offers a Portuguese UI — not verified in this round)
  - Coinalyze free
  - Santiment free (lagged data)
- CryptoQuant and Glassnode are effectively paid products for anything beyond daily BTC/ETH context.
- All prices are in USD. With BRL conversion, $29–$49 a month is a meaningful cost for Brazilian retail, which supports CryptoRadar's free positioning.

### Gaps

- CryptoQuant Premium price and the "$584" figure.
- Glassnode free-tier existence and Professional price.
- CoinGlass API tier prices, and the CMC acquisition.
- Santiment free-plan history length (1 versus 2 years).

## 5. Target audience, learning curve, UX, presentation for non-experts

### Takeaway

- **CryptoQuant and Glassnode** target analysts, funds and advanced traders. Their metrics (SOPR, MVRV, MPI) are hard to read without study.
- **CoinGlass** is the most accessible to retail derivatives traders, but its heatmaps are easy to misread.
- **Santiment** adds education (Academy, Insights), yet it is still dense.

None of them is in Portuguese-first, simplified-score form.

### Cited Findings

- **CryptoQuant:** on-chain metrics such as SOPR, MVRV and MPI "require study to avoid misinterpretation". Beginners should expect a learning curve; the dashboard is described as user-friendly. One review says it is less suitable for users who want a simple token screener or beginner dashboard. [3P] — [CryptoAdventure CryptoQuant 2026](https://cryptoadventure.com/cryptoquant-review-2026-on-chain-analytics-exchange-flows-and-market-intelligence/); [CaptainAltcoin](https://captainaltcoin.com/cryptoquant-review/); [cryptolinks](https://cryptolinks.com/3424/cryptoquant)
- **CryptoQuant:** QuickTake community posts act as a layer that interprets the data in plain language. [OFFICIAL-snippet] — [Verified Author](https://cryptoquant.com/verified-author)
- **Glassnode:** positioned as "Digital Asset Market Intelligence" for institutions. Professional and enterprise focus, with point-in-time data for quantitative users. [OFFICIAL-snippet] — [Glassnode](https://glassnode.com/); [PIT metrics](https://docs.glassnode.com/data/point-in-time-metrics). Its research blog and weekly reports educate users. [OFFICIAL-snippet] — [research.glassnode.com](https://research.glassnode.com/agentic-payments-glassnode-data-for-your-ai-agent/)
- **CoinGlass:** reviews call its presentation clear "even for newcomers" and say no paid account is needed for basic data. Beginner guides warn that heatmaps are not a crystal ball or a reversal signal. [3P] — [obolcryptocoin](https://obolcryptocoin.com/reviews/trading-tools-coinglass/); [cryptouniversity](https://cryptouniversity.network/news/coinglass-for-beginners-understanding-liquidations-and-market-heat-without-panic); [Medium beginner guide](https://medium.com/@livexrpnews/coinglass-free-order-flow-tool-complete-beginner-guide-2026-bfad2b612869)
- **Santiment:** offers an Academy "getting started" guide, worked case studies and community Insights. [OFFICIAL-snippet] — [Getting started](https://academy.santiment.net/santiment-introduction/); [Case study](https://academy.santiment.net/education-and-use-cases/case-study-social-volume/)

### Inferences

- **UX pattern across the category:** expert-grade charts with education bolted on (academies, blogs, QuickTakes), plus AI through MCP for power users.
- **CryptoRadar's opening:** one normalized score with plain-Portuguese factor explanations is a distinct, simpler presentation.
- **Limitation:** its derivatives factors are shallower than CoinGlass's (Binance only, against 30+ exchanges aggregated).

### Gaps

- No official usage or user-base figures were found.
- No official statements on target personas were retrieved, because the pages could not be fetched.
- Portuguese-language support in each UI was not verified.
