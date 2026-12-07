import type { Summary } from '../lib/api.ts';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card.tsx';

/**
 * Resumo em linguagem simples. Com `kind: 'rules'` o texto é montado por regras
 * fixas a partir da própria análise (gratuito, sem IA); o rótulo diz isso.
 */
export function SummaryCard({ summary }: { summary: Summary }) {
  const isAi = summary.kind === 'ai';
  const sections = [
    ['A favor', summary.supporting],
    ['Contra', summary.opposing],
    ['Neutros', summary.neutral],
    ['Limitações e alertas', summary.limitations],
  ] as const;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Resumo em linguagem simples</CardTitle>
        <p className="text-xs text-muted-foreground">
          {isAi
            ? 'Texto gerado por IA a partir dos dados da análise. Pode conter erros; os valores oficiais são os do motor.'
            : `Resumo automático montado por regras fixas a partir dos dados da análise (sem IA) · regras v${summary.version}.`}
        </p>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        <p className="text-base">{summary.summary}</p>
        {sections.map(([title, items]) =>
          items.length === 0 ? null : (
            <section key={title} aria-label={title}>
              <h4 className="mb-1 text-xs font-semibold text-muted-foreground">{title}</h4>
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
