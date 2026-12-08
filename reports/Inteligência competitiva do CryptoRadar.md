# CryptoRadar vence pela auditabilidade, não por volume

**Data da pesquisa: 08/12/2026.** O CryptoRadar não vai se tornar indispensável somando indicadores, sinais ou IA. Nessas três frentes o mercado já está saturado e é mais forte: o TradingView mostra de graça e em português um "Compra forte/Venda forte" calculado a partir de 26 indicadores, o CoinMarketCap publica por moeda análises de preço escritas por IA, e vários screeners gratuitos de Binance já calculam um "escore de convergência" entre timeframes. A pesquisa encontrou um espaço realmente vazio: ninguém entre os concorrentes publica um **histórico público, com data e hora, imutável e verificável das leituras técnicas**, acompanhado de explicação em português e de medição honesta de quanto essas leituras valeram depois, erros incluídos. O CryptoRadar já tem a peça mais difícil de copiar, que é o histórico imutável com configuração versionada por hash. Ele ainda não a transformou em produto. O texto do fundador também promete coisas que o código não entrega: "IA integrada", "22 verificações" em todas as estratégias, derivativos ativos e sinais de compra e venda. A recomendação é mudar o posicionamento de "identificador de oportunidades" para **"radar técnico auditável"**: mostrar onde os indicadores estão se alinhando, explicar o motivo e provar o histórico, sem recomendar compra ou venda. Essa escolha também é a de menor risco regulatório no Brasil, com uma ressalva importante: os ativos tokenizados (ações e ETFs) provavelmente são valores mobiliários e são o ponto mais exposto do produto.

> **Aviso metodológico.** Durante a pesquisa, a rede do ambiente **bloqueou o acesso direto a todos os sites oficiais dos concorrentes** (tradingview.com, coinmarketcap.com, coingecko.com, altfins.com, cryptoquant.com, glassnode.com, coinglass.com, santiment.net, altrady.com, 3commas.io e outros), aos sites de avaliação (Trustpilot, por exemplo) e aos sites de reguladores (CVM, gov.br, Planalto, ANBIMA). **Tudo o que este relatório diz sobre concorrentes vem de resultados e trechos de buscadores.** Muitos desses trechos são de páginas oficiais, mas nenhuma página foi lida na íntegra. Cada informação traz um rótulo: "oficial (indexado)" para trecho de domínio do fornecedor, "terceiros" para reviews e agregadores e "marketing" para alegação do próprio fornecedor sem verificação independente. **Preços, limites e cotas precisam ser conferidos nas páginas ao vivo antes de qualquer uso comercial**, porque vários estavam em promoção ou divergiam entre fontes. A seção regulatória **não é aconselhamento jurídico**: é leitura de trechos de normas e de comentários de escritórios, e precisa ser validada por advogado especializado. As capacidades do CryptoRadar descritas aqui foram verificadas no código do repositório em 08/12/2026 e são tratadas como fatos.
>
> **Convenção.** **[Fato]** indica algo verificado no código ou em fonte citada. **[Hipótese]** indica inferência não validada com usuários ou dados. **[Recomendação]** indica a proposta deste relatório.

---

## 1. O produto real é mais estreito e mais rigoroso do que o texto do fundador diz

**[Fato]** O CryptoRadar é um monorepo TypeScript com quatro partes. O *worker* é o único componente que lê dados públicos da Binance. A API é Hono, pública, somente leitura, versão v1. A interface é uma SPA em React 19 + Vite + Tailwind 4, em português do Brasil, com design claro "Clean Minimal + Emerald", cards e navegação inferior no celular. Os dados ficam em PostgreSQL no Supabase via Prisma. O universo de análise tem até **50 criptomoedas**, escolhidas pelo volume diário mediano no Binance Spot. A lista é renovada toda segunda-feira às 00:30 UTC, com regras documentadas, e exclui stablecoins, ativos *wrapped* e tokens alavancados. Há ainda uma seção separada com até **10 ações/ETFs tokenizados**, que nunca entram no mesmo ranking das criptos.

**[Fato]** O motor v1.0.0 é determinístico. A configuração é versionada e identificada por um hash SHA-256. Há três estratégias. **Day** usa 1h como timeframe principal e 15m como gatilho, com horizonte diário. **Swing** usa 1d e 4h, com horizonte semanal. **Position** usa 1w e 1d, com horizonte mensal. O timeframe principal pesa 0,6 e o gatilho 0,4. Em cada timeframe são avaliados **11 fatores em 6 categorias**: tendência 0,35 (empilhamento preço>EMA21>EMA50, posição contra EMA/SMA200, cruzamento SMA50/SMA200, EMA9 contra EMA21), momentum 0,25 (zona do RSI, histograma do MACD), volatilidade 0,10 (posição nas Bandas de Bollinger), volume 0,10 (volume relativo ≥1,5 como confirmação), níveis 0,20 (espaço até suporte e resistência, calculados com pivôs e ATR) e derivativos, peso extra de 0,20 aplicado só em 1h/4h/1d (OI contra preço em 24h, extremos de funding). Ao todo são calculados cerca de 14 indicadores: EMA 9/21/50/200, SMA 50/200, RSI14, MACD 12/26/9, Bollinger 20/2, ATR14, volume relativo 20, níveis de suporte e resistência, open interest e funding.

**[Fato]** A saída tem cinco partes: um **escore de −100 a +100**; uma força de 0 a 100 exibida como "Alinhamento 62/100 · Alta"; uma direção Alta, Baixa ou Neutro com limiar de ±30; um percentual de cobertura (abaixo de 60% não há direção); e um status COMPLETE, PARTIAL, INSUFFICIENT_DATA ou STALE. A saída também traz *flags* de RSI sobrecomprado ou sobrevendido, preço fora das Bandas de Bollinger, compressão de volatilidade, funding alto ou negativo e lacunas de dados. **Toda análise fica gravada num histórico imutável e auditável**: um *trigger* no banco bloqueia qualquer UPDATE. Para cada ativo há um gráfico do histórico do escore, um gráfico de velas (TradingView Lightweight Charts) com as EMAs e os suportes e resistências do próprio motor, e uma tabela com os valores exatos de cada fator. O resumo em linguagem simples é gerado por regras fixas, é gratuito e determinístico, não usa IA e passa por um filtro de termos proibidos. O site não tem contas de usuário: favoritos e preferências ficam no *localStorage* do navegador, com opção de exportar e importar. Existe um modo demo no GitHub Pages, montado a partir de um *snapshot* de dados reais.

**[Fato]** Os princípios do produto estão documentados de forma deliberada: o produto é "exclusivamente informativo"; não executa ordens; não pede chaves de exchange; o escore **não é probabilidade**; o produto nunca diz "sinal de compra/venda"; e **não há alertas**. A proposta 0010 foi rejeitada porque um aviso como "BTC virou Alta" funcionaria, na prática, como sinal de compra.

### Onde o discurso do fundador diverge do código

| Afirmação no briefing | Realidade no código (08/12/2026) | Gravidade |
|---|---|---|
| "IA integrada" | **Falsa hoje.** O resumo é feito por regras fixas. A interpretação paga por IA (Claude, via adaptador) é só uma **proposta aguardando aprovação**. | Alta: promessa pública não cumprida |
| "22 verificações" por análise | Só a estratégia **Swing** chega a 22 (11 fatores × 2 timeframes). **Day e Position chegam a 20**, porque os derivativos só se aplicam a 1h/4h/1d. | Média: precisão de comunicação |
| Derivativos (OI/funding) no escore | Estão no projeto, mas **indisponíveis no ambiente atual**. A Binance Futures devolve **HTTP 451** ali, e as análises rodam só com dados Spot, marcadas "sem derivativos". | Alta: o fator de maior peso extra está fora do ar |
| "Identificação de oportunidades", "sinais de compra/venda", alertas | Os princípios documentados **proíbem** sinais e alertas e definem o produto como informativo. | **Crítica: é a tensão estratégica central (seções 5, 9 e 10)** |
| Variedade de indicadores como diferencial | São cerca de **14 indicadores** clássicos. Concorrentes anunciam 70+, 150+ ou bibliotecas ilimitadas. | Média: o diferencial não pode ser a quantidade |
| Amplitude de mercado | **50 criptos + 10 tokenizados**. A altFINS anuncia 2.000+ moedas e o CryptoBubbles cerca de 1.000. | Baixa, se for apresentada como curadoria |

