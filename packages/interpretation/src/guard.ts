import type { InterpretationOutput } from './types.ts';

/**
 * Termos proibidos em qualquer texto exibido (regra de produto: informativo,
 * sem recomendação, sem promessa, sem probabilidade). Vale para as regras e,
 * no futuro, para a IA.
 */
const FORBIDDEN =
  /\b(compre|comprar|venda|vender|recomend\w*|garant\w*|probabilidade\w*|chances?|certeza|lucro certo|alvo de pre[cç]o|sinal de (compra|venda))\b/i;

export function findForbiddenTerm(output: InterpretationOutput): string | null {
  for (const text of [
    output.summary,
    ...output.supporting,
    ...output.opposing,
    ...output.neutral,
    ...output.limitations,
  ]) {
    const match = FORBIDDEN.exec(text);
    if (match) return match[0];
  }
  return null;
}
