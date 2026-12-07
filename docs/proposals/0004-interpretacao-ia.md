# Proposta 0004 — Interpretação por IA (Fase 4)

- Status: **aguardando aprovação**
- Data: 2026-12-07
- Nada desta proposta foi instalado, configurado ou contratado. A IA é um serviço
  **pago por uso**: pela regra da Fase 1A, a decisão de gerar esse custo é sua.

## 1. O que a IA faz e o que não faz

A IA **traduz em linguagem simples** uma análise que o motor já calculou. Ela não
calcula, não decide e não acessa dados por conta própria.

- **Entrada:** só a análise gravada no histórico: estratégia, direção, score,
  cobertura, status, alertas e os fatores com os valores usados. Nada de dado de
  usuário.
- **Saída:** um texto curto em PT-BR, em formato fixo (resumo, pontos que sustentam
  a leitura, pontos contrários e limitações).
- **Nunca** altera score, direção ou cobertura. Esses continuam vindo do motor e
  aparecem separados do texto.
- **Nunca** recomenda compra ou venda, promete retorno ou fala em probabilidade.

## 2. Decisões que preciso que você aprove

| #   | Decisão                         | Recomendação                                                                                                              |
| --- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| G1  | Provedor e SDK                  | Anthropic (Claude) pelo SDK oficial `@anthropic-ai/sdk` 1.18.0, atrás de um adaptador que permite trocar de provedor (§3) |
| G2  | Modelo                          | **Escolha sua**, pela tabela de custos do §4. O padrão técnico é o Claude Opus 5.5; Sonnet 5.5 e Haiku 5.5 custam menos   |
| G3  | Quando gerar interpretação      | **Só quando a análise muda de forma relevante** (§5), não a cada análise                                                  |
| G4  | Ativação e teto de gasto        | Desligada por padrão. Só liga com chave configurada **e** teto mensal em dólares; ao atingir o teto, para sozinha (§6)    |
| G5  | Nova tabela `ai_interpretation` | Conforme §7 (migração local primeiro; Supabase só com nova autorização)                                                   |
| G6  | Apresentação                    | Seção "Leitura em linguagem simples (gerada por IA)" na página do ativo, com aviso; fora da lista do radar (§8)           |

## 3. Arquitetura (G1)

Novo pacote `packages/ai`:

```
packages/ai
  provider.ts      interface InterpretationProvider { interpret(input) → { output, usage, model } }
  anthropic.ts     implementação com @anthropic-ai/sdk (única que fala com a rede)
  fake.ts          provedor determinístico, só para testes
  prompt.ts        prompt versionado (PROMPT_VERSION); entra no hash de auditoria
  schema.ts        formato da saída (Zod), enviado como saída estruturada
  guard.ts         validação da saída (§9)
  budget.ts        teto de gasto mensal (§6)
```

- O worker chama `packages/ai` depois do ciclo de análise. A API e o frontend só
  **leem** o que foi gravado; nenhum dos dois fala com o provedor.
- Trocar de provedor é escrever outra implementação da interface. Nada fora de
  `packages/ai` muda.

### Dependência

| Pacote              | Versão | Licença    | Compatibilidade verificada (npm, 2026-12-07)                                                                                    |
| ------------------- | ------ | ---------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `@anthropic-ai/sdk` | 1.18.0 | Apache-2.0 | `latest` (a única outra dist-tag é `alpha`, que não uso). Peer `zod ^3.25 \|\| ^4`: o projeto usa 4.6.7. Sem restrição de Node. |

O SDK traz três dependências: `json-schema-to-ts`, `@opentelemetry/api` e
`standardwebhooks`.

Recursos do SDK que seriam usados:

- **Saída estruturada.** `messages.parse` com `zodOutputFormat`: a resposta já vem
  no formato do schema.
- **Cache de prompt.** As instruções fixas são cacheadas. A leitura em cache custa
  5% do preço de entrada no Opus 5.5 e no Sonnet 5.5.
- **Fallback de recusa.** No Opus 5.5 e no Sonnet 5.5, ativo por padrão o fallback
  do lado do servidor (`fallbacks: "default"`), recomendado pela documentação. Se
  o modelo recusar a requisição, outro modelo responde na mesma chamada.
