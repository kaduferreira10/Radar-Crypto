# Voice of the User & UX Patterns for Crypto Technical-Analysis Tools (research date 2026-12-08)

> **Method note (read first):** Page fetching was blocked in this session for most hosts. trustpilot.com, coinedition.com, agenciabrasil.ebc.com.br and anbima.com.br all failed to resolve. All findings below come from web-search result snippets and summaries, not from full pages. Quotes are excerpts the search engine surfaced and have **not** been checked word for word against the source page. No Reddit thread was retrieved directly. Several "Reddit" items reached us second-hand through mirrors, forums or vendor blogs. Many sources are competitors or vendors with an interest in the result, and they are labelled as such. **Anecdote** means one user's report. **Data** means a survey, an official statistic or a count. Re-verify any quote before publishing it.

## 1. Recurring complaints about existing tools

### Takeaway

The complaints that recur most often are about **paywalls and pricing**: TradingView's 2-indicators-per-chart free cap, plan tiers, price increases, surprise auto-renewals and delayed data. **Trust** is the other recurring theme: signal groups with no verifiable track record, AI or backtest overfitting, CoinMarketCap data integrity, and 3Commas API-key leaks. Complaints about Glassnode concern price and shallow lower tiers. I found little first-hand user voice on Glassnode.

### Cited Findings

**TradingView – indicator limit / paywall**

