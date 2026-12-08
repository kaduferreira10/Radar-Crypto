import { UNIVERSE_RULES, type UniverseRulesSummary } from '@cryptoradar/core';
import { z } from 'zod';
import { DisclaimerNotice, useMeta } from '../components/notices.tsx';
import { ErrorState, LoadingState, PageHeader } from '../components/page.tsx';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card.tsx';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table.tsx';
import { CATEGORY_LABEL, FACTOR_INFO } from '../lib/factors.ts';
import { formatLocal, formatUtc, HORIZON_LABEL, STRATEGY_LABEL } from '../lib/format.ts';

/**
 * Tudo o que é número nesta página (pesos, limiares, timeframes) vem de /v1/meta,
 * isto é, da configuração registrada do motor. Se o formato não for o esperado,
 * a página mostra a configuração bruta em vez de inventar valores.
 */
const ConfigSchema = z.object({
  timeframeWeights: z.object({ principal: z.number(), trigger: z.number() }),
  categories: z.record(z.string(), z.object({ weight: z.number(), factors: z.array(z.string()) })),
  derivativesIntervals: z.array(z.string()),
  thresholds: z.object({
    direction: z.number(),
    minCoverage: z.number(),
    rsi: z.object({
      bullishFrom: z.number(),
      bearishTo: z.number(),
      overbought: z.number(),
      oversold: z.number(),
    }),
    relativeVolume: z.number(),
    levelRoom: z.object({ bullish: z.number(), bearish: z.number() }),
    oiChange24h: z.number(),
  }),
  candlesPerTimeframe: z.number(),
});

const num = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 4 });

