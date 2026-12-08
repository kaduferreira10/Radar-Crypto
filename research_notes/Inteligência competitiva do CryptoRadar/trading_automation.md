# Trading terminals and automation platforms (Altrady, 3Commas, plus Cryptohopper, Coinrule, Bitsgap, WunderTrading) as indirect competitors of CryptoRadar

Research date: 2026-12-08. **Method note:** direct fetches of altrady.com and 3commas.io were blocked by this session's network policy (DNS not allowed). Every claim below comes from web-search results. Search snippets of official pages are labeled **[OFFICIAL]**. Third-party reviews are labeled **[3RD-PARTY]**. Pages published by a competitor of the vendor being described are labeled **[COMPETITOR]**. Vendor self-claims that I could not check independently are labeled **[MARKETING]**. Confirm prices on the official pricing pages before quoting them as final.

## 1. Scanners, signals and how opportunities are ranked

### Takeaway

Altrady has the closest analogue to CryptoRadar: a family of market scanners (QFL "Base Scanner", a TA Scanner that has replaced or sits beside the "Quick Scanner", and a market-wide Screener/Explorer). Their purpose is to trigger trades or bots, not to give a neutral multi-factor score. 3Commas does not really scan the market. Its "signals" are external inputs (TradingView webhooks and a third-party signal marketplace) used as bot start conditions. None of the sources describe a composite "confluence score" like CryptoRadar's.

### Cited findings

**Altrady**

