/**
 * Convenções de todo o pacote:
 * - Entradas são séries em ordem cronológica (mais antigo primeiro), float64.
 * - Saídas têm o MESMO comprimento da entrada; posições sem histórico
 *   suficiente (aquecimento) são `null`. Nunca estimamos valores faltantes.
 * - Funções puras e determinísticas: mesma entrada ⇒ mesma saída.
 */
export type Series = readonly number[];
export type MaybeSeries = (number | null)[];

export function assertFinite(values: Series, name = 'série'): void {
  for (let i = 0; i < values.length; i++) {
    if (!Number.isFinite(values[i]))
      throw new RangeError(`${name}: valor não finito na posição ${i}`);
  }
}

export function assertPeriod(period: number): void {
  if (!Number.isInteger(period) || period < 1)
    throw new RangeError('período deve ser inteiro >= 1');
}

/** Último valor não nulo (ou null). */
export function last(series: readonly (number | null)[]): number | null {
  for (let i = series.length - 1; i >= 0; i--) {
    const v = series[i];
    if (v !== null && v !== undefined) return v;
  }
  return null;
}