- **Erros tipados e novas tentativas** do próprio SDK, por padrão duas.

## 4. Custos estimados (G2)

As estimativas consideram:

- cerca de **1.500 tokens fixos** de instruções, em cache;
- cerca de **1.500 tokens de dados** por análise;
- cerca de **800 tokens de saída**, incluindo o raciocínio interno do modelo.

São estimativas. Os valores reais serão medidos no teste do §10 e registrados em
cada linha da tabela (§7).

Preços da API da Anthropic, em dólares por milhão de tokens:

| Modelo            | Entrada | Leitura em cache | Saída | Custo por interpretação |
| ----------------- | ------- | ---------------- | ----- | ----------------------- |
| Claude Opus 5.5   | 4,00    | 0,20             | 20,00 | ~US$ 0,022              |
| Claude Sonnet 5.5 | 2,00    | 0,10             | 10,00 | ~US$ 0,011              |
| Claude Haiku 5.5  | 0,10    | —                | 0,50  | ~US$ 0,0007             |

Volume de análises com 50 ativos:

- Day: 1 por hora, 1.200 por dia.
- Swing: 1 a cada 4 h, 300 por dia.
- Position: 1 por dia, 50 por dia.
- Total: **cerca de 1.550 por dia**.

| Política (G3)                        | Interpretações/mês | Opus 5.5   | Sonnet 5.5 | Haiku 5.5 |
| ------------------------------------ | ------------------ | ---------- | ---------- | --------- |
| A cada análise                       | ~46.500            | ~US$ 1.040 | ~US$ 520   | ~US$ 33   |
| **Só em mudança relevante** (recom.) | ~12.000 (estimado) | ~US$ 270   | ~US$ 135   | ~US$ 8    |

- **Qualidade.** O Opus 5.5 é o modelo mais capaz dos três. O Haiku 5.5 é muito
  mais barato, mas pode errar mais em textos com regras rígidas. O guarda do §9
  barra os erros que detecta, e a taxa de rejeição de cada modelo seria medida no
  teste do §10.
- **Lote.** A API de lote custa 50% menos, mas pode levar até 24 h, embora
  geralmente termine em menos de 1 h. Serve para Swing e Position, não para Day.
  Fica como otimização posterior.
- **Volume incerto.** O volume da política recomendada depende do mercado. O teto
  do §6 limita o gasto de qualquer forma.

## 5. Quando gerar (G3)

Uma interpretação é gerada para a análise mais recente de um ativo e estratégia
quando ela é publicável (COMPLETE ou PARTIAL) **e** cumpre uma destas condições:

- é a primeira análise daquele ativo e estratégia; ou
- a direção mudou em relação à última interpretada; ou
- o score variou 10 pontos ou mais em relação à última interpretada; ou
- a última interpretação tem mais de 24 h.

Análises STALE ou com evidências insuficientes não são enviadas à IA. A página
mostra o motivo, como já faz hoje.

Alternativa descartada: **gerar quando alguém abre a página.** O custo passaria a
depender do tráfego público, e qualquer pessoa poderia gerar custo para você.

## 6. Ativação e teto de gasto (G4)

- `AI_ENABLED=false` é o padrão. Com a IA desligada, o site funciona exatamente
  como hoje.
- Para ligar, são necessárias três coisas: `AI_ENABLED=true`, a chave do provedor
  e `AI_MONTHLY_BUDGET_USD`, o teto mensal em dólares.
- **Teto no código.**
  - Cada chamada grava os tokens usados e o custo calculado pela tabela de preços
    do pacote.
  - Antes de cada chamada, o worker soma o gasto do mês. Se a próxima chamada
    puder ultrapassar o teto, ele para e grava o motivo.
  - O teto também aparece no heartbeat do worker.
- **Chave.**
  - Fica só como segredo no ambiente do servidor do worker, nunca no GitHub nem no
    chat.
  - Para testes nesta sessão, uso o formulário seguro de credenciais do ambiente.
    A chave fica guardada no proxy de rede e eu nunca vejo o valor.
