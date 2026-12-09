import { ChevronDown } from 'lucide-react';
import type { Summary } from '../lib/api.ts';
import { useIsMobile } from '../lib/use-mobile.ts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card.tsx';

/**
 * Resumo em linguagem simples. Com `kind: 'rules'` o texto é montado por regras
 * fixas a partir da própria análise (gratuito, sem IA); o rótulo diz isso.
 */
export function SummaryCard({ summary }: { summary: Summary }) {
  const isAi = summary.kind === 'ai';
  const mobile = useIsMobile();
  const sections = [
    ['A favor da leitura', summary.supporting],
    ['Contra a leitura', summary.opposing],
    ['Neutros', summary.neutral],
    ['Limitações e alertas', summary.limitations],
  ] as const;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Resumo em linguagem simples</CardTitle>
        <CardDescription>
          {isAi
            ? 'Texto gerado por IA a partir dos dados da análise. Pode conter erros; os valores oficiais são os do motor.'
            : `Resumo automático montado por regras fixas a partir dos dados da análise (sem IA) · regras v${summary.version}.`}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        <p className="text-base leading-relaxed">{summary.summary}</p>
        {/* Celular: listas recolhidas (o texto principal fica sempre visível). */}
        {mobile && (
          <div className="flex flex-col divide-y rounded-lg border">
            {sections.map(([title, items]) =>
              items.length === 0 ? null : (
                <details key={title} aria-label={title} className="group px-3">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 py-2.5 font-medium select-none [&::-webkit-details-marker]:hidden">
                    <span>
                      {title}{' '}
                      <span className="font-normal text-muted-foreground">({items.length})</span>
                    </span>
                    <ChevronDown
                      aria-hidden
                      className="size-4 text-muted-foreground transition-transform group-open:rotate-180"
                    />
                  </summary>
                  <ul className="list-disc space-y-1 pb-3 pl-5">
                    {items.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </details>
              ),
            )}
          </div>
        )}
        {!mobile &&
          sections.map(([title, items]) =>
            items.length === 0 ? null : (
              <section key={title} aria-label={title}>
                <h4 className="mb-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {title}
                </h4>
                <ul className="list-disc space-y-1 pl-5">
                  {items.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </section>
            ),
          )}
      </CardContent>
    </Card>
  );
}
