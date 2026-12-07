import { z } from 'zod';

/**
 * Configurações editáveis no painel. Cada chave tem um schema; o valor gravado
 * em app_setting é sempre validado na leitura e na escrita.
 */

/** Modelos citados na proposta 0004 (custo estimado por interpretação, em US$). */
export const AI_MODELS = [
  { id: 'claude-haiku-5-5', label: 'Haiku (mais barato)', costPerInterpretationUsd: 0.0007 },
  { id: 'claude-sonnet-5-5', label: 'Sonnet (equilíbrio)', costPerInterpretationUsd: 0.011 },
  { id: 'claude-opus-5-5', label: 'Opus (mais caro)', costPerInterpretationUsd: 0.022 },
] as const;

const AiModelId = z.enum(AI_MODELS.map((m) => m.id) as [string, ...string[]]);

export const InterpretationSettingSchema = z
  .object({
    /** `rules`: resumo gratuito por regras. `ai`: só quando a IA estiver disponível. */
    mode: z.enum(['rules', 'ai']),
    /** Preferências guardadas para quando a IA for liberada. */
    aiModel: AiModelId,
    /** Teto de gasto mensal com IA, em dólares. */
    aiMonthlyBudgetUsd: z.number().int().min(0).max(1000),
    /** Quais análises usariam IA: só as com direção ou todas. */
    aiPolicy: z.enum(['directional_only', 'all']),
  })
  .strict();
export type InterpretationSetting = z.infer<typeof InterpretationSettingSchema>;

export const SETTINGS = {
  interpretation: {
    schema: InterpretationSettingSchema,
    defaults: {
      mode: 'rules',
      aiModel: 'claude-haiku-5-5',
      aiMonthlyBudgetUsd: 10,
      aiPolicy: 'directional_only',
    } satisfies InterpretationSetting,
  },
} as const;

export type SettingKey = keyof typeof SETTINGS;
export const SettingKeySchema = z.enum(Object.keys(SETTINGS) as [SettingKey, ...SettingKey[]]);

/**
 * Por que a IA ainda não pode ser ligada. Lista vazia = disponível.
 * Hoje nenhum provedor de IA está implementado (proposta 0004 não aprovada).
 */
export function aiUnavailableReasons(input: { keyConfigured: boolean }): string[] {
  const reasons = ['A proposta 0004 (IA paga) ainda não foi aprovada.'];
  if (!input.keyConfigured) reasons.push('A chave da IA não está configurada no servidor.');
  return reasons;
}
