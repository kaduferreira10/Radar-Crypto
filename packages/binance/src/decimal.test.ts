import { describe, expect, it } from 'vitest';
import {
  compareNonNegativeDecimals,
  DecimalStringSchema,
  NonNegativeDecimalSchema,
} from './decimal.ts';

describe('decimais em string', () => {
  it('compara sem converter para float', () => {
    expect(compareNonNegativeDecimals('0.1', '0.10')).toBe(0);
    expect(compareNonNegativeDecimals('010.5', '10.50')).toBe(0);
    expect(compareNonNegativeDecimals('9.99', '10')).toBe(-1);
    expect(compareNonNegativeDecimals('100', '99.999999999')).toBe(1);
    // Diferença além da precisão de um double.
    expect(compareNonNegativeDecimals('0.30000000000000000001', '0.3')).toBe(1);
  });

  it('rejeita formatos inválidos', () => {
    expect(() => compareNonNegativeDecimals('-1', '1')).toThrow(RangeError);
    expect(NonNegativeDecimalSchema.safeParse('1e5').success).toBe(false);
    expect(NonNegativeDecimalSchema.safeParse('-0.1').success).toBe(false);
    expect(NonNegativeDecimalSchema.safeParse('').success).toBe(false);
    expect(DecimalStringSchema.safeParse('-0.00010000').success).toBe(true);
    expect(DecimalStringSchema.safeParse('NaN').success).toBe(false);
  });
});
