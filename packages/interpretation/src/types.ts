import type { Direction, Strategy } from '@cryptoradar/core';
import type { AnalysisStatus } from '@cryptoradar/engine';

/**
 * Contrato comum a QUALQUER intérprete (regras hoje, IA no futuro — proposta 0004).
 * A entrada é só o que o motor já calculou e gravou; o intérprete nunca busca dados.
 */
export interface InterpretationInput {
  strategy: Strategy;
  status: AnalysisStatus;
  direction: Direction | null;
  score: number | null;
  coverage: number | null;
  flags: readonly string[];
  /** Fatores como gravados pelo motor (id, timeframe, sinal −1…+1 ou null, valores). */
  factors: readonly {
    id: string;
    tf: string;
    signal: number | null;
    values: Readonly<Record<string, number | null>>;
  }[];
}

export interface InterpretationOutput {
  /** Uma ou duas frases. */
  summary: string;
  /** Evidências na direção do score. */
  supporting: string[];
  /** Evidências contra a direção do score. */
  opposing: string[];
  /** Fatores com dados que não pontuaram para nenhum lado. */
  neutral: string[];
  /** Dados ausentes, alertas e ressalvas. */
  limitations: string[];
}

export interface Interpreter {
  /** "regras" (gratuito, sem IA) ou o identificador do provedor de IA. */
  readonly kind: 'rules' | 'ai';
  /** Versão das regras ou do prompt: entra na auditoria. */
  readonly version: string;
  interpret(input: InterpretationInput): Promise<InterpretationOutput>;
}