**[Hipótese]** As divergências de "IA integrada" e de derivativos são as mais perigosas para a credibilidade. O ativo mais valioso do produto é a auditabilidade, e um produto que vende auditabilidade não pode anunciar um recurso que não existe. **[Recomendação]** Corrigir a comunicação antes de qualquer lançamento: dizer "resumo em linguagem simples gerado por regras públicas" em vez de "IA"; dizer "até 22 verificações (Swing)"; e mostrar "sem derivativos" de forma visível sempre que a flag estiver ativa.

---

## 2. Dezessete concorrentes disputam partes diferentes da mesma decisão

**[Fato]** O mercado se divide em sete categorias. Nenhum concorrente oferece exatamente a mesma combinação do CryptoRadar: escore multi-fator, estratégias pareadas por timeframe, cobertura declarada, histórico imutável e explicação determinística em PT-BR. Vários, porém, cobrem partes dela de graça. "Direto" significa disputar a mesma pergunta do usuário: "qual é o estado técnico deste ativo agora e onde há alinhamento?". "Indireto" significa disputar o tempo de atenção do usuário ou uma etapa vizinha da decisão.

| Concorrente | Categoria | Relação | Preço de entrada (verificar ao vivo) | Por que importa |
|---|---|---|---|---|
| **TradingView** | Charting + AT/screener | **Direto** | Basic grátis (2 indicadores por gráfico, 3 alertas de preço); pagos de US$ 14,95 a 239,95/mês no plano mensal, segundo terceiros ([Pricing oficial](https://www.tradingview.com/pricing/); [QuantVPS](https://www.quantvps.com/blog/tradingview-pricing)) | Tem "Technical Ratings" com 26 indicadores e rótulos Strong Buy…Strong Sell ([Help oficial](https://www.tradingview.com/support/solutions/43000614331-technical-ratings/)), site em PT, e é para onde o Mercado Bitcoin manda o usuário que quer AT ([MB](https://www.mercadobitcoin.com.br/economia-digital/investimentos/analise-tecnica-grafica/)) |
| **Investing.com (br.)** | Resumo técnico | **Direto** | Grátis | Páginas técnicas de cripto em português com contagem de votos de médias móveis e indicadores ([br.investing.com](https://br.investing.com/crypto/dappradar/radar-usd-technical)). A regra que gera o rótulo final não está documentada |
| **altFINS** | Screener/AT + sinais | **Direto** | Starter grátis; pagos "a partir de US$ 20/mês" (oficial, indexado) ([altFINS](https://altfins.com/)) | Anuncia 150+ indicadores, 160+ varreduras prontas, padrões gráficos com "% de sucesso" e um AI Copilot. Só em inglês |
| **Orion, BitLogic, CryptoScreener247, CIScreener** | Screeners gratuitos de Binance | **Direto** | Grátis, sem cadastro ([Orion](https://orionscreener.com/); [BitLogic](https://bitlogic.info/crypto-screener/); [CryptoScreener247](https://www.cryptoscreener247.com/); [CIScreener](https://ciscreener.com/)) | O Orion ordena resultados por um "escore de convergência" em 13 timeframes. **O conceito do CryptoRadar já existe de graça, em inglês** |
| **CoinMarketCap** | Dados de mercado + IA | **Direto (parcial)** | Site grátis; CMC AI Free com 200 créditos/mês, Essential US$ 7, Plus US$ 14, Max US$ 70 (preços cheios) ([CMC AI Pricing](https://coinmarketcap.com/cmc-ai/pricing/)) | Tem heatmap de RSI e páginas "Price Analysis" por moeda escritas por IA citando RSI, MACD, SMA e pivôs ([CMC RSI](https://coinmarketcap.com/charts/rsi/); [QNT Price Analysis](https://coinmarketcap.com/cmc-ai/quant/price-analysis/)) |
| **CoinGecko** | Dados de mercado | Indireto | Grátis com anúncios; Premium US$ 9,90/mês ou US$ 99,90/ano ([App Store](https://apps.apple.com/us/app/coingecko-crypto-tracker/id1390323960)) | Fear & Greed próprio (13 componentes), "Market Insights" por IA ([Business Wire](https://www.businesswire.com/news/home/20260422278803/en/CoinGecko-Expands-Beyond-Price-Tracking-With-Market-Intelligence-and-Unified-Ads-Partner-Platform)) e interface em PT-BR |
| **TrendSpider** | AT automatizada | Indireto | **Sem plano grátis**; preços conflitantes entre US$ 54 e 349/mês ([Account Types](https://help.trendspider.com/kb/overview/account-types); [llms.txt](https://trendspider.com/llms.txt)) | Linhas de tendência automáticas, backtest e Sidekick AI. Foco em ações dos EUA, sem PT |
| **CoinGlass** | Derivativos | Indireto (sobrepõe o fator derivativos) | Painéis básicos grátis; Prime US$ 28/mês, segundo terceiros ([swiftedge](https://swiftedge.uk/best-liquidation-heatmap)) | OI, funding ponderado, liquidações e long/short por moeda ([BTC Futures](https://www.coinglass.com/currencies/BTC/futures)) |
| **Coinalyze, Laevitas, Velo** | Derivativos | Indireto | Coinalyze grátis; Laevitas a partir de US$ 50; Velo a partir de US$ 129 ([Laevitas](https://www.laevitas.ch/); [aperiodic](https://aperiodic.io/compare/vendors/velo)) | Dados de derivativos agregados mais profundos que os da Binance sozinha |
| **CryptoQuant** | On-chain | Indireto | Grátis (dados diários, 30 dias de histórico, sem on-chain); US$ 39 e US$ 109/mês ([Pricing](https://cryptoquant.com/pricing)) | Fluxos de exchange e QuickTake. Público analista |
| **Glassnode** | On-chain | Indireto | Advanced US$ 49/mês; existência de plano grátis em conflito entre fontes ([Studio pricing](https://studio.glassnode.com/pricing)) | Público institucional |
| **Santiment** | Social + on-chain | Indireto | Grátis com atraso de 30 dias; Pro US$ 49, Max US$ 249 ([Pricing](https://app.santiment.net/pricing)) | Sentimento social e screener por métrica |
| **Altrady** | Terminal/automação | Indireto | Teste de 5 dias; cerca de €28/50/90/mês, segundo terceiros ([altrady.com/pt](https://www.altrady.com/pt/features); [inite.ai](https://inite.ai/en/atlas/altrady.com)) | O TA Scanner com regras E/OU em vários timeframes é o análogo funcional mais próximo, mas foi feito para disparar operações |
| **3Commas** | Automação | Indireto | US$ 20/50/140/mês, segundo terceiros ([Bitsgap](https://bitsgap.com/blog/3commas-review)) | Sem scanner próprio. Vazamento de chaves de API em 2022 ([Decrypt](https://decrypt.co/118094/after-repeated-denials-3commas-admits-it-was-source-for-earlier-hacks/)) e migração forçada para a v2 em 2026 |
| **Token Metrics** | IA/sinais pagos | Indireto | Signal US$ 49, Alpha US$ 199, Roundtable US$ 499/mês (oficial, indexado) ([tokenmetrics.com](https://tokenmetrics.com/?gspk=c3RlcGhlbnNtaXRoNjk5&gsxid=kBRPOHOPFUYoia&ps_partner_key=c3RlcGhlbnNtaXRoNjk5&ps_xid=kBRPOHOPFUYoia)) | **Aposentou as notas de IA** (Trader/Investor Grades) em 2026 ([blog oficial](https://tokenmetrics.com/blog/what-the-token-metrics-app-does/)) |
| **Intellectia.AI** | IA/sinais | Indireto + **colisão de nome** | Créditos, entre US$ 14,95 e 89,95/mês segundo terceiros, não confirmado ([top10k](https://top10k.com/ai/intellectia)) | Tem um recurso chamado literalmente **"Crypto Radar"**: sinais de perpétuos com orientação de alavancagem e "taxa de acerto em 30 dias" ([tutorial oficial](https://intellectia.ai/tutorial/how-to-trade-crypto-perpetuals-crypto-radar)) |
| **Tickeron** | Padrões por IA | Indireto | US$ 30/mês após 14 dias ([Tickeron](https://tickeron.com/other-pattern-screener/)) | "39 padrões gráficos" detectados por IA |
| **Mercado Bitcoin, Paradigma, Empiricus** | Research/curadoria BR | Indireto | Paradigma R$ 1.438,80/ano contra Empiricus Alphacoins R$ 2.667,60/ano, segundo a própria Paradigma (fonte interessada) ([Paradigma](https://paradigma.education/guias/paradigma-ou-empiricus/)); Empiricus+ R$ 19,90/mês ([Alta Renda](https://altarendablog.com.br/2026/05/22/em-nova-fase-empiricus-aprimora-modelo-de-negocios-e-agrupa-assinaturas-de-analises-de-investimentos/)) | Teses fundamentalistas e narrativas, não AT sistemática. O MB divulga retornos das próprias indicações ([BeInCrypto BR](https://br.beincrypto.com/melhores-criptos-outubro-2026-mercado-bitcoin/)) |

Também aparecem de forma marginal GoCharting, Coinigy, CryptoBubbles (visão rápida de mercado sem pontuação), CoinStats (portfólio), Cryptohopper (que tem interface em PT-BR; [blog](https://www.cryptohopper.com/pt-br/blog/cryptohopper-goes-global-13-new-languages-now-available-11965)), Bitsgap, WunderTrading e Coinrule. No mercado brasileiro em português, as ferramentas técnicas encontradas são em geral vendedoras de sinais ou infoprodutos de Hotmart, como TradeAnalyzer.Pro e Smart CriptoPRO, com alegações de marketing não verificadas ([Hotmart](https://hotmart.com/pt-br/marketplace/produtos/smart-cripto-pro-plataforma-de-inteligencia-cripto/T105614453O)). **Nenhuma exchange brasileira (Foxbit, NovaDAX, Bitybank, Binance Brasil) apareceu nas buscas com scanner técnico próprio.** Isso indica ausência nas buscas, não prova de que não exista.

**[Hipótese]** Para o investidor brasileiro, o concorrente principal é o **TradingView**, e não um produto de nicho. Ele é gratuito, está em PT, já tem um "termômetro" técnico por ativo e recebe o usuário encaminhado pela maior exchange do país. O segundo é o **CoinMarketCap**, que já entrega a narrativa técnica por moeda via IA. Os screeners gratuitos em inglês provam que o conceito é fácil de copiar. Eles não ameaçam o público brasileiro diretamente, mas ameaçam qualquer pretensão de que o escore em si seja inovador.

---

## 3. Na matriz comparativa, o CryptoRadar só lidera em transparência e gratuidade

Legenda: **D** = Disponível; **P** = Parcialmente disponível; **I** = Indisponível; **NC** = Não confirmado. A marca **†** indica que a única fonte é de terceiros ou marketing do fornecedor. Sem marca, a fonte é oficial (indexada) ou, no caso do CryptoRadar, o código. "Facilidade de uso" é avaliação qualitativa baseada em reviews e não foi medida com usuários. As fontes de cada célula estão na seção 2 e nas notas de pesquisa.

### Tabela A: análise técnica, screeners e terminais

| Critério | CryptoRadar | TradingView | TrendSpider | altFINS | Orion e screeners grátis de Binance | Investing.com BR | Altrady | 3Commas |
|---|---|---|---|---|---|---|---|---|
| Quantidade/variedade de indicadores | P (~14, 11 fatores) | D (Pine + biblioteca; grátis limitado a 2 por gráfico) | D (contagem NC) | D (150+) | P (~20 no Orion) | P (12 MMs + ~10 indicadores) | D (70+/100+†) | I (depende de sinais externos) |
| Análise simultânea de ativos | D (50+10 ranqueados) | D | D | D (2.000+, números conflitantes†) | D | P | D | NC |
| Scanners/screeners | P (universo fixo, sem filtros do usuário) | D | D | D | D | NC | D | I (nenhum encontrado) |
| Sinais de compra/venda | **I (por princípio)** | D (Strong Buy/Sell) | P (estratégias do usuário) | D (Signals Summary, Telegram) | P (CryptoScreener247 "AI Signals"†) | D (Compra/Venda forte) | D (QFL, "95%+"†) | P (marketplace e webhooks†) |
| Tendências | D | D | D (linhas automáticas) | D | P | D | P | NC |
| Volume | D (volume relativo) | D | NC | NC | P | NC | D (picos de volume) | NC |
| Volatilidade | P (Bollinger, ATR, compressão) | D | NC | NC | NC | P (ATR) | NC | NC |
| On-chain | I | P (holders, endereços, transações) | NC | NC | NC | NC | NC | I |
| Derivativos | **P (no projeto; fora do ar no ambiente atual)** | D (OI/funding agregados de 9 exchanges, 170+ ativos) | NC | NC | P (CIScreener, perpétuos) | NC | NC | NC |
| IA | **I (só proposta)** | D (AI Copilot, add-on pago; preço NC) | D (Sidekick, 25 msgs/mês) | D (Copilot, 5 prompts/dia grátis) | P† | NC | D (assistente por créditos, MCP) | D (AI Assistant; limitado no básico†) |
| Alertas personalizados | **I (por princípio)** | D (3 no grátis, até 1.000) | D (10 a 400) | D (cota grátis conflitante†) | P (BitLogic, 6 tipos) | NC | D (50/350/1.000) | P (notificações de bots) |
| Backtesting | I (há histórico, mas sem estudo publicado) | D | D | P (taxa de sucesso por padrão, marketing) | NC | NC | P (grid de cerca de 1 mês) | P (30 dias na v2†) |
| Rankings | D (por alinhamento e estratégia) | P (ordenação e coluna de rating) | NC | P | D (escore de convergência) | NC | P (método NC) | NC |
| Facilidade de uso | D (hipótese: PT-BR, cards, resumo) | P (excesso de recursos†) | P (curva de aprendizado†) | NC | NC | NC | P (terminal denso) | P (migração para v2†) |
| Recursos gratuitos | **D (tudo, sem conta)** | P (2 indicadores, anúncios) | I (teste pago) | P (3 resultados por filtro) | D | D | P (5 dias, depois só paper) | P (plano grátis não documentado†) |
| Recursos exclusivos | Histórico imutável com hash de configuração; cobertura %; estratégias pareadas; resumo determinístico em PT | Pine Script, comunidade, servidor MCP | Linhas e padrões automáticos, ML Strategy Lab | Padrões com "% de sucesso"† | Convergência em 13 timeframes (Orion) | Contagem de votos em PT | Scanner ligado direto ao bot | Bots DCA e Grid |

### Tabela B: dados de mercado, on-chain, derivativos e IA de sinais

| Critério | CoinMarketCap | CoinGecko | CoinGlass | CryptoQuant / Glassnode | Santiment | Token Metrics / Intellectia / Tickeron |
|---|---|---|---|---|---|---|
| Quantidade/variedade de indicadores | P (heatmap de RSI, sinais pré-calculados via API) | NC | P (heatmap de RSI, página de indicadores) | D (200+ / 300+ métricas on-chain, não AT) | D (sociais + on-chain) | NC / NC / D (39 padrões) |
| Análise simultânea de ativos | D (heatmaps) | D (heatmap, Advanced Charts) | D | P | D | NC |
| Scanners/screeners | P (filtros básicos†) | NC | NC | NC | D (screener por métrica) | P |
| Sinais de compra/venda | P (Price Analysis/Prediction por IA) | NC | NC | P ("preset market signals" como alerta) | P (relatórios de anomalias) | **D** (sinais pagos; "Crypto Radar" com alavancagem) |
| Tendências | P | P (trending por país) | NC | NC | P (Social Trends) | NC |
| Volume | P | D | P† | P | P | NC |
| Volatilidade | NC | NC | P† | NC | NC | NC |
| On-chain | P (usado pelo CMC AI) | P (MCP, carteiras EVM) | P (baleias no Hyperliquid†) | **D** (CryptoQuant a partir do Professional) | D | NC |
| Derivativos | P (mapas de liquidação) | P | **D** | P | NC | P (Intellectia, perpétuos) |
| IA | D (CMC AI por créditos) | D (Market Insights; Gecko AI†) | NC | P (só MCP) | P (NLP social, MCP) | D |
| Alertas personalizados | D (3 no grátis) | D (no app) | D† (limites NC) | D (CQ 1†/5/20; GN 10/500) | D (3 por 30 dias no grátis) | D |
| Backtesting | NC | NC | NC | NC | NC | P (Intellectia: acerto em 30 dias; TM: resultados†) |
| Rankings | D (market cap) | D | P | NC | P | P |
| Facilidade de uso | P (poluído, anúncios†) | P/D (visual limpo†) | P (clareza†, heatmap mal lido) | P (curva de aprendizado†) | P (denso) | NC |
| Recursos gratuitos | D (com anúncios) | D (com anúncios) | D (painéis básicos) | P (CQ limitado; GN em conflito) | P (atraso de 30 dias) | P (Daily Pulse; 400 créditos†) / I (Tickeron) |
| Recursos exclusivos | Fear & Greed, Altcoin Season, CMC20/100 | F&G de 13 componentes, trending Brasil | Heatmap de liquidações | Fluxos de exchange; dados point-in-time | Sentimento social | Padrões e sinais com "win rate" |

**[Hipótese]** A matriz mostra o que o próprio produto não mostra: **o CryptoRadar perde em quase todos os critérios de quantidade** (indicadores, amplitude, alertas, IA, backtest, derivativos ativos, on-chain). Ele ganha em três critérios que a matriz tradicional nem mede: gratuidade total sem cadastro, transparência e reprodutibilidade, e explicação nativa em PT-BR. Uma comparação "item a item" contra TradingView ou altFINS é uma disputa perdida. O CryptoRadar precisa mudar o critério da comparação.

---

## 4. Lacunas reais estão na confiança, não na falta de indicadores

**[Fato]** A lacuna mais forte confirmada pela pesquisa é o **histórico verificável**. O método do Technical Ratings do TradingView é público e o código é aberto, mas ele mostra só o valor atual, sem histórico ([Help oficial](https://tradingview.com/support/solutions/43000614331-technical-ratings); [biblioteca Pine](https://www.tradingview.com/script/jDWyb5PG-TechnicalRating)). A altFINS publica taxas de sucesso agregadas por padrão gráfico, de 64% a 84%, sem tamanho de amostra visível e com variações entre as próprias páginas ([altFINS blog](https://altfins.com/blog/channel-down-falling-wedge-breakouts-crypto-2026)). A Intellectia mostra uma "taxa de acerto em 30 dias" ([tutorial](https://intellectia.ai/tutorial/how-to-trade-crypto-perpetuals-crypto-radar)). Os guias de defesa contra golpes de sinais ensinam o usuário a desconfiar de quem não publica o histórico completo com datas, entradas e **perdas** ([Flexe.io](https://flexe.io/blog/crypto-telegram-signals-spot-real-winners-vs-scams-2025/); [MakeUseOf](https://www.makeuseof.com/what-are-crypto-signal-groups-reasons-you-shouldnt-trust-them)). A literatura também alerta que taxa de acerto sozinha engana, porque tamanho de ganho e perda, amostra e drawdown importam ([rzlt.io](https://www.rzlt.io/blog/ai-crypto-signals-do-they-work-and-how-to-evaluate-a-signal-provider)). **Nenhum concorrente encontrado publica o registro bruto e com data e hora de cada leitura técnica, nem a calibração "escore contra retorno subsequente".**

**[Fato]** A segunda lacuna é a **explicação do raciocínio em português**. Os líderes traduziram a interface, mas não o raciocínio técnico. O FAQ em PT-BR do CMC ainda tem respostas em inglês ([CMC FAQ pt-br](https://coinmarketcap.com/pt-br/faq/)), e não há confirmação de que CMC AI ou Gecko AI respondam em português. A IA do CMC avisa que "pode errar" ([CMC Academy](https://coinmarketcap.com/academy/article/coinmarketcap-features-track-research-and-build-with-crypto-data)) e não é reproduzível. CryptoQuant, Glassnode, Santiment e CoinGlass levam a IA ao usuário avançado via MCP, não ao iniciante dentro do próprio app.

**[Fato]** A terceira lacuna é **confiança e custódia**. O vazamento de chaves de API da 3Commas em 2022 foi admitido pela própria empresa ([Decrypt](https://decrypt.co/118094/after-repeated-denials-3commas-admits-it-was-source-for-earlier-hacks/)); o ZachXBT verificou 44 vítimas com perdas de US$ 14,8 milhões ([CoinDesk](https://www.coindesk.com/de/tech/2022/12/28/anonymous-twitter-user-leaks-alleged-3commas-api-database)). O TradingView tem TrustScore de cerca de 1,5/5 no domínio principal do Trustpilot, com reclamações de paywall e renovação ([Trustpilot](https://www.trustpilot.com/review/tradingview.com?page=8)). Esse número deve ser lido com cautela, porque há suspeita de avaliações falsas. A integridade dos dados do CMC é questionada há anos ([The Block](https://www.theblock.co/linked/17258/bitwise-report-coinmarketcap-com-data-is-wrong-coinmarketcap-admits-there-might-be-room-for-concern)).

**[Fato]** Duas lacunas que o briefing supõe **não existem**. A primeira é "falta de ferramenta em português": o TradingView tem site, comunidade e preços na App Store em BRL ([br.tradingview.com](https://br.tradingview.com/scripts/trial/); [App Store BR](https://apps.apple.com/BR/app/id1205990992)), e o Investing.com tem páginas técnicas de cripto em PT. A segunda é "falta de escore de confluência": além do TradingView e do Orion, há um ator no Apify com "timeframe alignment score" 0–100 ([Apify](https://apify.com/gochujang/crypto-multi-timeframe-screener)), scripts Pine de confluência −8 a +8 ([TradingView](https://www.tradingview.com/script/qLFyKqEz-Multi-Timeframe-Confluence-Indicator-4-Timeframes-No-Guessing)) e projetos abertos no GitHub ([andresfiloso/crypto-screener](https://github.com/andresfiloso/crypto-screener)). A tese de que "usuários querem mais indicadores" também é fraca. As fontes educacionais dizem que osciladores correlacionados geram conflito e paralisia, não informação nova ([investingLive](https://investinglive.com/education/why-too-many-indicators-can-make-trading-harder/)). A queixa real sobre o limite de 2 indicadores do TradingView ([LuxAlgo](https://www.luxalgo.com/compare/tradingview/indicator-limit/)) é a de **não conseguir combinar sinais**, e não a de querer mais linhas no gráfico.

**[Fato]** A tese de "fragmentação" também tem evidência fraca. Não existe pesquisa independente que conte quantas ferramentas de análise um trader usa. Os dados disponíveis falam de várias carteiras (62% usam duas ou mais, segundo pesquisa patrocinada; [Decrypt](https://decrypt.co/317074/over-60-of-crypto-users-manage-two-or-more-wallets-reown?amp=1)) e de troca de exchange, não de ferramentas de análise. **[Recomendação]** Não usar "o trader usa X ferramentas" no marketing sem dado primário. Fazer 10 a 15 entrevistas com usuários antes de repetir a tese.

**[Fato]** Sobre o contexto brasileiro: cerca de **4,6 milhões de pessoas físicas** declaravam cripto à Receita Federal em dezembro de 2025, e o volume declarado em 2025 foi de **R$ 506 bilhões, cerca de 80% em stablecoins** ([BB Investalk](https://investalk.bb.com.br/noticias/economia/mercado-cripto-no-brasil-somou-r-506-bi-em-2025-e-stablecoins-lideraram); [Receita, dados abertos](https://www.gov.br/receitafederal/pt-br/assuntos/orientacao-tributaria/declaracoes-e-demonstrativos/criptoativos/arquivos/criptoativos_dados_abertos_20260826.pdf)). **[Hipótese]** O público de AT em altcoins do Binance Spot é uma fração pequena desse total, porque a predominância de stablecoins sugere uso para pagamento e dolarização. O mercado endereçável é real, mas menor do que os números agregados sugerem.

---

## 5. Dezoito diferenciais avaliados: só um terço é diferencial de verdade

Cada candidato foi avaliado contra três filtros: (a) **evidência competitiva**, isto é, se alguém já oferece isso de graça; (b) **risco regulatório**, segundo a matriz de risco da seção 9 e as notas sobre CVM e CDC; e (c) **aderência aos princípios** (informativo, sem sinal, sem alerta de direção, escore não é probabilidade). As colunas de complexidade, impacto e classificação são **[Recomendação]** deste relatório.

### 5a. Problema, funcionamento e vantagem

| # | Diferencial | Problema que resolve | Como funcionaria | Vantagem competitiva |
|---|---|---|---|---|
| 1 | **Calibração pública do escore** (substitui o "histórico de performance de sinais") | O usuário não sabe se o escore vale algo. Concorrentes publicam só agregados ou nada | Estudo recorrente sobre o histórico imutável: retorno subsequente (1d/7d/30d) por faixa de escore e estratégia, com amostra, dispersão, drawdown e erros. Nada de "% de acerto" | **A única vantagem estrutural.** Depende de meses de histórico gravado ao vivo, que não se fabrica retroativamente com credibilidade |
| 2 | **Histórico público exportável e reprodutível** (CSV/API por ativo, hash da configuração, página de metodologia) | Desconfiança de caixa-preta | Download do histórico do escore com versão do motor; botão "reproduzir este cálculo" com os valores dos fatores | Transforma uma garantia técnica que já existe (*trigger* de imutabilidade) em prova pública |
| 3 | **Matriz multi-timeframe / heatmap ativo × estratégia** | Ver 50 ativos × 3 estratégias exige 150 cliques | Grade com cor divergente por escore, alternância de métrica que preserva o contexto (padrão do heatmap do TradingView; [suporte](https://www.tradingview.com/support/solutions/43000794279/)) | Nenhum agregador colore o heatmap por escore de confluência por estratégia (inferência das notas sobre CMC e CoinGecko) |
| 4 | **Regime de mercado** (amplitude do universo) | O escore de um ativo isolado engana num mercado todo em queda | Percentual do universo em Alta/Baixa/Neutro por estratégia, dispersão e volatilidade média, com rótulo "tendência", "lateral" ou "estresse" | Coloca o escore em contexto. O CMC tem Fear & Greed e Altcoin Season, mas não amplitude técnica |
| 5 | **Radar de mudanças** (diário, consultado pelo usuário, sem *push*) | "O que mudou desde ontem?" hoje exige visitar ativo por ativo | Página que lista mudanças de alinhamento e de cobertura nas últimas 24h e 7d, com linguagem neutra ("alinhamento subiu de 35 para 62") | Entrega o "radar de oportunidades emergentes" sem virar sinal. Cria hábito de visita |
| 6 | **Volume anormal** | Movimento sem volume engana | Z-score do volume contra a mediana de 20 períodos, exibido como *flag* descritiva | Barato e útil, mas comum a vários screeners |
| 7 | **Métricas de risco/retorno factuais** | Escore alto em ativo muito volátil não é igual a escore alto em ativo estável | Volatilidade realizada, ATR%, drawdown máximo de 90d e beta contra BTC, todos históricos e sem projeção | Contexto de risco que screeners raramente mostram junto do escore |
| 8 | **Comparação entre ativos e força relativa contra BTC** | "SOL ou AVAX?" exige duas abas | Lado a lado com fatores, histórico do escore e desempenho relativo | Conveniência; o CoinGecko Advanced Charts já compara preços ([Business Wire](https://www.businesswire.com/news/home/20260422278803/en/CoinGecko-Expands-Beyond-Price-Tracking-With-Market-Intelligence-and-Unified-Ads-Partner-Platform)) |
| 9 | **Divergências (RSI/MACD contra preço)** | Reversões que o escore de tendência demora a captar | Detecção por pivôs, exibida como *flag* descritiva e não como fator de compra | Recurso comum (altFINS, TradeAnalyzer); o ganho está na explicação |
| 10 | **Rompimentos de níveis** | O usuário quer saber quando o preço atravessa suporte ou resistência | Evento descritivo "fechou acima da resistência R1 (motor)" usando os níveis já calculados | Comum (altFINS, Crypto Breakout Scanner). Vantagem só pela integração com os níveis do motor |
| 11 | **Acumulação/distribuição** (OBV/CMF ou volume contra preço) | Confirmação de fluxo | Indicador adicional na categoria volume | Comum; útil para equilibrar pesos |
| 12 | **Educação contextual em PT-BR** (glossário inline, "por que este fator pesa 0,35") | Iniciante não entende RSI, MACD ou funding | *Tooltips* e páginas curtas ligadas a cada fator | Conteúdo educativo sem recomendação fica fora do escopo da CVM ([Ofício 13/2020](https://conteudo.cvm.gov.br/export/sites/cvm/legislacao/oficios-circulares/sin/anexos/oc-sin-1320.pdf)) e cria marca |
| 13 | **Derivativos funcionando de fato** (resolver o HTTP 451) | O fator de maior peso extra está desligado | Rodar o *worker* numa infraestrutura onde a API pública de Futures responda, ou usar fonte alternativa, sempre verificando os termos de uso | Cumpre uma promessa; sozinho não diferencia, porque TradingView e CoinGlass já têm OI e funding |
| 14 | **API pública documentada / servidor MCP do escore** | Usuários avançados e agentes de IA querem dados estruturados | Documentar a API v1 existente; depois um MCP somente leitura | Segue a tendência (CMC, CoinGecko, CryptoQuant e Glassnode têm MCP) e distribui a marca |
| 15 | **Explicações por IA restritas** | Perguntas livres sobre o escore | LLM opcional, alimentado só com os fatores, com *prompt* que bloqueia linguagem imperativa, saída registrada e selo "gerado por IA" | Recurso comum (CMC AI, TradingView Copilot, altFINS Copilot, Sidekick). O diferencial real é o resumo **determinístico** que já existe |
| 16 | **Alertas** | O usuário não quer ficar checando | Só **condições definidas pelo usuário sobre indicadores brutos** (ex.: "RSI 1d < 30"), apenas para cripto, nunca "virou Alta" | Comum (todos têm). Exige infraestrutura de notificação e dado pessoal (LGPD), contra o modelo sem conta |
| 17 | **Padrões gráficos automáticos com "% de sucesso"** | Busca de padrões | Detecção de OCO, triângulos etc. | **Comum e hiperbólico** (altFINS 26 padrões, Tickeron 39); números sem amostra |
| 18 | **Sinais de compra/venda, entrada, stop e alvo** | O que o briefing pede | Rótulos "Compra/Venda", níveis de entrada | Comum (TradingView, Investing, Token Metrics, Intellectia); viola os princípios |

### 5b. Avaliação crítica

| # | Complexidade | Impacto na percepção de valor | Relevante ou commodity | Risco regulatório e aderência aos princípios |
|---|---|---|---|---|
| 1 | Média | **Muito alto** | **Diferencial relevante** | Médio-alto se apresentado como "% de acerto" ou retorno (CDC/CONAR); baixo se for log completo, com erros e aviso "passado não garante futuro". Aderente se não houver retorno no marketing |
| 2 | Baixa | Alto (para usuários exigentes) | **Diferencial relevante** | Baixo. Totalmente aderente |
| 3 | Baixa-média | Alto | Relevante na apresentação (o heatmap em si é comum) | Baixo. Aderente |
| 4 | Média | Alto | **Diferencial relevante** | Baixo (descritivo e agregado). Aderente |
| 5 | Média | Alto (retenção) | Relevante | Baixo-médio, depende da linguagem. Pull e não push mantém o espírito da proposta 0010 |
| 6 | Baixa | Médio | Commodity | Baixo. Aderente |
| 7 | Baixa | Médio | Commodity com valor de contexto | Baixo (dado factual). Aderente |
| 8 | Baixa-média | Médio | Commodity | Baixo. Aderente |
| 9 | Média | Médio | Commodity | Baixo como *flag*; médio se rotulado "sinal de reversão" |
| 10 | Média | Médio | Commodity | Médio: "rompimento" é lido como gatilho de entrada. Só linguagem descritiva |
| 11 | Baixa | Baixo-médio | Commodity | Baixo |
| 12 | Baixa | Médio-alto (iniciantes) | Relevante combinado ao item 2 | Muito baixo. Aderente |
| 13 | Média (infraestrutura e termos de uso) | Médio | Obrigatório (higiene) | Baixo; checar os termos da Binance |
| 14 | Média | Médio (nicho) | Relevante para distribuição | Baixo |
| 15 | Média-alta (custo variável, avaliação, moderação) | Médio (expectativa de mercado) | **Commodity** | Baixo se só explica; sobe se a IA disser "você deveria comprar" ([APIMEC sobre IA](https://api.mziq.com/mzfilemanager/v2/d/19529f84-b703-4214-8b86-7b7911aa08cc/5c189ded-0eef-22e3-a223-b085f02f7a80?origin=2)) |
| 16 | Alta (notificação, armazenamento, LGPD) | Alto (pedido comum) | Commodity | Baixo-médio só com gatilhos do usuário; **alto** se disparar mudança de direção em tokenizados. Conflita com a 0010 e com o modelo sem conta |
| 17 | Alta | Médio | Commodity | Médio (promessa implícita) |
| 18 | Baixa (técnica) | Alto no curto prazo | Commodity | **Alto** para tokenizados (Ofício CVM/SIN 02/2019); contradiz os princípios. **Não fazer** |

**[Hipótese]** Só seis itens (1, 2, 3, 4, 5 e 12) formam diferencial relevante, e todos reforçam a mesma tese: **transparência e contexto, não sinal**. Os itens 6 a 11 são commodities baratas. Valem como higiene porque melhoram o escore, mas não devem ser vendidos como diferencial. Os itens 15 a 18 são o que o mercado espera e o que o briefing pede, mas no CryptoRadar seriam versões piores do que TradingView, CMC e altFINS já entregam, com mais risco.

---

## 6. "Central de inteligência técnica" só compete se for uma camada de prova

**[Fato]** A posição de "central que reúne tudo" já é disputada por quem tem mais dados e mais distribuição. O TradingView junta gráficos, screeners, OI e funding agregados de 9 exchanges para mais de 170 ativos ([blog oficial](https://www.tradingview.com/blog/en/aggregated-derivative-metrics-hyperliquid-61135/)), além de IA e alertas. O CMC junta heatmap de RSI, Fear & Greed, mapas de liquidação e IA por moeda. Segundo uma única fonte de terceiros não confirmada, o CMC teria comprado a CoinGlass em setembro de 2026 ([swiftedge](https://swiftedge.uk/best-liquidation-heatmap)), o que concentraria ainda mais esse espaço.

**[Hipótese]** Uma "central" que reúne 14 indicadores de uma única exchange, para 60 ativos, não vence uma central que reúne milhares de ativos e dezenas de exchanges. O conceito só é competitivo se a palavra "central" mudar de sentido: em vez de **agregar dados**, o produto **agrega leituras e as prova**. O CryptoRadar seria o lugar onde se vê, em um minuto, o estado técnico do mercado líquido da Binance, a explicação desse estado e o histórico de como essas leituras se comportaram.

**[Recomendação]** Para dificultar a cópia, é preciso aceitar um fato: o algoritmo é trivialmente copiável. Existem screeners de código aberto, e o próprio método do TradingView é público. As barreiras viáveis são cinco. **(1) Tempo de histórico gravado ao vivo:** cada semana de registro imutável é um ativo que um concorrente novo não consegue produzir retroativamente com a mesma credibilidade. **(2) Calibração publicada com regularidade**, erros incluídos, com metodologia estável e versionada. **(3) Voz editorial e educativa em PT-BR**, que exige trabalho humano contínuo. **(4) Confiança de marca construída pela recusa**: sem sinais, sem chaves, sem cadastro e, se possível, sem anúncios. **(5) Distribuição por API, MCP e *embeds*** com atribuição, para que outros produtos citem o escore. Nenhuma dessas barreiras é técnica. Todas são de processo e de tempo, e é por isso que funcionam.

---

## 7. A interface deve mostrar primeiro um veredito e deixar o detalhe para depois

**[Fato]** As evidências de UX apontam para visões densas mas fáceis de escanear. A NN/g recomenda codificar quantidades por **posição e comprimento**, não por área ou ângulo ([NN/g](https://www.nngroup.com/articles/dashboards-preattentive/)). O Finviz é elogiado por concentrar muita informação "sem parecer poluído" ([DayTradingZ](https://daytradingz.com/finviz-review/)). O heatmap do TradingView permite trocar a métrica sem perder os filtros ([suporte](https://www.tradingview.com/support/solutions/43000794279/)). As críticas ao CMC são poluição visual e anúncios; o elogio ao CoinGecko é a limpeza ([Startupik](https://startupik.com/coingecko-vs-coinmarketcap-which-crypto-data-site-is-better/)).

**[Recomendação]** Recomendações concretas para o design "Clean Minimal + Emerald":

A **tela inicial** deve abrir com uma faixa de *regime de mercado* (diferencial 4) e, abaixo, uma tabela ordenável em que o escore aparece como **barra horizontal divergente a partir do zero**, com o número ao lado em algarismos tabulares. Nada de gauges ou "velocímetros". Isso segue a orientação da NN/g e afasta visualmente o produto do termômetro Compra/Venda do TradingView.

A **paleta** deve manter o esmeralda como cor da marca e do lado "Alta", e usar um tom frio dessaturado (ardósia ou rosa queimado) para "Baixa", com cinza neutro no centro. A direção nunca deve depender só da cor: o sinal (+/−) e uma seta acompanham sempre, por acessibilidade e para evitar o código "verde = compre" da linguagem de corretora.

O **detalhe deve vir em três camadas**. A primeira mostra o veredito (alinhamento, direção, cobertura) e uma frase do resumo determinístico. A segunda mostra as categorias e os timeframes, no formato "4 de 6 famílias concordam". A terceira mostra os valores brutos dos fatores, o histórico do escore e o hash da configuração. Isso responde à "paralisia por análise" sem esconder nada.

A **cobertura e o status** devem aparecer como selos persistentes: "Cobertura 82%", "Sem derivativos", "Dados de 14:00 UTC". Hoje são a forma mais barata de mostrar honestidade.

Na **página do ativo**, a ordem deve ser: veredito, depois o gráfico do histórico do escore sobreposto ao preço (prova visual), depois o gráfico de velas com níveis e por fim a tabela de fatores.

No **celular**, manter os cards e a navegação inferior. Cada card mostra a barra do escore e o chip de direção. O heatmap ativo × estratégia deve ser rolável na horizontal com a coluna do ativo fixa.

Uma **faixa de confiança** no rodapé e na página "Sobre" deve dizer: "Grátis · Sem cadastro · Não pedimos chaves de API · Metodologia pública · Histórico imutável". A expressão "sem anúncios" só deve ser incluída enquanto for verdade.

Os **ativos tokenizados** devem ficar numa área visualmente separada, com aviso próprio e, até haver parecer jurídico, **sem direção Alta/Baixa** (ver seção 9).

O **microcopy** deve seguir um guia de linguagem com "alinhamento", "leitura técnica", "viés" e "configuração", e banir "oportunidade de compra", "entrada", "alvo" e "melhores para comprar". O guia deve ser aplicado pelo mesmo filtro de termos proibidos que já existe.

---

## 8. Roteiro: primeiro honestidade e prova, depois amplitude

| Fase | Iniciativa | Impacto | Complexidade | Dependências técnicas | Prioridade | Justificativa |
|---|---|---|---|---|---|---|
| **1 (0–3 meses)** | Corrigir a comunicação: sem "IA integrada", "até 22 verificações", selo "sem derivativos" | Alto (credibilidade) | Baixa | Textos da SPA e do resumo | P0 | Um produto de auditabilidade não pode prometer o que não tem |
| 1 | Decisão regulatória sobre os tokenizados (só dados brutos, sem direção, até haver parecer) | Alto (risco) | Baixa | *Flag* por classe de ativo na API e na web | P0 | É a maior exposição a Res. CVM 20 |
| 1 | Reativar os derivativos (resolver o HTTP 451 ou usar fonte alternativa, conforme os termos de uso) | Médio | Média | Infraestrutura do *worker*, adaptador de fonte | P0 | O fator de maior peso extra está desligado |
| 1 | Página de metodologia + exportação CSV do histórico + hash visível | Alto | Baixa | API v1 (somente leitura já existe) | P1 | Transforma a imutabilidade em prova pública |
| 1 | Heatmap ativo × estratégia e barra divergente no ranking | Alto | Baixa-média | Endpoint agregado; componente web | P1 | Resolve "ver tudo de uma vez" com pouco custo |
| 1 | Regime de mercado (amplitude do universo) | Alto | Média | Agregação sobre as análises existentes | P1 | Contextualiza o escore |
| 1 | Checagem de marca/nome (colisão com "Crypto Radar" da Intellectia) | Médio | Baixa | Nenhuma | P1 | Risco de SEO e de confusão de marca |
| **2 (3–6 meses)** | Primeiro estudo público de calibração (retorno por faixa de escore, com erros) | **Muito alto** | Média | Histórico suficiente; *job* analítico; revisão jurídica do texto | P0 da fase | É o único diferencial estrutural, e depende de tempo |
| 2 | Radar de mudanças (consultado pelo usuário) | Alto | Média | Diff entre análises; página nova | P1 | Hábito de visita sem virar alerta |
| 2 | Volume anormal, risco/retorno factual e força relativa contra BTC | Médio | Baixa | Novos cálculos no *worker*; nova versão do motor (hash) | P1 | Higiene que melhora o contexto |
| 2 | Educação contextual em PT-BR | Médio-alto | Baixa | Conteúdo; *tooltips* | P2 | Marca e conteúdo fora do escopo da CVM |
| 2 | Divergências e rompimentos como *flags* descritivas; A/D na categoria volume | Médio | Média | Nova versão do motor; recalibrar pesos | P2 | Comuns, mas enriquecem a explicação |
| 2 | API v1 documentada publicamente | Médio | Baixa | Documentação, limites de uso | P2 | Distribuição |
| **3 (6–12 meses)** | Comparação entre ativos | Médio | Baixa-média | Componentes da fase 2 | P2 | Conveniência |
| 3 | IA explicativa restrita e opcional | Médio | Média-alta | Aprovação da proposta; *guardrails*; registro; orçamento | P3 | Só depois de medir se o resumo determinístico basta |
| 3 | Servidor MCP somente leitura | Médio | Média | API estável | P3 | Tendência do setor; distribuição |
| 3 | Alertas apenas com gatilhos do usuário sobre indicadores brutos, só cripto | Alto (pedido) | Alta | Web push ou e-mail, armazenamento, LGPD, parecer jurídico, revisão da 0010 | P3, condicional | Só se a pesquisa com usuários mostrar que é decisivo, e com parecer favorável |
| 3 | Avaliar sustentabilidade (API B2B, apoio, patrocínio institucional sem afiliação a exchange) | Médio | Média | Parecer jurídico | P3 | Monetizar reforça a leitura de "caráter profissional" (seção 9) |

---

## 9. Posicionamento: radar técnico auditável, não identificador de oportunidades

### O que dizem as regras brasileiras (não é aconselhamento jurídico)

**[Fato]** A Resolução CVM 20 trata como relatório de análise "quaisquer textos, relatórios de acompanhamento, estudos ou análises sobre valores mobiliários específicos [...] que possam auxiliar ou influenciar investidores" quando feitos em caráter profissional ([Res. CVM 20 consolidada](https://conteudo.cvm.gov.br/export/sites/cvm/legislacao/resolucoes/anexos/001/resol020consolid.pdf)). O Ofício-Circular CVM/SIN 02/2019 tratou a indicação de pontos para operar com valores mobiliários como atividade privativa de analista credenciado ([Legismap](https://legismap.com.br/conteudos/artigos-e-noticias/esclarecimentos-sobre-atividade-de-analista-de-valores-mobiliarios)). O Ofício 13/2020 diz que o *disclaimer* "não é recomendação" **não basta**: contam a habitualidade e a linguagem, e conteúdo educativo sem recomendação fica fora do escopo ([CVM](https://conteudo.cvm.gov.br/export/sites/cvm/legislacao/oficios-circulares/sin/anexos/oc-sin-1320.pdf)). O Ofício 3/2025 classificou o copytrade remunerado e habitual como recomendação implícita ([CVM](https://www.gov.br/cvm/pt-br/assuntos/noticias/2025/area-tecnica-da-cvm-orienta-sobre-prestacao-de-servicos-de-copytrade)). Pelo Parecer de Orientação 40, criptos "puras" como o BTC em geral não são valores mobiliários, mas um token que representa digitalmente um valor mobiliário é ([Mattos Filho](https://www.mattosfilho.com.br/unico/cvm-parecer-criptoativos/)). A Lei 14.478 e as Resoluções BCB 519 a 521 regulam prestadores que executam serviços em nome de terceiros, não publicadores de análise ([Planalto](https://planalto.gov.br/ccivil_03/_Ato2019-2022/2022/Lei/L14478.htm)). O guia de influenciadores do CONAR proíbe promessa de rentabilidade em publicidade de investimentos ([BMA](https://www.bmalaw.com.br/conteudo/compliance-investigacoes-e-direito-sancionador/bma-review/bma-review-86/bma-review-86-publicidade-digital-autorregulacao-de-publicidade-por-influenciadores-digitais-a-atuacao-de-anbima-e-conar/pdf)). A revisão das regras de influenciadores e analistas está na Agenda Regulatória 2026 da CVM ([Capital Aberto](https://capitalaberto.com.br/regulacao/2026/01/apos-regulatorio-intenso-em-2025-agenda-da-cvm-26-chama-atencao-sobre-influencers-e-fundos)); a pesquisa não confirmou que tenha sido editada.

**[Hipótese]** Para as cerca de 50 criptos, o produto atual fica na faixa de **menor risco**. Para os 10 tokenizados, a direção Alta/Baixa publicada de forma sistemática sobre um valor mobiliário específico pode ser lida como análise. Sinais, entradas e alertas de mudança de direção elevariam esse risco a **alto**. Não há precedente encontrado sobre se "gratuito + automatizado + sem analista humano" afasta o caráter profissional. Nenhuma regra encontrada isenta conteúdo algorítmico.

### As oito perguntas de posicionamento

**1. Em qual categoria de mercado o CryptoRadar deveria competir?** **[Recomendação]** Na de **"radar técnico auditável"**: um screener de *leitura* técnica, em PT-BR, para o investidor intermediário. Não é terminal de trading, agregador de dados de mercado, plataforma on-chain nem vendedor de sinais. Dentro do mapa da seção 2, isso o coloca na subcategoria "scanners/ratings técnicos", ao lado do termômetro técnico do TradingView, do resumo técnico do Investing.com e de screeners gratuitos de Binance como o Orion. **[Hipótese]** O público-alvo é quem já conhece RSI e médias móveis, acompanha as criptos mais líquidas e esbarra no limite de 2 indicadores por gráfico do plano gratuito do TradingView. Não é o iniciante absoluto nem o trader profissional, que já paga TradingView, CoinGlass e bots.

**2. Quais concorrentes devemos usar como referência?** **[Recomendação]** Use cada um como referência para uma coisa só:
- **TradingView Technical Ratings:** como referência de *transparência de método*. A fórmula é pública, mas não guarda histórico.
- **TradingView (heatmap/screener) e Finviz:** densidade de informação, troca de métrica sem perder o contexto e tabela ordenável.
- **CoinGecko:** limpeza visual e localização em pt-br. É o contraponto à poluição visual do CMC.
- **CoinGlass:** derivativos brutos gratuitos e bem apresentados. É a referência para o dia em que o fator de derivativos voltar a funcionar.
- **altFINS:** a referência de *ambição* de um scanner pago. Serve também como contraexemplo de "% de sucesso" autodeclarado.

**3. Quais concorrentes devemos evitar tentar copiar?** **[Recomendação]**
- **3Commas, Altrady e Cryptohopper (execução, bots e chaves de API):** mudam a natureza do produto e o risco. O vazamento de chaves da 3Commas em 2022 mostra o custo de confiança.
- **Glassnode e CryptoQuant (on-chain):** é um negócio de dados caro e de nicho.
- **Token Metrics, Intellectia e Tickeron (notas, sinais e "win rate" de IA):** a própria Token Metrics aposentou suas notas de IA em 2026.
- **Ganchos de IA do CMC** ("price prediction", chat com créditos).
- **Profundidade de ferramenta do TrendSpider** (backtest, ML Lab): exige outro público e outro preço.

Copiar qualquer um deles traz o produto para o terreno em que eles são mais fortes.

**4. Qual seria nossa principal vantagem competitiva?** **[Fato + Recomendação]** O **histórico imutável de cada leitura, com a configuração versionada por hash**. Um *trigger* no banco impede reescrever o passado, e cada análise registra a versão do motor que a produziu. Somado ao resumo determinístico em PT-BR e à cobertura declarada, isso permite algo que nenhum concorrente pesquisado oferece: mostrar *o que o radar disse, quando disse e como se comportou depois*. O algoritmo é copiável; o tempo de registro honesto, não.

**5. Qual funcionalidade poderia se tornar nossa assinatura?** **[Recomendação]** A **calibração pública do escore**, que é o diferencial 1 da seção 5. É uma página, atualizada com regularidade, que mostra como os ativos se comportaram depois de cada faixa de alinhamento, por estratégia e versão do motor, erros incluídos e sem projeção de retorno. Ela precisa de tempo de histórico e de revisão jurídica do texto, por causa do CDC e do CONAR. Até lá, a assinatura visível pode ser o **heatmap ativo × estratégia** com histórico consultável, que é mais rápido de construir.

**6. Como podemos entregar mais valor que o TradingView para nosso público específico?** **[Recomendação]** Não tentando ganhar em gráficos, indicadores ou alertas: nesses o TradingView é imbatível, inclusive em português. O valor está no que ele não faz:
- **Consolidar 11 fatores em 2 timeframes num só veredito.** No plano gratuito do TradingView, um gráfico mostra 2 indicadores; o Technical Ratings não traz volume, níveis nem derivativos e olha um timeframe por vez.
- **Explicar em português simples o porquê de cada leitura**, com os valores exatos usados.
- **Guardar o histórico de cada leitura**, o que o Technical Ratings não faz.
- **Declarar cobertura e status**, em vez de mostrar sempre uma resposta.
- **Fazer tudo isso de graça e sem cadastro**, para as 50 criptos de uma vez.

**[Hipótese]** O argumento ao usuário é: "o que você montaria em 50 gráficos e 2 timeframes, pronto, explicado e com memória".

**7. Como podemos atrair usuários que hoje utilizam várias ferramentas diferentes?** **[Recomendação]** Sendo a **primeira parada**, não a última:
- O CryptoRadar responde "onde olhar e por quê" em um minuto (regime de mercado, heatmap e radar de mudanças). Em cada ativo, oferece um link direto para o gráfico no TradingView e para os derivativos na CoinGlass, em vez de tentar substituí-los.
- Para distribuição, API pública e, mais tarde, um servidor MCP somente leitura, *embeds* com atribuição e conteúdo educativo em PT-BR, que traz busca orgânica.
- **[Hipótese]** Quem usa várias ferramentas não quer mais uma ferramenta completa. Quer reduzir o tempo de triagem. A integração por link custa pouco e respeita o fluxo atual do usuário.

**8. Qual seria a promessa comercial mais forte e defensável?** **[Recomendação]** Algo na linha de **"A leitura técnica das principais criptos, explicada em português e com histórico público. Sem sinais, sem cadastro, sem chaves."** É defensável porque cada parte pode ser verificada (metodologia, hash, histórico) e porque nenhuma promete resultado, o que também a mantém longe de promessa de rentabilidade (CONAR, CDC). A frase precisa de teste com usuários.

Três decisões acompanham essas respostas:
- **Oportunidade × informativo.** "Oportunidade" deve significar *configuração técnica*, não recomendação. Rankings só com rótulos neutros como "maior alinhamento" e "maior mudança em 7d". A rejeição de alertas de mudança de direção (proposta 0010) continua valendo.
- **Gratuidade.** Manter tudo grátis enquanto o histórico se acumula. Monetizar reforça a leitura de "caráter profissional" (Res. CVM 20), e links de corretora ligados ao escore devem ser evitados.
- **Nome.** **[Fato]** A Intellectia tem um recurso chamado "Crypto Radar" que vende sinais com alavancagem ([Intellectia](https://intellectia.ai/tutorial/how-to-trade-crypto-perpetuals-crypto-radar)). Também existem Edgen Radar, Token Radar, CoinRadar e um script "Setup Crypto Radar" no TradingView ([TradingView](https://br.tradingview.com/script/h0q0vk9E-Setup-Crypto-Radar)). **[Recomendação]** Verificar a marca no INPI e avaliar um qualificador ou nome próprio. O risco jurídico de marca não foi avaliado.

---

## 10. Conclusão executiva

| Bloco | Conteúdo |
|---|---|
| **5 maiores problemas** | (1) Comunicação que promete o que o código não tem: "IA integrada", "22 verificações" em todas as estratégias, derivativos. (2) O briefing pede sinais e alertas que os princípios proíbem e que elevariam o risco regulatório. (3) Os ativos tokenizados com direção Alta/Baixa são a maior exposição à Res. CVM 20. (4) O escore de confluência em si é commodity: TradingView, Investing e Orion o oferecem de graça. (5) O fator derivativos está desligado (HTTP 451) e o universo é pequeno, por isso a comparação item a item é perdida |
| **5 maiores diferenciais** | (1) Histórico imutável com configuração versionada por hash. (2) Calibração pública do escore, que ninguém faz (ainda a construir). (3) Resumo determinístico e reprodutível em PT-BR, contra IA opaca. (4) Estratégias pareadas por timeframe com cobertura declarada. (5) Grátis, sem cadastro, sem chaves de API |
| **5 primeiras funcionalidades** | (1) Correção da comunicação + selos de cobertura e "sem derivativos". (2) Tokenizados restritos a dados brutos até haver parecer. (3) Metodologia pública + exportação do histórico. (4) Heatmap ativo × estratégia com barra divergente. (5) Regime de mercado. Em seguida, o primeiro estudo de calibração assim que o histórico permitir |
| **3 oportunidades de posicionamento** | (1) "O termômetro técnico com histórico", contra os gauges sem memória do TradingView e do Investing. (2) "Explicado, não gerado": regras públicas contra IA que "pode errar" do CMC. (3) "Anti-sinal": uma marca de confiança num mercado saturado de vendedores de sinais e marcado pelo vazamento da 3Commas |
| **O que NÃO desenvolver** | Sinais de compra/venda; entrada, stop e alvo; alertas de mudança de direção; execução de ordens ou chaves de API; copytrade; padrões gráficos com "% de sucesso"; backtest de estratégias do usuário (há risco de *overfitting*, documentado em [arXiv 2209.05559](https://arxiv.org/pdf/2209.05559v4)); previsões de preço; personalização por perfil ou carteira (Res. CVM 19); chat de IA genérico; expansão para milhares de ativos; afiliação a exchange ligada ao escore |
| **Recomendação final** | Reposicionar de "identificador de oportunidades" para **radar técnico auditável**, e tratar os próximos 6 meses como construção de prova, não de recursos. |

A pesquisa muda a pergunta original. "Como tornar o CryptoRadar indispensável?" pressupõe que falta alguma funcionalidade. O que falta é **evidência acumulada**. O ativo que o produto já tem, o histórico imutável, perde valor a cada semana em que não é publicado, analisado e explicado, e ganha valor a cada semana em que é. Os concorrentes que tentaram monetizar "notas" de IA recuaram: a Token Metrics aposentou as suas em 2026 e foi para sinais pagos e comunidade. Isso deixa o espaço de "leitura neutra, explicável e com histórico" menos disputado do que parece. Esse espaço só é defensável se o CryptoRadar resistir à tentação que o próprio briefing expressa, a de virar mais um gerador de sinais. Sinais aproximariam o produto de concorrentes mais fortes e de mais risco regulatório, e abririam mão do único argumento que nenhum deles consegue copiar rapidamente: tempo de registro honesto.

A segunda implicação é operacional. Antes de qualquer nova funcionalidade, três ações baratas mudam mais o risco e a credibilidade do que todo o roteiro: corrigir a comunicação, restringir os tokenizados e ligar os derivativos. Todas as afirmações sobre concorrentes deste relatório vieram de trechos de busca, por causa do bloqueio de rede, e precisam ser revalidadas nas páginas ao vivo. A leitura regulatória precisa ser confirmada por advogado antes de virar decisão de produto.
