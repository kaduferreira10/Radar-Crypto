import { z } from 'zod';

/**
 * A Binance devolve preços e volumes como strings decimais. Mantemos esses
 * valores como string do início ao fim (até o NUMERIC do PostgreSQL) para não
 * perder precisão com ponto flutuante.
 */
const DECIMAL_RE = /^-?\d+(\.\d+)?$/;
const NON_NEGATIVE_DECIMAL_RE = /^\d+(\.\d+)?$/;

export const DecimalStringSchema = z.string().regex(DECIMAL_RE, 'decimal inválido');
export const NonNegativeDecimalSchema = z
  .string()
  .regex(NON_NEGATIVE_DECIMAL_RE, 'decimal não negativo inválido');

/** Timestamps em milissegundos (inteiros seguros e não negativos). */
export const EpochMsSchema = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);

function splitNonNegative(value: string): [string, string] {
  if (!NON_NEGATIVE_DECIMAL_RE.test(value)) {
    throw new RangeError('compareNonNegativeDecimals: valor não é decimal não negativo');
  }
  const [rawInt = '0', rawFrac = ''] = value.split('.');
  const intPart = rawInt.replace(/^0+(?=\d)/, '');
  const fracPart = rawFrac.replace(/0+$/, '');
  return [intPart, fracPart];
}

/**
 * Compara dois decimais não negativos representados como string, sem converter
 * para float. Retorna -1, 0 ou 1.
 */
export function compareNonNegativeDecimals(a: string, b: string): -1 | 0 | 1 {
  const [aInt, aFrac] = splitNonNegative(a);
  const [bInt, bFrac] = splitNonNegative(b);
  if (aInt.length !== bInt.length) return aInt.length < bInt.length ? -1 : 1;
  if (aInt !== bInt) return aInt < bInt ? -1 : 1;
  const width = Math.max(aFrac.length, bFrac.length);
  const aF = aFrac.padEnd(width, '0');
  const bF = bFrac.padEnd(width, '0');
  if (aF === bF) return 0;
  return aF < bF ? -1 : 1;
}