export function MethodologyPage() {
  const meta = useMeta();
  if (meta.isPending) return <LoadingState label="Carregando metodologia…" />;
  if (meta.isError) {
    return (
      <ErrorState onRetry={() => void meta.refetch()}>
        Não foi possível carregar a metodologia ({meta.error.message}).
      </ErrorState>
    );
  }
  const { engine, strategies, disclaimer } = meta.data;
  const config = ConfigSchema.safeParse(engine.config);

  return (
    <article className="mx-auto flex w-full max-w-3xl flex-col gap-4 sm:gap-5">
      <PageHeader
        title="Metodologia"
        description="Como o radar chega a cada leitura: fatores, pesos, limiares e versões. Tudo o que aparece aqui vem da configuração registrada do motor."
      />
      <DisclaimerNotice text={disclaimer} />

      <Card>
        <CardHeader>
          <CardTitle>O que o score é e o que não é</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 text-sm">
          <p>
            O score de confluência vai de −100 a +100 e mede{' '}
            <strong>quanto as evidências técnicas apontam na mesma direção</strong>. No radar ele
            aparece como “Alinhamento N/100” junto da direção (Alta, Baixa ou Neutro).
          </p>
          <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
            <li>Não é probabilidade de alta, de queda ou de lucro.</li>
            <li>Não é recomendação de compra ou de venda, nem promessa de retorno.</li>
            <li>
              Um alinhamento alto pode coexistir com uma queda logo em seguida: o mercado pode
              contrariar qualquer leitura técnica.
            </li>
            <li>
              Toda análise fica registrada no histórico, inclusive as que falharam ou ficaram sem
              direção.
            </li>
          </ul>
        </CardContent>
      </Card>

      {config.success ? (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Como o score é calculado</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-sm">
              <ol className="list-decimal space-y-1 pl-5">
                <li>
                  Cada estratégia analisa dois timeframes: o principal (peso{' '}
                  {num(config.data.timeframeWeights.principal)}) e o de gatilho (peso{' '}
                  {num(config.data.timeframeWeights.trigger)}), com até{' '}
                  {config.data.candlesPerTimeframe} candles fechados cada.
                </li>
                <li>
                  Em cada timeframe, cada fator dá um sinal de −1 a +1. O peso de cada categoria é
                  dividido igualmente entre os seus fatores.
                </li>
                <li>
                  Em cada timeframe: soma ponderada dos sinais ÷ soma dos pesos dos fatores
                  disponíveis. Score = 100 × ({num(config.data.timeframeWeights.principal)} ×
                  principal + {num(config.data.timeframeWeights.trigger)} × gatilho), arredondado.
                </li>
                <li>
                  <strong>Cobertura</strong> = parte do peso total cujos fatores tinham dados.
                  Abaixo de {config.data.thresholds.minCoverage}% não há direção (“evidências
                  insuficientes”).
                </li>
                <li>
                  Direção: Alta com score ≥ {config.data.thresholds.direction}, Baixa com score ≤ −
                  {config.data.thresholds.direction}; entre os dois, Neutro. Dados desatualizados
                  também ficam sem direção.
                </li>
              </ol>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Estratégias</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Estratégia</TableHead>
                    <TableHead>Horizonte</TableHead>
                    <TableHead>Principal</TableHead>
                    <TableHead>Gatilho</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {strategies.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium">{STRATEGY_LABEL[s.id]}</TableCell>
                      <TableCell>{HORIZON_LABEL[s.horizon]}</TableCell>
                      <TableCell>{s.principal}</TableCell>
                      <TableCell>{s.trigger}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Categorias, pesos e fatores</CardTitle>
              <p className="text-xs text-muted-foreground">
                Derivativos são um peso extra, só nos timeframes{' '}
                {config.data.derivativesIntervals.join(', ')} e quando há dados do perpétuo.
              </p>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Categoria</TableHead>
                    <TableHead className="text-right">Peso</TableHead>
                    <TableHead>Fatores</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {Object.entries(config.data.categories).map(([id, cat]) => (
                    <TableRow key={id}>
                      <TableCell className="font-medium">
                        {CATEGORY_LABEL[id as keyof typeof CATEGORY_LABEL] ?? id}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{num(cat.weight)}</TableCell>
                      <TableCell>
                        <ul className="space-y-1">
                          {cat.factors.map((f) => (
                            <li key={f}>
                              <span>{FACTOR_INFO[f]?.label ?? f}</span>
                              {FACTOR_INFO[f] && (
                                <span className="text-xs text-muted-foreground">
                                  {' '}
                                  — {FACTOR_INFO[f].description}
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Configuração do motor</CardTitle>
          </CardHeader>
          <CardContent>
            <pre className="overflow-x-auto text-xs">{JSON.stringify(engine.config, null, 2)}</pre>
          </CardContent>
        </Card>
      )}

      <UniverseRulesCard />

      <Card>
        <CardHeader>
          <CardTitle>Versão e rastreabilidade</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-1 text-sm">
          <p>
            Motor <strong>v{engine.version}</strong>
          </p>
          <p className="break-all text-xs text-muted-foreground">
            Hash da configuração (SHA-256): {engine.configHash ?? 'não registrado'}
          </p>
          {engine.registeredAt && (
            <p className="text-xs text-muted-foreground">
              Registrada em {formatUtc(engine.registeredAt)} · {formatLocal(engine.registeredAt)}
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            Qualquer mudança de peso ou limiar gera uma nova versão; cada análise guarda a versão
            que a produziu.
          </p>
        </CardContent>
      </Card>
    </article>
  );
}

const usdMi = (n: number) =>
  `US$ ${(n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`;

function RulesList({ rules, unit }: { rules: UniverseRulesSummary; unit: string }) {
  return (
    <ul className="list-disc space-y-1 pl-5">
      <li>
        Até <strong>{rules.targetSize}</strong> {unit}, pelo volume diário mediano dos últimos{' '}
        {rules.volumeWindowDays} dias no Spot da Binance.
      </li>
      <li>
        Mínimos: volume mediano de {usdMi(rules.minMedianQuoteVolumeUsd)} por dia,{' '}
        {rules.minMedianTrades.toLocaleString('pt-BR')} negócios por dia e {rules.minHistoryDays}{' '}
        dias de histórico.
      </li>
      <li>
        Quem já está só sai se cair abaixo da {rules.retainUntilRank}ª posição (evita entra e sai
        toda semana).
      </li>
      {rules.corporateEvent && (
        <li>
          Um dia com preço mais de {Math.round(rules.corporateEvent.maxJump * 100)}% longe do
          fechamento anterior (típico de desdobramento de ações, que a Binance não ajusta no
          histórico) tira o ativo por {rules.corporateEvent.lookbackDays} dias, para não distorcer
          os indicadores.
        </li>
      )}
      <li className="text-muted-foreground">Critérios v{rules.version}.</li>
    </ul>
  );
}

/** Regras de seleção (docs/universe.md). Números conferidos por teste com os critérios reais. */
function UniverseRulesCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Quais ativos entram no radar</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        <p>
          A lista é escolhida só com dados públicos do Spot da Binance e atualizada toda
          segunda-feira às 00:30 UTC. Cada escolha fica registrada com a versão dos critérios e o
          motivo de cada exclusão. Ninguém entra por indicação.
        </p>
        <div className="flex flex-col gap-2">
          <h3 className="font-medium">Criptomoedas</h3>
          <RulesList rules={UNIVERSE_RULES.CRYPTO} unit="moedas" />
          <p className="text-xs text-muted-foreground">
            Ficam de fora stablecoins, moedas fiduciárias, ouro tokenizado, versões embrulhadas de
            outra moeda, tokens alavancados e ações tokenizadas.
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <h3 className="font-medium">Ações tokenizadas</h3>
          <RulesList rules={UNIVERSE_RULES.TOKENIZED_STOCK} unit="ações ou ETFs" />
          <p className="text-xs text-muted-foreground">
            Só entram as da lista conferida, com fonte de cada listagem. ETFs alavancados ou
            inversos ficam de fora. Seção separada: nunca entram no ranking das criptomoedas.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