- **[OFFICIAL]** The Crypto Base Scanner is a signal service built on the QFL (Quick Finger Luc) method. It finds support "bases" and signals when price drops below them, which it presents as "high-probability bounce entries". The marketing claims a 95%+ QFL success rate **[MARKETING, unverified]** — [Altrady Base Scanner](https://www.altrady.com/features/crypto-base-scanner); [Support article](https://support.altrady.com/en/article/altradys-crypto-base-scanner-o5pumv/)
- **[OFFICIAL]** The Base Scanner can feed the Signal Bot. When a QFL signal fires, the bot opens a position automatically with preset settings — [Signal Bot](https://www.altrady.com/features/signal-bot); [Signal Bot quick start](https://support.altrady.com/en/article/signal-bot-quick-start-guide-15wykie); [Smart QFL bot](https://support.altrady.com/en/article/smart-qfl-bot-using-altradys-signal-bot-dsihf9/)
- **[OFFICIAL]** The Quick Scanner flags rapid price moves across the user's exchanges, with user-defined rules and filters for volume and percentage change — [Quick Scanner](https://www.altrady.com/features/quick-scanner)
- **[OFFICIAL]** The TA Scanner add-on supports RSI, MACD, Bollinger Bands, moving averages, EMA crossovers and volume analysis. Users can chain conditions with AND/OR logic across multiple timeframes. Marketing cites "100+ technical indicators" — [Market scanners](https://www.altrady.com/solutions/market-scanners); [TA screener](https://www.altrady.com/features/crypto-technical-analysis-screener)
- **[OFFICIAL]** The Screener shows "the whole market on one page", filtered by exchange, sector, market cap and volume, with maps and rankings. The Market Explorer filters markets across connected exchanges — [TA screener](https://www.altrady.com/features/crypto-technical-analysis-screener); [Features](https://www.altrady.com/features)
- **[3RD-PARTY / press release]** The TA Scanner was launched as a 24/7 scanner that **replaces** the earlier Quick Scanner — [Cryptopolitan](https://www.cryptopolitan.com/altrady-launches-24-7-ta-scanner-for-traders/); [Jean Galea review 2026](https://jeangalea.com/altrady-review/). This is **contradicted** by Dipprofit, which still lists Quick, Base and TA scanners as three separate products — [Dipprofit](https://www.dipprofit.com/what-is-altrady-trading-platform/). The official Quick Scanner page still appears in search results.
- **[3RD-PARTY]** The TA Scanner has reduced limits on lower plans, and a "TA Scanner Plus" add-on is included in Premium — [Dipprofit](https://www.dipprofit.com/what-is-altrady-trading-platform/)

**3Commas**

- **[3RD-PARTY]** The Signal Bot runs TradingView alerts and Pine Script strategies through webhooks. A Signal Marketplace offers free and paid third-party signal providers, whose signals can serve as a bot's start condition — [Bitsgap review (COMPETITOR)](https://bitsgap.com/blog/3commas-review); [infobro.ai](https://infobro.ai/tools/3commas#review)
- No source found describes a native 3Commas market scanner or an opportunity-ranking feature.

### Inferences

- Altrady's TA Scanner (multi-indicator, multi-timeframe, AND/OR rules) is the nearest functional overlap with CryptoRadar. The difference is that Altrady's output is a binary condition match or alert that is wired to execution and sits behind a paywall. CryptoRadar gives a graded, explainable score that is free and needs no account. That gap is a positioning opportunity: "explain why a setup is good" versus "fire a trade when a condition is met".
- The QFL "base" concept, a support-break rebound, is a well-known retail heuristic that CryptoRadar could cite as one factor, but CryptoRadar does not implement it.

### Gaps

- I could not confirm how Altrady's Screener "rankings" are computed (which metric orders them) because the pages could not be fetched.
- I could not confirm how the 3Commas Signal Marketplace ranks its providers (for example by performance statistics), or whether the marketplace still exists in v2.

## 2. Bots, backtesting, paper trading, smart trading and AI

### Takeaway

Both platforms are execution-first. They offer DCA, Grid, Signal/Webhook and smart-trade bots, plus demo accounts and limited backtesting. AI arrived in 2025–2026 as assistants that set up bots or trades, and the user confirms before anything executes. Neither uses AI as an analysis score.

### Cited findings

**Altrady**

- **[OFFICIAL]** Products include a DCA bot, a QFL bot, Signal/TradingView/Webhook bots, a Grid bot and HODL bots. Altrady connects to 19+ exchanges, including Binance, Kraken and Coinbase — [Altrady PT features](https://www.altrady.com/pt/features); [QFL bot](https://www.altrady.com/features/qfl-bot)
- **[OFFICIAL]** Backtesting has limits. Signal, TradingView, Webhook and HODL bots cannot be backtested and must run as demo bots on a paper account instead. The Grid bot backtest covers about one month of history. Manual backtesting replays charts candle by candle — [Altrady Backtesting](https://www.altrady.com/features/backtesting)
- **[OFFICIAL]** An AI assistant uses "AI credits" that refill monthly with the plan — [TradingView alternative](https://www.altrady.com/tradingview-alternative)
- **[OFFICIAL]** A local MCP server inside the desktop app connects Claude Desktop, Claude Code, Cursor or Codex to the user's account. The MCP server does not use AI credits. AI-prepared trades and alerts wait for a one-tap user confirmation — [Altrady blog: AI platforms](https://www.altrady.com/blog/crypto-bots/crypto-trading-ai-platforms); **[3RD-PARTY]** "Claude prepares, you approve" — [Dipprofit](https://www.dipprofit.com/what-is-altrady-trading-platform/)
- **[OFFICIAL]** The Portuguese homepage stresses integrating TradingView strategies through webhook automation, and says the desktop app lets the user approve every order — [altrady.com/pt](https://www.altrady.com/pt)

**3Commas**

- **[OFFICIAL]** The "new 3Commas AI Assistant" answers platform questions and turns a strategy idea into bot settings. It runs backtests with results shown in chat, suggests tuning changes, and starts the bot after the user confirms. Its roadmap includes support for all bot types. The launch post is about 160 days old as of the search, so it dates from about mid-2026 — [3Commas blog](https://3commas.io/blog/meet-the-new-3commas-ai-assistant)
- **[3RD-PARTY]** AI Assistant access is "limited" on the basic tier — [Coin Bureau review 2026](https://coinbureau.com/review/3commas-review)
- **[3RD-PARTY]** Backtests run on 1-minute candles and cover DCA and Grid strategies — [infobro.ai](https://infobro.ai/tools/3commas#review); [Coin Bureau](https://coinbureau.com/review/3commas-review)
- **[3RD-PARTY / COMPETITOR]** In v2, backtest history is limited to 30 days, against full history on the top v1 plan. Some users say v2 lacks v1 functions such as Telegram notifications for grid bots — [Veles (COMPETITOR)](https://veles.finance/en/blog/post/threecommas-better-alternative/); [CoinQuant (COMPETITOR)](https://www.coinquant.ai/compare/3commas-is-shutting-down-where-should-traders-move-their-bots-2026-migration-guide)
- **[3RD-PARTY]** Sources conflict on paper trading. One says every plan includes a Demo Account — [Bitsgap (COMPETITOR)](https://bitsgap.com/blog/3commas-review). Another lists paper trading under the Free plan — [Directions Mag](https://www.directionsmag.com/reviews/trading-bots/3commas-trading-bot).

**Others (brief, third-party)**

- WunderTrading's lifetime free plan includes 1 Signal bot, 1 DCA bot and 1 Grid bot — [StartupStash](https://startupstash.com/alternatives/coinrule/)
- Bitsgap's free plan is demo and manual trading only, with no live grid or DCA bots — [NFTevening](https://nftevening.com/best-crypto-trading-bots/); [StartupStash](https://startupstash.com/alternatives/coinrule/)
- Coinrule's free Starter plan reportedly lets users draft strategies but not launch them, even on paper, without a paid plan or trial — [StartupStash](https://startupstash.com/alternatives/coinrule/)

### Inferences

- In this category, "AI" means a natural-language bot configurator or trade preparer with a human confirmation step. CryptoRadar does not execute anything, so it competes on the analysis layer only. It could still be perceived as "less capable" by users who expect AI or automation.
- Both vendors' backtests have short windows (about 1 month for Altrady's Grid bot, 30 days on 3Commas v2). CryptoRadar currently has no backtest either. If it ever publishes historical score performance, that would be a credibility differentiator.

### Gaps

- I could not confirm the official 3Commas v2 bot list or SmartTrade feature parity in v2. The official help article on v2 exists but could not be fetched: [3Commas V2: Everything You Need to Know](https://help.3commas.io/en/articles/16245835-3commas-v2-everything-you-need-to-know).

## 3. Alerts

### Takeaway

Altrady has a full alerting system with caps that scale by plan. For 3Commas, alerting is mostly bot and trade notifications, and v2 reportedly lost some of them. Alerts are a standard feature in this category and something CryptoRadar deliberately does not offer.

### Cited findings

- **[OFFICIAL]** Altrady alerts cover price levels, percentage moves over a timeframe and volume spikes. They are delivered by push, email or in-app notification, and are tied to watchlists — [Watchlists & price alerts](https://www.altrady.com/features/watchlists-and-price-alerts)
- **[OFFICIAL via search snippet]** Alert caps per plan are 50 on Basic, 350 on Essential and 1,000 on Premium — [Altrady pricing](https://www.altrady.com/pricing); the same caps are reported by **[3RD-PARTY]** [Jean Galea](https://jeangalea.com/altrady-review/)
- **[OFFICIAL]** The Quick Scanner and the TA Scanner alert on rapid moves or matched conditions — [Quick Scanner](https://www.altrady.com/features/quick-scanner); [Market scanners](https://www.altrady.com/solutions/market-scanners)
- **[3RD-PARTY]** 3Commas v2 reportedly lacks Telegram notifications for grid bots — [CoinQuant (COMPETITOR)](https://www.coinquant.ai/compare/3commas-is-shutting-down-where-should-traders-move-their-bots-2026-migration-guide)

### Gaps

- I could not find official 3Commas documentation on standalone price alerts in v2.

## 4. Plans, prices, free plan and trial limits

### Takeaway

Altrady costs about €28, €50 or €90 per month (Basic, Essential, Premium), or about €20, €35 or €63 per month billed annually. It has a 5-day trial with no card and then a free plan with paper trading only. 3Commas costs $20, $50 or $140 per month (Starter, Pro, Expert), or $15, $38 or $105 per month billed annually. It has a 7-day trial and an undocumented Free tier. The secondary trackers disagree widely, so treat all figures as "as reported Aug–Dec 2026".

### Cited findings

**Altrady**

- **[OFFICIAL, PT page snippet]** Prices are shown in EUR: Basic €28/month and Premium €90/month, before the displayed discounts — [altrady.com/pt/features](https://www.altrady.com/pt/features)
- **[3RD-PARTY, says it checked 2026-12-01]** Free plan available. Basic is €28/month (€20 annual), Essential €50 (€35), Premium €90 (€63). Account limits are 5, 15 and 30 trading accounts — [inite.ai](https://inite.ai/en/atlas/altrady.com); consistent with [Finestel](https://finestel.com/blog/altrady-review/) and [CryptoAdventure](https://cryptoadventure.com/altrady-review-2026-trading-terminal-bots-pricing-pros-cons/)
- **Conflicts:** one source gives $19/$35/$55. ComparEdge reports a June 2026 change in which Basic went to $0 and Premium to $59.95, and elsewhere shows a range of about $32–$103 — [ComparEdge pricing](https://comparedge.com/pricing/altrady-pricing); [ComparEdge tool](https://comparedge.com/tools/altrady). These are likely annual, promotional or USD conversions. They are **not confirmed**.
- **[OFFICIAL]** 5-day free trial with no credit card — [Altrady Base Scanner page](https://www.altrady.com/features/crypto-base-scanner); [Backtesting page](https://www.altrady.com/features/backtesting)
- **[3RD-PARTY]** After the trial, a free plan with paper trading remains, and live trading requires a paid subscription — [gncrypto.news](https://www.gncrypto.news/trading-bots/altrady-review/)

**3Commas**

- **[3RD-PARTY / COMPETITOR, checked Dec 2026]** Starter $20/month ($15 annual), Pro $50 ($38), Expert $140 ($105) — [Bitsgap review](https://bitsgap.com/blog/3commas-review)
- **[3RD-PARTY citing the official page as of 2026-08-08]** Same prices. Starter allows 1 active API key and Pro allows 3 — [Pionex blog (COMPETITOR)](https://www.pionex.com/blog/3commas-trading-bots-reviews-and-pricing-of-2021/)
- **[3RD-PARTY, Nov 2026]** The pricing page leads with annual figures, and there is a 7-day free trial — [Subsmarket](https://subsmarket.com/tool/3commas)
- **Free tier conflict:** Bitsgap says accounts drop to a Free plan whose limits are not published — [Bitsgap](https://bitsgap.com/blog/3commas-review). Another review says the free tier is limited to 1 DCA bot and 1 Grid bot — [toolworthy](https://www.toolworthy.ai/tool/3commas). Other aggregators give outdated figures ($15/$40/$60 and $29/$49/$99) — [ideaproof](https://ideaproof.io/saas-pricing/product/3commas); [cryptotrading-bot.com](https://cryptotrading-bot.com/3commas-review-2026-fees-bots-real-user-experience/). These are **not reliable**.
- **[OFFICIAL]** Lapsed v1 users were offered a promo for "a free 30-day Pro plan subscription to try out v2" — reported via [3Commas V2 help article](https://help.3commas.io/en/articles/16245835-3commas-v2-everything-you-need-to-know) and [Veles](https://veles.finance/en/blog/post/threecommas-better-alternative/)

**Others (third-party; prices conflict across sources)**

- Cryptohopper: Explorer about $29, Adventurer about $69, Hero about $129 per month (annual about $24.16, $57.50, $107.50). Sources conflict between a free "Pioneer" tier and "no free plan, 3-day trial" — [CoinQuant](https://www.coinquant.ai/blog/crypto-strategy-automation-platforms-reviewed-2026); [TradingBotExperts](https://www.tradingbotexperts.com/blog/best-trading-bots-for-kraken-2026); [StartupStash](https://startupstash.com/alternatives/coinrule/)
- Coinrule: paid tiers are quoted as $29.99/$59.99/$449.99, or $39.99/$79.99/$995, or $29.99/$59.99/$749. "Coinrule Cloud" is quoted at $19.99/$49.99/$975 — [Plisio](https://plisio.net/education/best-crypto-trading-bots); [Turbinefi](https://www.turbinefi.com/blog/best-crypto-trading-bots); [CoinQuant](https://www.coinquant.ai/blog/crypto-strategy-automation-platforms-reviewed-2026). **Unverified.**
- Bitsgap: Basic $29 ($23 annual), Advanced $69 ($55), Pro $149 ($119). 7-day Pro trial with no card — [CoinQuant costs](https://www.coinquant.ai/blog/what-crypto-trading-strategy-automation-actually-costs-in-2026)
- WunderTrading: Basic about $19–20, Pro $39.96, Premium $89.96 per month. This comes from WunderTrading's own blog — [WunderTrading journal](https://wundertrading.com/journal/en/best-tradesanta-alternatives)

### Inferences

- Entry price for useful scanning or automation in this category is about $15–30/month. Free tiers are paper-only or capped at a single bot. A fully free, no-signup TA analysis tool is unusual in this set, and that is a clear wedge for CryptoRadar.

### Gaps

- Exact current official prices could not be read directly (altrady.com/pricing and 3commas.io/pricing were blocked). Prices in BRL or Brazil-specific pricing were not found for any vendor.

## 5. Security incidents, trust and regulation

### Takeaway

The December 2022 API-key leak is still the main trust stain on 3Commas, and reviews in 2026 still cite it. The forced v1 to v2 migration on 2026-09-11 added a new trust issue: v2 is built with WunderTrading and reportedly run by WunderTrading's operator. Altrady has no comparable incident in the sources found, and has a high Trustpilot score. Its main complaint is unclear pricing.

### Cited findings

**3Commas, 2022 incidents**

- **[3RD-PARTY]** October 2022: FTX API keys connected to 3Commas were used for unauthorized trades. Investigators attributed this to phishing sites posing as 3Commas — [The Block](https://www.theblock.co/post/179237/ftx-api-keys-3commas-exploited); [Cointelegraph](https://cointelegraph.com/news/3commas-issues-security-alert-as-ftx-deletes-api-keys-following-hack?rand=26097)
- **[3RD-PARTY]** December 2022: an anonymous user published a leaked 3Commas API database (Binance and KuCoin keys). CZ said he was "reasonably sure there are wide spread API key leaks from 3Commas". After initially blaming users, CEO Yuriy Sorokin confirmed 3Commas was the source on 2022-12-28 — [Decrypt](https://decrypt.co/118094/after-repeated-denials-3commas-admits-it-was-source-for-earlier-hacks/); [Cointelegraph](https://cointelegraph.com/news/3commas-ceo-confirms-api-key-leak-following-warning-from-cz); [The Block](https://www.theblock.co/post/198295/binance-warns-about-3commas-api-leak-says-users-should-disable-keys)
- **[3RD-PARTY]** Users alleged losses of more than $22 million tied to compromised 3Commas keys — [Blockworks](https://blockworks.co/news/crypto-trading-bot-platform-3commas-rocked-by-critical-api-leak). 3Commas started an investigation involving law enforcement and asked exchanges to revoke keys — [IBTimes](https://ibtimes.com/3commas-ceo-says-he-sorry-api-leak-that-led-multiple-hacks-3651876)
- 3Commas is described as Alameda-backed in coverage from that period — [Yahoo/News](https://malaysia.news.yahoo.com/alameda-backed-crypto-trading-firm-131500898.html)

**3Commas, 2026 v1 shutdown and v2**

- **[OFFICIAL]** v1 is closing and merging into v2 at trade.3commas.io, "built in partnership with WunderTrading". v1 accounts were deactivated on 2026-09-11, and users create a new account on v2 — [3Commas V2 help](https://help.3commas.io/en/articles/16245835-3commas-v2-everything-you-need-to-know)
- **[3RD-PARTY / COMPETITOR]** No automatic migration: API keys and bots do not carry over. v1 bots stopped at shutdown, while their open exchange orders stayed live but unmanaged — [CoinQuant](https://www.coinquant.ai/compare/3commas-is-shutting-down-where-should-traders-move-their-bots-2026-migration-guide); [Bitsgap PT](https://bitsgap.com/pt/migrate-from-3commas)
- **[3RD-PARTY / COMPETITOR]** The v2 Terms of Use reportedly name Wunderbit SIA (Latvia), WunderTrading's operator, as the provider. **Not verified against the Terms** — [Bitsgap review](https://bitsgap.com/blog/3commas-review)
- **[3RD-PARTY]** Users complained that the mandatory move to v2 in September 2026 lost running bots and trades, and that support went "weeks without a reply" during the migration — [thegodfunded.com](https://thegodfunded.com/en/tools/3commas/). A G2 reviewer in February 2026 gave 0/5 for "breach of contract" over active deals being closed — [G2](https://www.g2.com/products/3commas)
- **Trustpilot conflicts:** different Trustpilot locale pages and snapshots show 4.5 (about 2K reviews) and 4.3 (1,754 reviews) — [Trustpilot](https://www.trustpilot.com/review/3commas.io); [UK Trustpilot](https://uk.trustpilot.com/review/3commas.io?page=2). A third party reports 3.4 from 1,763 reviews and a "high-risk investment" notice — [thegodfunded.com](https://thegodfunded.com/en/tools/3commas/). G2 shows 4.4 from 23 reviews — [G2](https://www.g2.com/products/3commas)

**Altrady**

- **[3RD-PARTY]** Trustpilot TrustScore is about 4.8 from 400+ reviews. Reviews mostly praise support, and the recurring criticism is confusing pricing and promotions — [Trustpilot JP](https://jp.trustpilot.com/review/altrady.com); **[OFFICIAL]** self-reported 4.8 from 400+ reviews, and the page acknowledges that pricing confusion is the main complaint — [Altrady reviews](https://www.altrady.com/reviews)
- G2 has only 1 review (5.0), which is not meaningful — [G2](https://www.g2.com/products/altrady/reviews)
- No Altrady security incident was found in these searches (absence of evidence, not proof).

### Inferences

- The 3Commas leak is a lasting reason for users to avoid platforms that hold API keys. CryptoRadar's "no exchange connection, no keys" model is a concrete trust argument, and it can be stated factually without naming competitors.
- The v2 transition (a new account, a partner operator and rebuilt bots) probably sent some users to Bitsgap, Altrady, Veles and others. Many of the migration-guide sources are those competitors, which shows the scramble for these users.

### Gaps

- No official list of restricted jurisdictions for 3Commas or Altrady was found. Any US or other regulatory restrictions remain **not confirmed**.
- Current Trustpilot figures could not be checked directly.

## 6. UX, Brazil availability and Portuguese

### Takeaway

Altrady presents itself as a "trading operating system" or terminal: a multi-exchange desktop or web app with charts, scanners, watchlists and bots, aimed at active swing traders (its Trustpilot name is "Home of Swing Traders"). It has a Portuguese site with European Portuguese wording. Cryptohopper explicitly added pt-BR. Bitsgap has a /pt site. No evidence was found of a Portuguese UI on 3Commas. None of them is free, purely informational or Brazil-first.

### Cited findings

- **[OFFICIAL]** Altrady's Portuguese homepage reads "O sistema operativo de trading para traders de cripto ativos" ("the trading operating system for active crypto traders"). The wording ("operativo", "facto") is European Portuguese, not pt-BR — [altrady.com/pt](https://www.altrady.com/pt); [altrady.com/pt/features](https://www.altrady.com/pt/features)
- **[OFFICIAL]** Altrady's site is localized into other languages too (nl, it, ru, ua pages exist) — [Quick Scanner IT](https://www.altrady.com/it/features/quick-scanner); [Market scanners RU](https://www.altrady.com/ru/solutions/market-scanners)
- **[OFFICIAL]** Cryptohopper added "Portuguese (BR) – serving Brazil's booming crypto market". The UI follows the browser language or a manual selection — [Cryptohopper blog pt-BR](https://www.cryptohopper.com/pt-br/blog/cryptohopper-goes-global-13-new-languages-now-available-11965); [cryptohopper.com/pt-br](https://www.cryptohopper.com/pt-br?Itemid=111)
- **[OFFICIAL]** Bitsgap has a Portuguese site and blog, including comparison guides against Cryptohopper and 3Commas — [bitsgap.com/pt](https://bitsgap.com/pt); [Bitsgap PT 3Commas alternatives](https://bitsgap.com/pt/blog/melhores-alternativas-ao-3commas-em-2026-e-para-quem-cada-uma-e-indicada)
- **[3RD-PARTY, Brazil-facing]** Cryptonews Brasil runs a 2026 guide to crypto trading robots for Brazilian readers — [Cryptonews BR](https://cryptonews.com/br/criptomoedas/robos-de-criptomoedas/)
- **[3RD-PARTY]** UX: Altrady is praised for its support team and criticized for its pricing and promotions — [Trustpilot JP](https://jp.trustpilot.com/review/altrady.com). 3Commas is praised for unique multi-pair composite DCA bots with custom signals (2024–2025 reviews) and criticized for the v2 migration and support delays in 2026 — [UK Trustpilot](https://uk.trustpilot.com/review/3commas.io?page=2); [thegodfunded.com](https://thegodfunded.com/en/tools/3commas/)

### Inferences

- Brazilian users who want a tool in their own language have Cryptohopper (pt-BR) and partially Bitsgap (pt). Altrady's Portuguese is European. CryptoRadar's native pt-BR, informational positioning has little direct overlap in this category.
- These products present opportunities as alerts and bot triggers inside dense, multi-panel trading terminals. CryptoRadar's simple ranked list with an explained score is a different UX archetype, closer to a screener than a terminal.

### Gaps

- I could not confirm whether the in-app UIs of Altrady, 3Commas or Bitsgap are fully translated into Portuguese.
- I found no evidence that any of these platforms blocks Brazil, and no official statement on Brazilian availability, BRL pricing or Brazilian exchange integrations (such as Mercado Bitcoin) for any vendor.
- I could not view dashboard screenshots or detailed UX walkthroughs because the vendor sites were blocked.
