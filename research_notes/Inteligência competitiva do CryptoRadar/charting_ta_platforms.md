# Charting / TA platforms as CryptoRadar competitors: TradingView, TrendSpider, and others (GoCharting, Coinigy)

Research date: 2026-12-08. **Method caveat (read first):** in this session, direct page fetching (WebFetch) was blocked for every host tried (tradingview.com, trendspider.com, and third-party review sites). All findings below come from **web-search result snippets and summaries**, many limited to official domains (tradingview.com, trendspider.com, help.trendspider.com). The full pages were not read. Numbers marked "(official)" came from a search limited to the vendor's own domain. Numbers marked "(third-party)" come from reviews or aggregators. Anything not confirmed is marked **não confirmado**. Before publishing figures, open the live pricing pages and check them.

---

## 1. Plans, prices and free-plan limits

### Takeaway

TradingView is freemium: a free "Basic" plan (2 indicators per chart, 3 price alerts, ads) plus four paid tiers, from about $14.95 to $239.95 a month when billed monthly. TrendSpider has **no permanent free plan**: four paid tiers, roughly $54 to $349 a month, with a paid 14-day trial. Both cost far more than CryptoRadar, which is free and public.

### Cited Findings

**TradingView**

- Plans: Basic (free, "$0 forever"), Essential, Plus, Premium and Ultimate. The pricing page shows "No ads" as a paid-tier feature, which implies Basic shows ads (inferred from the snippet, não confirmado verbatim). — [TradingView Pricing (official)](https://www.tradingview.com/pricing/)
- Prices billed monthly: Essential $14.95, Plus $34.95, Premium $69.95, Ultimate $239.95. Billed annually (per month): $12.95, $29.95, $59.95, $199.95. — (third-party, Oct–Nov 2026) [QuantVPS](https://www.quantvps.com/blog/tradingview-pricing); [InvestWithJackson](https://www.investwithjackson.com/blog/tradingview-pricing-plans-compared); [ChartWatch](https://chartwatch.tv/tradingview-plans)
- The Brazilian official page (br.tradingview.com) shows annual-billing USD prices: Essential $12.95/mo, Plus $29.95/mo, and $59.95/mo with a "preço especial". This matches the third-party annual figures. — [br.tradingview.com (official)](https://br.tradingview.com/scripts/trial/)
- Annual discount: "up to 17%" according to TradingView. Third-party calculations give about 13% (Essential), 14% (Plus, Premium) and 17% (Ultimate). — (third-party) [QuantVPS](https://www.quantvps.com/blog/tradingview-pricing)
- Indicators per chart: Basic 2, Essential 5, Plus 10, Premium 25, Ultimate 50. — official comparison table via [TradingView Pricing](https://www.tradingview.com/pricing/); also [ChartWatch](https://chartwatch.tv/tradingview-plans). One older review says "3 indicators" on free, which conflicts; 2 is the current and most-repeated figure. — [StockAnalysis review](https://stockanalysis.com/article/tradingview-review)
- Charts per tab (layout): Basic 1, rising to Ultimate 16. Basic has 5K historical bars. — (third-party) [ChartWatch](https://chartwatch.tv/tradingview-plans); [QuantVPS](https://www.quantvps.com/blog/tradingview-pricing)
- Active price alerts: Basic 3, Essential 20, Plus 100, Premium 400, Ultimate 1,000. Technical alerts are **not included on Basic** and follow a similar pattern on paid tiers. Basic alert duration is 1 month. Basic has no webhook notifications. Watchlist alerts exist only on Premium (2) and Ultimate (15). — official table via [TradingView Pricing](https://www.tradingview.com/pricing/); [Alerts separation by type (official help)](https://www.tradingview.com/support/solutions/43000696403-alerts-separation-by-type/); [QuantVPS](https://www.quantvps.com/blog/tradingview-pricing)
- One source says alerts on Essential and Plus expire after 2 months. — (third-party) [InvestWithJackson](https://www.investwithjackson.com/blog/tradingview-pricing-plans-compared) — não confirmado officially.
- Trials: 30 days on Essential, Plus and Premium, and 14 days on Ultimate (third-party; sources conflict). Only Ultimate is available to "professional" users. — [QuantVPS](https://www.quantvps.com/blog/tradingview-pricing)
- Basic data: free users get delayed or limited data for some markets. Real-time exchange data is often a separate purchase. — (third-party) [StockBrokers.com](https://stockbrokers.com/review/tools/tradingview); [DEV Community](https://dev.to/pickuma/tradingview-deep-dive-what-the-charting-platform-actually-delivers-in-2026-3j4l)
- Refunds: only for annual plans, within 14 days. Monthly plans and data purchases are non-refundable. — (third-party) [aitoolsspace](https://www.aitoolsspace.com/pt/tools/tradingview) — não confirmado officially.
- In-app BRL price: the Brazilian App Store lists e.g. "TradingView Plus R$ 244,90", with no clear billing period. — [Apple App Store BR](https://apps.apple.com/BR/app/id1205990992)

**TrendSpider**

- Four plans: Standard, Premium, Enhanced and Advanced. "Each plan provides full access to all features", and higher tiers raise capacities. — [TrendSpider Help, Account Types (official)](https://help.trendspider.com/kb/overview/account-types)
- Prices conflict, even across official sources:
  - Pricing-page structured data shows Standard $89/mo, Premium $149, Enhanced $199, Advanced $349, with quarterly and yearly billing options. — [trendspider.com/pricing (official)](https://trendspider.com/pricing/)
  - TrendSpider's own llms.txt gives approximate ranges: Standard about $54–82/mo, Premium about $91–107, Enhanced about $122–155, and says "pricing changes frequently". — [trendspider.com/llms.txt (official)](https://trendspider.com/llms.txt)
  - Annual about $54 / $91 / $122 / ($214 Advanced), with a first-invoice discount (third-party, Nov 2026). — [CompleteTradersEdge](https://completetradersedge.com/trendspider-review/)
  - Annual list rates of $82 / $137 / $183 / $321 (third-party, Oct 2026). — [DayTradingToolkit](https://daytradingtoolkit.com/reviews/trendspider-review)
- A sign-up page uses **different tier names** (Essential, Elite, Elite Plus), and says "Market seasonality" is not included on Essential. This looks like a legacy or alternate funnel. — [trendspider.com/sign-up (official)](https://trendspider.com/sign-up/)
- No free plan. There is a 14-day **paid** trial. — [trendspider.com/pricing](https://trendspider.com/pricing/); [llms.txt](https://trendspider.com/llms.txt). One third-party source says the trial fee is $19–49 depending on plan. — [PropFirmShop](https://propfirmshop.com/trading-tools/trendspider-review/) (não confirmado officially)
- Per-plan limits (Standard / Premium / Enhanced / Advanced):
  - Strategy bots: 5 / 10 / 50 / 100.
  - Alerts: 10 (30-day life) / 50 (90 d) / 100 (180 d) / 400 (365 d).
  - Backtest depth: 2-hour bars at 2K depth / 5-min at 10K / 1-min at 20K / 1-min at 30K.
  - Lowest scanning timeframe: 2h / 5m / 1m / 1m.

  Source: [TrendSpider Help, Account Types (official)](https://help.trendspider.com/kb/overview/account-types). Group backtest combinations per run: 53 / 150 / 250 / 510. — [TrendSpider blog, Group Strategy Tester (official)](https://trendspider.com/blog/group-strategy-tester/)

- Add-ons: real-time futures data $7.50/mo. — [trendspider.com/pricing (official)](https://trendspider.com/pricing/). OPRA options $9.50/mo and extra backtest depth $39/mo. — (third-party) [SimpleMarkets](https://simplemarkets.io/blog/post/trendspider-review)

### Inferences

- TradingView's free tier is the real reference point for CryptoRadar's "free" positioning. With 2 indicators per chart and 1 chart per tab, a free TradingView user **cannot reproduce an 11-factor × 2-timeframe confluence view** on a single chart. CryptoRadar's precomputed multi-factor score covers that gap at no cost.
- TrendSpider's lowest tier (about $54–89/mo) places it in a different segment: paid, power users, and US-equities first.

### Gaps

- Exact current TradingView prices and limits could not be read from the live official page (fetch blocked). The figures come from the official comparison table as surfaced in search snippets, plus Oct–Nov 2026 third-party pages.
- The TradingView Basic historical-bars figure, per-plan screener limits, and per-plan intraday data limits are não confirmado.
- TrendSpider's current list price is unresolved because official sources disagree ($89 monthly vs. about $54 annual-effective).

---

## 2. Technical indicators, custom scripting and multi-timeframe analysis

### Takeaway

TradingView offers Pine Script v6 with documented multi-timeframe data requests and a very large community script library. TrendSpider offers multi-timeframe overlays on one chart and its own scripting and strategy tools. Neither publishes a verified "indicator count" in the sources found.

### Cited Findings

- Pine Script v6 is TradingView's current scripting language. — [Pine Script v6 has landed (official blog)](https://www.tradingview.com/blog/en/pine-script-v6-has-landed-48830/); [Pine v6 reference](https://www.tradingview.com/pine-script-reference/v6/)
- `request.security()` lets a script request data from other symbols and **other timeframes**. The docs recommend a non-repainting pattern for higher-timeframe data. The bars available depend on the user plan's intrabar limit. — [Pine docs, Other timeframes and data (official)](https://www.tradingview.com/pine-script-docs/concepts/other-timeframes-and-data/)
- In Pine v5, strategies halted at 9,000 trades unless "Deep Backtesting" mode was used. — [Pine v6 blog (official)](https://www.tradingview.com/blog/en/pine-script-v6-has-landed-48830/)
- TradingView ships a built-in "Technical Ratings" indicator and a "TechnicalRating" Pine library. — [Technical Ratings indicator (official)](https://www.tradingview.com/script/Jdw7wW2g-Technical-Ratings/); [TechnicalRating library](https://www.tradingview.com/script/jDWyb5PG-TechnicalRating/)
- TrendSpider multi-timeframe analysis: indicators from different timeframes can be shown on one chart (e.g., a daily MA on a 15-min chart). — [TrendSpider product page (official)](https://trendspider.com/product/analyze-and-chart-any-market-asset/)
- TrendSpider auto-detects trendlines, Fibonacci retracements, support/resistance zones, candlestick formations and chart patterns. Users can adjust or inspect them. "Dynamic alerts" attach to trendlines, indicators or levels. — [trendspider.com product (official, marketing)](https://trendspider.com/product/)
- Raindrop charts are listed as a supported chart type on the pricing page and as a supported candle type in the Strategy Tester. — [trendspider.com/pricing](https://trendspider.com/pricing/); [Strategy Tester FAQ (official help)](https://help.trendspider.com/kb/strategy-tester/strategy-tester-faq-markdown-html). How they are built (volume-distribution "raindrops" per candle) was not confirmed in this research: não confirmado.

### Inferences

- CryptoRadar's 2-timeframe-per-strategy design (Day/Swing/Position) is a pre-packaged version of what TradingView users build by hand with Pine `request.security()` and what TrendSpider users do with multi-timeframe overlays.

### Gaps

- Exact count of TradingView built-in indicators: no official figure found (não confirmado).
- Which TradingView plans include Deep Backtesting, and its limits: não confirmado.
- Number of TrendSpider indicators and candlestick/chart patterns: não confirmado.

---

## 3. Screeners and scanners, technical rating, multi-asset analysis

### Takeaway

TradingView has several crypto screeners: Coins, Pairs/CEX, and DEX via a help article. They include a **"Tech rating" column (Strong sell → Strong buy)** built from 26 indicators. This is the closest feature to CryptoRadar's confluence score, but it is framed as buy/sell language. TrendSpider has a market scanner whose lowest timeframe is set by plan.

### Cited Findings

- Crypto Coins Screener filter categories: Coin info, Market data, Valuation, Holders, Transactions, Sentiment, Technicals. Column sets: Overview, Performance, Valuation, Addresses, Transactions, Sentiment, Technicals. Default sort is Rank (market cap adjusted by an internal prioritization). — [Crypto Coins Screener help (official)](https://www.tradingview.com/support/solutions/43000718742-crypto-coins-screener-discover-hidden-gems/); [Crypto Coins Screener](https://www.tradingview.com/crypto-coins-screener/)
- The Crypto Pairs Screener shows Technical Rating, Moving Averages Rating and Oscillators Rating columns, plus individual fields such as RSI, MACD, Stochastic and Ichimoku. — [Crypto Pairs Screener (official)](https://www.tradingview.com/crypto-screener/)
- The CEX Screener compares trading pairs on centralized exchanges by attributes, market data and technical indicators. — [CEX Screener help (official)](https://www.tradingview.com/support/solutions/43000746110-cex-screener-discover-crypto-trading-pairs-centralized/)
- **Technical Ratings method:** 26 indicators (15 moving-average components and 11 oscillators). Thresholds: Strong Sell < −0.5; Sell −0.5 to −0.1; Neutral −0.1 to 0.1; Buy 0.1 to 0.5; Strong Buy > 0.5. Screener ratings match the gauges on a symbol's "Technicals" page. — [Technical Ratings help (official)](https://www.tradingview.com/support/solutions/43000614331-technical-ratings/)
- TrendSpider scanning is included on all plans. The lowest scan timeframe is 2h / 5m / 1m / 1m by tier. — [TrendSpider Help, Account Types (official)](https://help.trendspider.com/kb/overview/account-types)
- TrendSpider can backtest a strategy across a whole watchlist (group strategy tester). — [TrendSpider blog (official)](https://trendspider.com/blog/group-strategy-tester/)

### Inferences

- TradingView's Technical Rating is structurally similar to CryptoRadar's score: an aggregate of MAs and oscillators mapped onto a −1..+1 scale. The differences are:
  - TradingView labels the result "Buy/Sell/Strong Buy". CryptoRadar deliberately uses Alta/Baixa/Neutro and gives no signals.
  - TradingView's rating covers one timeframe at a time, with no volume, OI, funding or S/R factors.
  - TradingView has no auditable history of the rating and no plain-language explanation.

  These are concrete differentiation angles.

- TradingView **does** expose aggregated OI and funding in its screener (see §7). So "derivatives data in a screener" alone is not unique to CryptoRadar. Combining it into a single score is the differentiator.

### Gaps

- Per-plan screener limits (number of saved screens, refresh rate, available fields on Basic): não confirmado.
- Details of TrendSpider's market-scanner fields and crypto-specific filters: não confirmado.

---

## 4. Alerts

### Takeaway

Both platforms are heavily alert-centric, which CryptoRadar deliberately is not. TradingView: 3 price alerts on free and up to 1,000 on Ultimate. TrendSpider: 10 to 400 alerts with expiry periods tied to the plan.

### Cited Findings

- TradingView alert types: price, technical (indicator or strategy) and watchlist alerts. They are counted separately. — [Alerts separation by type (official)](https://www.tradingview.com/support/solutions/43000696403-alerts-separation-by-type/); [Introduction to TradingView alerts (official)](https://www.tradingview.com/support/solutions/43000520149-introduction-to-tradingview-alerts/)
- Per-plan counts: see §1 (Basic 3 price alerts, no technical alerts, 1-month duration, no webhooks). — [TradingView Pricing](https://www.tradingview.com/pricing/)
- A TradingView blog post about doubled alerts per plan, and older help articles (e.g., "1 technical alert on Basic"), **predate** the current table and are outdated. — [TradingView blog, more alerts](https://www.tradingview.com/blog/en/more-alerts-for-each-plan-31701/)
- TrendSpider: 10/50/100/400 alerts with 30/90/180/365-day lifetimes. Dynamic alerts on trendlines and indicators. — [Account Types (official)](https://help.trendspider.com/kb/overview/account-types); [trendspider.com/product](https://trendspider.com/product/)

### Inferences

- CryptoRadar's "no alerts" choice removes the main upsell lever both competitors use.

### Gaps

- TradingView technical-alert counts per paid plan: não confirmado (only described as "same pattern").

---

## 5. Backtesting, automation and AI features

### Takeaway

TradingView added a **paid "AI Copilot" add-on** in Sept–Oct 2026. It acts on charts, writes Pine and reads backtests, with selectable models. TradingView also has an official MCP server. TrendSpider bundles **Sidekick AI** (25 messages a month on every plan, with paid message packs), an ML "Strategy Lab", trading bots and a strategy tester.

### Cited Findings

**TradingView**

- AI Chart Copilot public beta: a Chrome/Chromium extension, free, April 2026. It is now superseded and no longer actively supported. — [TradingView blog, beta (official)](https://www.tradingview.com/blog/en/tradingview-ai-chart-copilot-beta-57730/)
- AI Copilot (native):
  - Sold as a separate add-on on every paid plan (Essential–Ultimate), on web and desktop only, not mobile.
  - Monthly renewal with a usage cap.
  - Reads chart data; can switch symbols, add indicators, draw levels, create alerts and watchlists, and write Pine Script.

  Sources: [AI Copilot comes to TradingView (official blog)](https://www.tradingview.com/blog/en/ai-copilot-now-on-tradingview-61231/); unused usage does not roll over — [Getting started with AI Copilot (official help)](https://www.tradingview.com/support/solutions/43000795131-getting-started-with-ai-copilot/)

- Launch timing: around Sept 28 to Oct 20, 2026 (press release dated 2026-10-20). — [FXStreet press release](https://www.fxstreet.com/press-releases/tradingview-launches-ai-copilot-an-ai-assistant-that-works-directly-on-your-charts-202610201208)
- Model choice: DeepSeek (default), GPT-6 Luna and Claude Sonnet 5.5. Frontier models use the allowance faster. A refill option is available. — [TradingView blog (official)](https://www.tradingview.com/blog/en/ai-copilot-claude-chatgpt-deepseek-62292/)
- "AI range" lets users select a chart range and ask about it. — [TradingView blog (official)](https://www.tradingview.com/blog/en/ai-range-in-ai-copilot-62954/)
- Price of the AI Copilot add-on: about $7.50/mo according to independent sites. One claim says it is included with Ultimate. **Both não confirmado.** — [TesseraTrades](https://www.tesseratrades.com/learn/tradingview-ai-copilot); [Bullynx](https://bullynx.com/blog/tradingview-ai-chart-copilot-review)
- Reported accuracy issues: wrong basic values, and inconsistent AI-written Pine (third-party). — [aistockpickerapp](https://aistockpickerapp.com/blog/tradingview-ai-copilot-review)
- TradingView MCP Server: public beta for paid plans. It now supports Pine Script, has daily usage limits, and can return full strategy reports including Deep Backtesting. — [MCP public beta (official)](https://www.tradingview.com/blog/en/tradingview-mcp-server-public-beta-60864/); [MCP Pine + limits (official)](https://www.tradingview.com/blog/en/tradingview-mcp-pine-script-and-daily-limits-62532/)

**TrendSpider**

- Every subscription covers charting, scanning, strategy development, backtesting, alerts, trading bots and Sidekick AI. — [trendspider.com/pricing (official)](https://trendspider.com/pricing/)
- Sidekick uses the open chart (indicators, drawings, timeframe) as context. TrendSpider says its output should be reviewed like any analysis. — [Sidekick product page (official)](https://trendspider.com/product/sidekick-ai-trading-assistant/); [Sidekick prompting guide (official help)](https://help.trendspider.com/kb/sidekick-ai/sidekick-prompting-guide-1)
- Sidekick can build and backtest strategies from natural language. — [Sidekick AI Strategy Builder (official blog)](https://trendspider.com/blog/sidekick-ai-strategy-builder/)
- Sidekick allowance: 25 messages a month on every plan (official help). Paid packs (third-party): Basic $49 (100 msgs), Plus $129 (300, frontier models), Max $349 (1,000). Billed separately. — [Account Types (official)](https://help.trendspider.com/kb/overview/account-types); [Stork.ai](https://www.stork.ai/en/trendspider); [FinancialTechWiz](https://www.financialtechwiz.com/post/trendspider-review/)
- "AI Strategy Lab" / "ML Quant Lab" trains ML models on strategies. Naming is inconsistent across pages. — [Building a Strategy With AI Strategy Lab (official blog)](https://trendspider.com/blog/building-a-strategy-with-ai-strategy-lab/); [llms.txt](https://trendspider.com/llms.txt)
- Strategy bots: 5–100 per plan. Order execution needs a third-party bridge (SignalStack). — [Trading bots help (official)](https://help.trendspider.com/kb/trading-bots/trading-bots); (third-party) [SimpleMarkets](https://simplemarkets.io/blog/post/trendspider-review)

### Inferences

- Both incumbents now sell "AI that explains/acts on the chart" as a **paid add-on**. CryptoRadar's free, rules-based (deterministic, auditable) plain-language summary is a credible counter-positioning: transparent, free and not an LLM.

### Gaps

- Official AI Copilot price: não confirmado.
- Official price list for Sidekick packs: não confirmado (third-party only).

---

## 6. Signals and buy/sell ratings

### Takeaway

TradingView explicitly shows **Buy / Sell / Strong Buy / Strong Sell** technical ratings on every symbol and in its screeners. Its community marketplace is full of "buy/sell indicator" scripts. TrendSpider focuses on user-built strategies, bots and alerts rather than an editorial rating.

### Cited Findings

- Technical Ratings uses Strong Buy…Strong Sell labels (thresholds in §3). — [Technical Ratings help (official)](https://www.tradingview.com/support/solutions/43000614331-technical-ratings/)
- Third-party "Buy Sell" indicators are promoted through TradingView news and the script library (e.g., "KIRIN, All-in-One Buy Sell Indicator"). — [TradingView News](https://www.tradingview.com/news/financewire:5be55e99f094b:0-sureshotfx-launches-kirin-all-in-one-buy-sell-indicator-tradingview/)
- TradingView's blog cautions that AI Copilot output "is not financial advice" and can make mistakes. — [TradingView blog (official)](https://www.tradingview.com/blog/en/ai-copilot-now-on-tradingview-61231/)

### Inferences

- CryptoRadar's "no buy/sell signals" stance is a deliberate contrast with TradingView's rating labels. It is likely safer from a CVM/regulatory perspective in Brazil (not researched here).

### Gaps

- Whether TrendSpider shows any rating or score widget comparable to Technical Ratings: não confirmado.

---

## 7. Crypto-specific support (exchanges, derivatives, on-chain)

### Takeaway

TradingView is strong in crypto. It has aggregated OI, funding and related metrics for more than 170 assets from 9 exchanges including Binance, plus on-chain-style screener fields (holders, addresses, transactions). TrendSpider's crypto coverage is secondary and its exchange count is unclear.

### Cited Findings

- TradingView aggregated derivative metrics:
  - Cover more than 170 crypto assets.
  - OI and funding come from 9 exchanges: Binance, Bitget, Bybit, Coinbase, Deribit, HTX, Kraken, OKX and Hyperliquid.
  - Funding is weighted by OI.
  - Shown in the screener, the heatmap and symbol pages.

  Source: [TradingView blog, Hyperliquid derivative metrics (official)](https://www.tradingview.com/blog/en/aggregated-derivative-metrics-hyperliquid-61135/)

- The Pine `request` library exposes crypto derivative metrics (`cryptoDerivativeMetric`). Many community OI and funding indicators exist. — [BTC Aggregated Funding & OI script](https://www.tradingview.com/script/kpnOSdtN-BTC-Aggregated-Funding-Open-Interest/)
- The Coins screener has Holders, Addresses and Transactions categories (on-chain-type data). — [Crypto Coins Screener help (official)](https://www.tradingview.com/support/solutions/43000718742-crypto-coins-screener-discover-hidden-gems/)
- TrendSpider crypto data: an older help-center snapshot says more than 10 exchanges and 28,000 pairs. One review says 170 exchanges. Conflicting, so não confirmado. — [Market Data Sources (official help)](https://help.trendspider.com/kb/data-feeds/market-data-sources); (third-party) [CoinCodeCap](https://coincodecap.com/trendspider-review)
- TrendSpider: major pairs are well covered, small altcoins and DeFi less so. No order flow or depth data. US-focused. — (third-party) [AIClarity](https://aiclarity.me/reviews/trendspider.html); [AllInAllSpace](https://www.allinallspace.com/trading-tools-reviews/trendspider-review/)

### Inferences

- TradingView already has Binance OI and funding (aggregated). CryptoRadar's edge is not data access but **synthesis**: OI and funding as factors inside a cross-timeframe score, with history.

### Gaps

- TrendSpider derivatives data (OI, funding): no evidence found (não confirmado).

---

## 8. UX, dashboards, praise and criticism

### Takeaway

TradingView is praised for its charts and its free access. It is criticized for a restrictive free plan (2 indicators, 1 chart, ads/pop-ups), upsell pressure, a feature overload that confuses beginners, and support complaints. TrendSpider is praised for automation but seen as expensive, with a real learning curve and a US-equities focus.

### Cited Findings

- TradingView free plan: ad-supported, with limited multi-chart layouts and advanced indicators. Pop-ups appear when limits are hit. It is "functional for casual charting but designed to nudge you toward a paid plan". — (third-party) [StockBrokers.com](https://stockbrokers.com/review/tools/tradingview); [DEV Community 2026](https://dev.to/pickuma/tradingview-deep-dive-what-the-charting-platform-actually-delivers-in-2026-3j4l); [issuu article "Free Plan Is Barely Usable in 2026"](https://issuu.com/stararticle/docs/articlestar/s/154225163)
- Feature overload is overwhelming, indicators are confusing to implement, and several reports describe poor customer support. Trustpilot reviewers say Essential "doesn't add much" over free. — (third-party) [Trustpilot](https://www.trustpilot.com/review/tradingview.com?page=8); [G2 reviews](https://www.g2.com/products/tradingview/reviews)
- TrendSpider: "powerful, expensive, not for everyone". It has a learning curve, costs more than basic charting, and has US-focused coverage. Backtests can make beginners overconfident. — (third-party) [AllInAllSpace](https://www.allinallspace.com/trading-tools-reviews/trendspider-review/); [StockScreenerTips (2025)](https://stockscreenertips.com/reviews/trendspider-review/)

### Inferences

- The "too complex for beginners" criticism of both platforms supports CryptoRadar's simple, plain-language, per-asset presentation in PT-BR.

### Gaps

- No first-hand UX inspection was possible (fetch blocked).

---

## 9. Portuguese / Brazil localization

### Takeaway

TradingView is fully localized in Brazil: the br.tradingview.com domain, Portuguese UI and help, a PT-BR App Store listing with BRL in-app prices, and a large PT community. TrendSpider showed no evidence of Portuguese localization.

### Cited Findings

- br.tradingview.com has Portuguese pages ("Gratuito até você decidir dar um passo adiante"), Portuguese policies and a PT community. Prices are in USD on the web. — [br.tradingview.com (official)](https://br.tradingview.com/scripts/trial/); [Políticas](https://br.tradingview.com/policies/)
- PT-BR App Store listing "TradingView - Ações e Cripto", with BRL in-app prices (e.g., Plus R$ 244,90). — [App Store BR](https://apps.apple.com/BR/app/id1205990992)
- TrendSpider: no Portuguese site or UI was found in search. — não confirmado (absence of evidence).

### Inferences

- In Brazil, TradingView, not TrendSpider, is the direct competitor for CryptoRadar's audience.

### Gaps

- Whether TradingView screener pages and Technical Ratings labels are fully translated (e.g., "Compra forte"): não confirmado.

---

## 10. Other charting-first crypto platforms (brief)

### Takeaway

GoCharting (order-flow and footprint oriented, freemium) and Coinigy (multi-exchange charting and trading, paid) are niche crypto-charting alternatives. Their pricing data is weak and from third parties only.

### Cited Findings

- GoCharting:
  - Has a free plan, with paid tiers reported at about $17 and $30/mo (one source) or "from $19" (another).
  - Features: Lipi scripting, backtesting, footprint charts, CVD, volume profile and order flow.

  Sources (third-party, Coin Bureau updated 2026-09-15): [Coin Bureau](https://coinbureau.com/analysis/best-crypto-chart-apps); [SoftwareSuggest](https://www.softwaresuggest.com/gocharting/pricing); [Strike.money](https://www.strike.money/reviews/gocharting)

- Coinigy: 7-day free trial, then about $18.66/mo (billed annually). Integrates with more than 45 crypto exchanges for charting and trading. — (third-party, undated) [CoinLedger](https://coinledger.io/blog/the-best-charting-tools-for-crypto-traders); [SourceForge](https://www.sourceforge.net/software/product/Coinigy)

### Inferences

- These products target active traders (execution, order flow), not explained, synthesized TA. They overlap less with CryptoRadar than TradingView's Technical Ratings does.

### Gaps

- Official GoCharting and Coinigy pricing and features: not checked against vendor sites (não confirmado). Coinigy figures may be outdated.
