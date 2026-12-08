import type { Prisma, PrismaClient } from '@cryptoradar/db';

export interface RunOutcome {
  itemsWritten: number;
  /** PARTIAL quando parte do trabalho falhou mas algo foi gravado. */
  partial?: boolean;
  details?: Prisma.InputJsonValue;
}

/**
 * Erro que leva detalhes estruturados (sem payload nem credenciais) para o
 * registro da execução, ex.: os motivos de uma seleção recusada.
 */
export class IngestionRunError extends Error {
  override name = 'IngestionRunError';
  constructor(
    message: string,
    readonly details: Prisma.InputJsonValue,
  ) {
    super(message);
  }
}

/**
 * Executa um job registrando-o em ingestion_run (auditoria). Erros são
 * registrados pelo nome da classe — nunca mensagem bruta, payload ou credenciais —
 * e repassados ao chamador.
 */
export async function withIngestionRun<T extends RunOutcome>(
  db: PrismaClient,
  job: string,
  fn: () => Promise<T>,
): Promise<T> {
  const run = await db.ingestionRun.create({ data: { job }, select: { id: true } });
  try {
    const outcome = await fn();
    await db.ingestionRun.update({
      where: { id: run.id },
      data: {
        status: outcome.partial ? 'PARTIAL' : 'SUCCEEDED',
        finishedAt: new Date(),
        itemsWritten: outcome.itemsWritten,
        ...(outcome.details === undefined ? {} : { details: outcome.details }),
      },
    });
    return outcome;
  } catch (error) {
    await db.ingestionRun.update({
      where: { id: run.id },
      data: {
        status: 'FAILED',
        finishedAt: new Date(),
        errorCode: (error instanceof Error ? error.name : 'UnknownError').slice(0, 80),
        ...(error instanceof IngestionRunError ? { details: error.details } : {}),
      },
    });
    throw error;
  }
}