- **Conta do provedor.** Criar a conta na Anthropic e colocar créditos é contratar
  um serviço, e só você faz isso. Recomendo definir também um limite de gasto no
  painel da Anthropic, se a sua conta oferecer.

## 7. Nova tabela `ai_interpretation` (G5)

| Coluna                                                           | Conteúdo                                                                    |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `id`                                                             | chave primária                                                              |
| `analysis_id`                                                    | FK para `analysis`; ON DELETE CASCADE, seguindo a retenção da análise       |
| `status`                                                         | `ACCEPTED`, `REJECTED` (barrada pelo guarda) ou `FAILED` (erro do provedor) |
| `provider`, `model`                                              | provedor e modelo que de fato responderam (inclui fallback)                 |
| `prompt_version`, `input_hash`                                   | versão do prompt e SHA-256 da entrada exata enviada                         |
| `output`                                                         | JSON validado (nulo se FAILED)                                              |
| `rejection_reason` / `error`                                     | por que foi barrada ou falhou                                               |
| `input_tokens`, `output_tokens`, `cache_read_tokens`, `cost_usd` | uso e custo calculado                                                       |
| `created_at`                                                     | quando foi gerada                                                           |

- **Auditoria.** A tabela é imutável, com o mesmo gatilho de `analysis`. As falhas
  e as rejeições também ficam gravadas.
- **Espaço no Supabase.** São cerca de 1,5 KB por linha. Com a política
  recomendada e a mesma retenção das análises, isso dá cerca de 50 MB no primeiro
  ano. **Isso agrava o problema de espaço do plano gratuito**, que já estava em
  80–90%. A decisão de espaço que está pendente precisa ser tomada antes de ligar
  a IA em produção.
- **Ordem de aplicação.** A migração é feita primeiro no banco local. No Supabase,
  só com autorização sua, como nas anteriores.

## 8. Apresentação (G6)

- A seção "Leitura em linguagem simples (gerada por IA)" fica na página do ativo,
  abaixo dos cartões das estratégias.
- Um aviso fixo acompanha o texto: "Texto gerado por IA a partir dos dados acima.
  Pode conter erros. Os valores oficiais são os do motor."
- Ao lado aparecem o modelo, o horário e a análise a que o texto se refere.
- Só aparece se a interpretação for `ACCEPTED` **e** se referir à análise exibida.
  Se a análise mudou e o texto ainda não foi refeito, a seção diz isso.
- O texto não aparece na lista do radar.

## 9. Validação da saída (guarda)

Toda resposta passa por estas verificações **antes** de ser publicada:

1. **Formato.** O schema Zod define resumo e listas, com tamanho máximo.
2. **Termos proibidos.** "compre", "venda" (como recomendação), "recomend",
   "garant", "probabilidade", "chance", "certeza", "alvo de preço",
   "lucro garantido", entre outros.
3. **Números inventados.** Todo número no texto precisa existir na entrada, com
   tolerância de arredondamento. Assim, a IA não inventa preços nem indicadores.
4. **Direção coerente.** O texto não pode contradizer a direção do motor.

Se qualquer verificação falhar, a interpretação é gravada como `REJECTED`, com o
motivo, e não é exibida. Não há uma segunda tentativa automática, para não
multiplicar o custo.

## 10. Após a aprovação

1. Instalar `@anthropic-ai/sdk` 1.18.0 e criar `packages/ai` com os provedores
   real e falso, o prompt, o schema, o guarda e o teto.
2. Migração `ai_interpretation`, só no banco local.
3. Job no worker; campo `interpretation` em `GET /v1/assets/:symbol`; seção na
   página do ativo.
4. Testes sem custo, só com o provedor falso: guarda, teto, política de geração e
   apresentação.
5. **Teste real (gera custo, depende da sua autorização à parte).**
   - Você cria a chave e eu peço que ela seja cadastrada pelo formulário seguro.
   - Rodo de 5 a 10 interpretações com dados reais de BTC e ETH, com teto de
     **US$ 1**.
   - Meço os tokens e o custo reais e a taxa de rejeição, e mostro os textos para
     você avaliar antes de qualquer ativação contínua.
6. Em produção, a IA continua desligada até a Fase 6, quando haverá servidor para
   o worker, e até a decisão de espaço do Supabase.