- The free (Basic) plan allows **2 indicators per chart**. Paid tiers allow 5, 10, 25 and 50 (source is LuxAlgo, a competitor that sells an "unlimited indicators" product) — [LuxAlgo compare: indicator limit](https://www.luxalgo.com/compare/tradingview/indicator-limit/). Another explainer says TradingView's own plan comparison confirms 2 for the free tier, and that some third-party sources still say 3 — [ChartWiseHub](https://chartwisehub.com/resolve/fix/tradingview-free-plan-features-and-limits/).
- A Turkish forum thread dated **13 Oct 2023** reports that TradingView cut the free-plan indicator count **from 3 to 2** ("Bu aralar çok abarttılar", roughly "they've been overdoing it lately"). Anecdotal, not confirmed by a primary source — [r10.net](https://www.r10.net/sorum-var/3849582-tradingview-ucretsiz-pakette-grafige-eklenecek-indikator-sayisini-3-den-2ye-dusurduler.html).
- A Trustpilot reviewer complains that on the free plan you can "only add 1 and 1/2 indicators" (anecdote, date not captured) — [Trustpilot TradingView p.10](https://www.trustpilot.com/review/tradingview.com?page=10).
- Even paying users complain about the indicator cap. A complaint is titled "TradingView limits the number of indicators even though I pay for the premium plan" — [Şikayetvar](https://www.sikayetvar.com/en/tradingview-us/tradingview-limits-the-number-of-indicators-even-though-i-pay-for-the-premium-plan-how-can-i-deal-with-this-q-27066).
- A vendor blog says everyone hits the indicator wall eventually, citing Reddit threads, YouTube comments and support tickets. It also documents a workaround: combining several indicators into one "all-in-one" Pine script. Opinion from a vendor — [supa.is (2026)](https://supa.is/article/tradingview-pine-script-free-plan-indicator-limit-combine-all-in-one-2026).
- A news piece covers a trader's backlash against the Basic plan: **30 drawings per chart**, delayed Forex data, slow indicators and chart-loading problems — [CoinEdition](https://coinedition.com/tradingview-faces-backlash-over-chart-restrictions-and-delayed-data/); [cryptonews.net](https://cryptonews.net/news/other/33772329/).
- There is an older Reddit thread titled "TradingView greedy as hell" (r/TradingView, **12 Dec 2023**, via a redlib mirror; content not retrieved) — [mirror](https://redlib.belloworld.it/r/TradingView/comments/18gx1g0/tradingview_greedy_as_hell).

**TradingView – price, renewals, rating**

- On the main Trustpilot domain TradingView has a **TrustScore of about 1.5/5** from about 1.2K reviews. Some regional Trustpilot domains show about 2.6–2.8 — [Trustpilot](https://www.trustpilot.com/review/tradingview.com?page=8); [Trustpilot AU](https://au.trustpilot.com/review/tradingview.com). One reviewer suspects many reviews are fake and placed to redirect users to other services, so treat the score with caution.
- Trustpilot reviewers say that "even on the Essential plan, not all important features are unlocked", and that a basic subscription now comes with a **10-minute data delay** that pushes users to higher tiers (anecdote) — [Trustpilot p.8](https://www.trustpilot.com/review/tradingview.com?page=8).
- A BBB complaint describes an annual Premium plan bought for about **$216 (Apr 2025)** that auto-renewed at **$599.40 (May 2026)** without notice the user could find. The account was downgraded after a chargeback. The dates in the listing look inconsistent — [BBB](https://www.bbb.org/us/oh/westerville/profile/trade-publications/tradingview-inc-0302-70124533/complaints).
- A competitor blog says TradingView raised prices **17–20% across all tiers in April 2026**: Plus $29.95→$34.95, Premium $59.95→$69.95, Ultimate $199.95→$239.95 a month. Not verified against TradingView's own pages — [StockAlarm blog](https://pro.stockalarm.io/blog/tradingview-price-increase-2026).
- A Babypips forum thread, "Does anyone here pay for TradingView Premium?", shows users weighing whether paid tiers are worth the cost — [Babypips](https://forums.babypips.com/t/does-anyone-here-pay-for-tradingview-premium/1243036?page=2).

**CoinMarketCap / CoinGecko – data integrity, ads**

- 2019: Bitwise told the SEC that "CoinMarketCap.com data is wrong", and CoinMarketCap acknowledged that the concerns were valid — [The Block](https://www.theblock.co/linked/17258/bitwise-report-coinmarketcap-com-data-is-wrong-coinmarketcap-admits-there-might-be-room-for-concern); [Bloomberg](https://www.bloomberg.com/news/articles/2019-03-25/crypto-aggregator-says-concerns-over-inaccurate-data-are-valid).
- Dec 2021: Crypto.com and Coinbase blamed CoinMarketCap for a glitch that briefly showed huge gains for many coins — [Al Jazeera](https://www.aljazeera.com/amp/news/2021/12/15/crypto-bigwigs-blame-coinmarketcap-com-for-data-glitches).
- 2023: Ergo said it spent more than a year trying to get CoinMarketCap to correct its circulating supply, and that it was asked to pay for the correction. Ergo said CoinGecko showed the figure correctly — [DailyCoin](https://dailycoin.com/coinmarketcap-integrity-questioned-amid-ergo-fee-controversy/).
- Older ad complaints say CoinMarketCap ran ads for scams such as BitConnect, ETHConnect and BitPetite (low-authority source) — [crypto.news](https://crypto.news/pitfalls-using-coinmarketcaps-prices-crypto-investor/).
- A 2025 study of eight crypto data providers, filed with the SEC, found labelling inconsistencies at both CoinGecko and CoinCap — [SEC file](https://www.sec.gov/file/cryptodata-sec-102525).

**Glassnode / CryptoQuant – price and complexity**

- An aggregator quotes a Trustpilot reviewer calling Glassnode's low tier (then $29) "nearly useless" because most metrics show only about 1 month of history. Key analytics sit behind the Professional plan. Glassnode's Trustpilot score is about 2/5 from only 17 reviews (small sample) — [CostBench](https://www.costbench.com/software/onchain-analytics/glassnode/hidden-costs/).
- Glassnode's sales page lists Professional "from $999/mo" — [Glassnode](https://glassnode.com/contact/sales). CSV/JSON downloads are available only on Professional — [Glassnode docs FAQ](https://docs.glassnode.com/general-info/faq).
- CryptoQuant's own comparison says its Professional plan is $99/mo billed yearly and puts Glassnode's full-API plan at $584/mo (self-interested source) — [CryptoQuant vs Glassnode](https://cryptoquant.com/alternatives/cryptoquant-vs-glassnode).

**Signal groups / "AI signals" – scams, no track record, overfitting**

- Malwaretips describes a scam pattern of "fake AI crypto signal groups" on WhatsApp and Telegram. Ads use celebrity endorsements, and joining requires an upfront fee — [Malwaretips](https://malwaretips.com/blogs/fake-ai-crypto-signal-groups-scam-on-whatsapp-and-telegram/).
- Guides advise trusting only groups that publish past signals with entry, date and outcome, **including losses**. They treat a claimed 90% win rate without any losing trades as a red flag, and say scam groups show cherry-picked wins — [Flexe.io](https://flexe.io/blog/crypto-telegram-signals-spot-real-winners-vs-scams-2025/); [MakeUseOf](https://www.makeuseof.com/what-are-crypto-signal-groups-reasons-you-shouldnt-trust-them).
- A Bitcointalk user (anecdote) says groups copy-paste other people's signals, delete failed ones and keep promoting their VIP channel — [Bitcointalk](https://bitcointalk.org/index.php?topic=5145598.0).
- A DEV Community post is titled "I joined a crypto signal group and sent funds, now nobody is responding" (first-person anecdote) — [DEV](https://dev.to/gatsbren76578/i-joined-a-crypto-signal-group-and-sent-funds-now-nobody-is-responding-is-this-a-scam-1b8n).
- An academic paper on deep RL for crypto trading notes that papers in this niche contain **overfitted backtest results** and proposes a test that estimates the probability of overfitting — [arXiv 2209.05559](https://arxiv.org/pdf/2209.05559v4). Risk.net reports that quant funds call crypto overfitting a "huge" risk because data is scarce — [Risk.net](https://www.risk.net/node/7873646).
- A worked example shows a backtest Sharpe of 2.51 collapsing to a profit factor of 0.83 in forward testing (one practitioner's example) — [DEV](https://dev.to/trendrider/how-to-avoid-overfitting-in-crypto-trading-bots-lessons-from-10000-backtested-trades-2oci).

**3Commas / bots – security**

- Dec 2022: after first blaming phishing, 3Commas admitted it was the source of a leak of users' exchange API keys. ZachXBT verified 44 victims who lost $14.8M. Binance and 3Commas declined to reimburse at least one user — [Decrypt](https://decrypt.co/118094/after-repeated-denials-3commas-admits-it-was-source-for-earlier-hacks/); [CoinDesk](https://www.coindesk.com/de/tech/2022/12/28/anonymous-twitter-user-leaks-alleged-3commas-api-database); [Blockworks](https://blockworks.co/news/crypto-trading-bot-platform-3commas-rocked-by-critical-api-leak).

### Inferences

- CryptoRadar is a free, read-only tool with no login and no API keys. That directly avoids the three loudest pain clusters: paywalls, renewal surprises and key-custody risk. The product should say this explicitly ("grátis, sem cadastro, não pedimos chaves de API").
- The signal-scam literature lists the trust markers users are told to look for: full history including losses, dates, entry and outcome. CryptoRadar's "auditable history" maps onto exactly these markers. It should show losses and misses, not only wins.
- The founder's thesis that the indicator limit is a pain point is supported: the 2-indicator cap is widely cited. But the complaint is about being **blocked from combining signals**, which is not the same as wanting more indicators on screen (see section 3).

### Gaps

- No Reddit thread could be fetched, so there are no verbatim, dated Reddit quotes on the TradingView alert limit, ads, or CoinGecko or CoinMarketCap ads.
- I could not confirm the current free-plan alert limit or the April 2026 price increase from TradingView's own pages.
- I found no App Store, Google Play or Product Hunt review excerpts.
- I found no first-hand user complaints about CryptoQuant.

## 2. Workflow fragmentation and demand for screeners / multi-timeframe confluence / transparency

### Takeaway

I found **no independent survey that counts how many analysis tools a crypto trader uses**. Evidence of fragmentation is indirect: multi-wallet and multi-exchange use, and platform switching. Demand for multi-timeframe confluence screeners shows up on the **supply side**: many small tools and Pine scripts have launched with this exact proposition. That suggests demand, but it also means the space is crowded.

### Cited Findings

- **Data (sponsored):** a Nansen/Reown survey of 1,000 US and UK crypto users found that **62% manage two or more wallets** and 48% need several wallets to reach different chains — [Decrypt (sponsored)](https://decrypt.co/317074/over-60-of-crypto-users-manage-two-or-more-wallets-reown?amp=1).
- **Data (vendor press release, Apr 2026):** 60% of active crypto traders changed their primary trading venue in the last 24 months — [AAP/Cision](https://www.aap.com.au/aapreleases/cision20260407ae28349/).
- **Data (old, 2019):** 59% of Asian traders use 3 or more exchanges (BDCenter survey of more than 800 traders) — [Cointelegraph](https://cointelegraph.com/news/experienced-traders-prefer-to-trade-on-desktop-computers-new-study-reveals).
- **Data (Kraken survey):** a Kraken survey reports that 79% of crypto traders care most about one exchange feature, which is not fees (the feature was not captured in the snippet) — [Kraken](https://www.kraken.com/gb/learn/how-to-choose-a-crypto-exchange-survey).
- **Supply-side evidence of demand for MTF confluence:**
  - An Apify actor combines 1h, 24h, 7d and 30d momentum into a 0–100 "timeframe alignment score" for the top 200 coins — [Apify](https://apify.com/gochujang/crypto-multi-timeframe-screener).
  - CIScreener covers Binance perps with multi-timeframe RSI, CVD and VWAP plus "confluence scoring" — [CIScreener](https://ciscreener.com/).
  - CryptoScreener247 checks Binance USDT pairs on RSI, MACD, EMA and Bollinger Bands across 15m to weekly timeframes, for free — [CryptoScreener247](https://www.cryptoscreener247.com/).
  - MarketScanner Pros' free tier is limited to 6 symbols per scan — [MarketScanner Pros](https://marketscannerpros.app/blog/best-free-crypto-screeners-2025).
  - A TradingView Pine script, "Multi-Timeframe Confluence Indicator – 4 Timeframes, No Guessing", scores signals from -8 to +8 in a single table — [TradingView script](https://www.tradingview.com/script/qLFyKqEz-Multi-Timeframe-Confluence-Indicator-4-Timeframes-No-Guessing).
- The "all-in-one Pine script" workaround is itself evidence that users want many signals folded into one view — [supa.is](https://supa.is/article/tradingview-pine-script-free-plan-indicator-limit-combine-all-in-one-2026).

### Inferences

- The confluence-score concept is **not novel**: at least 4–5 tools offer MTF confluence for Binance pairs. CryptoRadar's differentiators would need to be Portuguese language, transparent methodology, auditable history (track record including misses), per-strategy scoring and plain-language explanation. Most competitors appear English-only, and none of the snippets mention a public historical audit of their scores.
- Fragmentation is plausible, but the evidence for it is weak and vendor-sourced. Claims like "traders use X tools" should not appear in marketing without primary data. A small user interview or survey could fill this gap.

### Gaps

- There is no independent count of tools or apps per retail crypto trader.
- There is no data on how long manual multi-chart or multi-timeframe checking takes.
- I found no Reddit evidence of "looking for a confluence screener" posts, because Reddit could not be accessed.

## 3. Is "more indicators" what users want? (indicator overload / analysis paralysis)

### Takeaway

No. The consistent message is that piling up correlated indicators produces **conflicting signals, hesitation and missed entries**. The evidence is educational opinion, not controlled research. The opportunity is **synthesis, de-duplication and explanation**, not raw indicator count.

### Cited Findings

- RSI, MACD, Stochastics and similar oscillators do not give five independent pieces of information. They present different versions of the same price data — [investingLive](https://investinglive.com/education/why-too-many-indicators-can-make-trading-harder/).
- One TradingView educational post describes a trader with dozens of indicators where half say long and half say sell, and the trader freezes ("paralysis by analysis") — [TradingView idea](https://in.tradingview.com/chart/XAUUSD/ubNKcUkb-Learn-Paralysis-By-Analysis-Trading-Psychology).
- Waiting for every indicator to agree delays entries until the opportunity has passed — [IC Markets blog](https://icmarkets.com/blog/?p=27189); "The Indicator Myth" — [TradingView idea](https://in.tradingview.com/chart/BITCOIN/kAcPlLp6-Trading-Myths-Busted-3-The-Indicator-Myth/).
- The recommended fix is a small set of indicators with distinct purposes plus a written, back-tested plan — [investingLive](https://investinglive.com/education/why-too-many-indicators-can-make-trading-harder/).

### Inferences

- CryptoRadar should **group indicators by family** (trend, momentum, volatility, volume) and weight each family. Counting correlated oscillators as independent "votes" would inflate confluence. The method should be stated in plain Portuguese.
- The UI should lead with one verdict (score, direction and coverage) and a two-line plain-language "why". The per-indicator and per-timeframe breakdown should sit behind progressive disclosure. This answers paralysis without hiding detail from intermediate users.
- The real pain behind the "indicator limit" complaint is probably the inability to **check many signals across many assets quickly**. A scanner solves this better than a bigger chart.

### Gaps

- I found no academic or survey data measuring analysis paralysis among retail crypto traders. All sources are educational or broker opinion.

## 4. Brazilian crypto-investor context

### Takeaway

Brazil has a large, formally measured crypto base: about **4.6 million individuals** declared crypto holdings to the Receita Federal by Dec 2025, according to a compilation of open data. Declared volume is dominated by stablecoins. Survey shares vary widely by methodology. I found no data on Portuguese-language analysis tools or TradingView usage in Brazil.

### Cited Findings

- **Data:** about **4.6 million** individuals (pessoas físicas) declared crypto holdings to the Receita Federal by **Dec 2025**, up from 134 thousand in Aug 2019 (about 34x). This comes from a consultancy's compilation of Receita open data, cited in press — [BB Investalk](https://investalk.bb.com.br/noticias/economia/mercado-cripto-no-brasil-somou-r-506-bi-em-2025-e-stablecoins-lideraram). Primary open-data PDFs: [Receita, dados abertos 2026-08-26](https://www.gov.br/receitafederal/pt-br/assuntos/orientacao-tributaria/declaracoes-e-demonstrativos/criptoativos/arquivos/criptoativos_dados_abertos_20260826.pdf); [2026-04-15](https://www.gov.br/receitafederal/pt-br/assuntos/orientacao-tributaria/declaracoes-e-demonstrativos/criptoativos/arquivos/criptoativos_dados_abertos_20260415.pdf).
- **Data:** declared crypto volume in Brazil was **R$506 billion in 2025**, about **80% stablecoins** — [BB Investalk](https://investalk.bb.com.br/noticias/economia/mercado-cripto-no-brasil-somou-r-506-bi-em-2025-e-stablecoins-lideraram); [Agência Brasil, Jun 2026](https://agenciabrasil.ebc.com.br/economia/noticia/2026-06/stablecoins-concentram-80-de-ativos-cripto-declarados-receita).
- **Regulatory:** IN RFB 2.291/2025 created **DeCripto**, mandatory from July 2026 and following the OECD standard. The monthly threshold for reporting operations without a Brazilian exchange went from R$30k to R$35k — [CRC-SP](https://online.crcsp.org.br/portal/noticias/noticia.asp?c=11148); [Mattos Filho](https://www.mattosfilho.com.br/unico/decripto-receita-federal-ocde/).
- **Data (ANBIMA Raio X, 9th edition, covering 2025):** 36% of the population holds some financial product. The fieldwork interviewed 5,832 people between 4 and 21 Nov 2025, with a margin of error of ±1 p.p. — [ANBIMA](https://www.anbima.com.br/pt_br/noticias/anbima-lanca-a-nona-edicao-do-raio-x-do-investidor-brasileiro-36-da-populacao-aplica-em-produtos-financeiros.htm). Secondary press says crypto is used by **4%** of respondents, ahead of stocks (2%) and government bonds (2%), and puts crypto in the "top 5" products — [Money Times](https://www.moneytimes.com.br/poupanca-imovel-e-cripto-estes-sao-os-investimentos-que-o-brasileiro-gosta-segundo-o-raio-x-da-anbima/); [FinanceNews](https://financenews.com.br/?p=188890). The 4% figure is not verified against ANBIMA's PDF.
- **Data (CVM, Perfil e Comportamento dos Investidores 2024):** Bitcoin or other crypto appears in **34.03%** of aggressive-profile investors' portfolios and in 6.2% of conservative ones — [Cointelegraph BR via TradingView](https://br.tradingview.com/news/cointelegraph:50a100926bc81:0/).
- **Data (other estimate):** about **11% (6.5 million)** of 59 million Brazilian investors hold crypto. The number of crypto investors doubled in 2021–2023 and then stagnated in 2024 — [Cointelegraph BR via TradingView](https://br.tradingview.com/news/cointelegraph:bc740dcb7bc81:0/). This conflicts in magnitude with the ANBIMA 4% because the bases differ (whole population versus investors).
- **Data (single exchange):** Mercado Bitcoin reports that young people's participation grew 56% in 2025 (MB's own customers only) — [Cointelegraph BR via TradingView](https://br.tradingview.com/news/cointelegraph:59dbb154bbc81:0/).
- **Tools:** Mercado Bitcoin's education content calls TradingView "the most complete and powerful tool for technical analysis" (promotional, not a measurement) — [MB](https://mb.com.br/economia-digital/invista-com-estrategia/analise-tecnica-grafica). TradingView has a full Portuguese site with a large stream of user ideas on crypto — [br.tradingview.com](https://br.tradingview.com/ideas/criptomoedas/).
- Women accounted for about 30% of crypto operations in 2025 (press, based on Receita data) — [Startups.com.br](https://startups.com.br/negocios/cripto/mulheres-representam-30-das-operacoes-com-cripto-em-2025/).

### Inferences

- The addressable base is millions of declarants. CryptoRadar's segment, intermediate investors who do technical analysis on Binance Spot altcoins, is a small subset of that. Most declared value is in stablecoins, which suggests payment or dollarisation use rather than trading.
- TradingView already has a Portuguese interface, so "Portuguese language" alone is not a gap. The gap is more likely **Portuguese-language explanation and synthesis**: plain-language summaries, methodology, history. This is an inference and has not been validated.

### Gaps

- I found no survey of which analysis tools Brazilian crypto investors use, and no Similarweb or traffic data for TradingView or CoinGecko in Brazil.
- I could not open ANBIMA's PDF to confirm the 2025 crypto share or the information-source questions (internet, YouTube, influencers).
- I found no Brazil-specific evidence of complaints about the TradingView free plan.

## 5. UX/design patterns: intuitive dashboards, rankings, heatmaps, scores, progressive disclosure, mobile

### Takeaway

The patterns most often praised are **dense but scannable overviews**: Finviz's colour-coded treemap and TradingView's screener with a heatmap toggle. Both put many assets on one screen and let users change the metric without losing context. NN/g's guidance is to encode the key quantity with **position or length**, not area or angle, and to defer detail.

### Cited Findings

- **NN/g:** 2D position and length are the preattentive attributes that map naturally onto quantity and support quick comparison. Area and angle are harder to compare — [NN/g, Dashboards & preattentive processing](https://www.nngroup.com/articles/dashboards-preattentive/); [NN/g video](https://www.nngroup.com/videos/data-visualizations-dashboards/).
- **Progressive disclosure:** defer advanced or rarely used features to secondary screens, show the essentials first, and put advanced filters behind a "More filters" toggle (secondary sources) — [UXPilot](https://uxpilot.ai/blogs/dashboard-design-principles); [Toptal](https://www.toptal.com/designers/ui/dashboard-design-best-practices).
- **Finviz:** reviewers praise the instant, colour-coded sector overview that needs no signup (from a competitor) — [TrendSpider](https://trendspider.com/learning-center/finviz-alternative/). It packs a lot into one interface "without making it feel cluttered" — [DayTradingZ](https://daytradingz.com/finviz-review/). Finviz Matrix lets the user switch the metric and every tile recolours — [Finviz blog](https://finviz.com/blog/the-finviz-matrix-market-breadth-visualized/). A drawback: it is web-only and chart zooming is awkward — [Traders Agency](https://tradersagency.com/blog/finviz-review).
- **TradingView screener heatmap:** three dropdowns (Size by, Color by, Group by), and switching views keeps the filters and the symbol set. It handles up to 16,000 symbols — [TradingView support](https://www.tradingview.com/support/solutions/43000794279/); [TradingView heatmaps](https://www.tradingview.com/support/solutions/43000766446).
- **Mobile/desktop:** experienced traders prefer desktop for trading (2019 study) — [Cointelegraph](https://cointelegraph.com/news/experienced-traders-prefer-to-trade-on-desktop-computers-new-study-reveals).

### Inferences

- **Rankings:** use a sortable table where the score is shown as a horizontal bar (length) plus a number, with direction as a signed or diverging colour. Avoid gauges and donuts, which rely on angle.
- **Heatmap:** use an asset × timeframe grid, or an asset × strategy grid, with a diverging palette (bearish to neutral to bullish). Copy TradingView's "switch the metric, keep the context" behaviour.
- **Confluence:** show "X of Y indicator families agree" and coverage (the share of timeframes or indicators with data). This makes the score auditable and limits false precision.
- **Progressive disclosure:** use three levels. First, the verdict plus a one-line Portuguese summary. Second, the family and timeframe breakdown. Third, raw indicator values plus the history and track record of past scores, including misses.
- **Mobile:** use card lists instead of wide tables, keep the score bar and direction chip, and make the heatmap swipeable. Desktop is likely the main surface for deep analysis.
- **Trust and differentiation:** show "no login, no ads, no API keys", a methodology page and a public history. These directly answer the complaint clusters in section 1.

### Gaps

- No primary UX research covers Koyfin, Glassnode Studio, CoinGecko or Linear/Stripe-style patterns for crypto, and I found no user surveys ranking crypto dashboards by intuitiveness.
- No NN/g article on progressive disclosure was retrieved directly.
- I found no current mobile-versus-desktop usage data for Brazilian crypto investors.
