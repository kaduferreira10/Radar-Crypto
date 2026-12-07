import { describe, expect, it } from 'vitest';
import { addDecimal, maxDecimal, mulDecimal, truncateScale } from './decimal-math.ts';

describe('decimal-math', () => {
  it('soma e multiplica sem erro de ponto flutuante', () => {
    expect(addDecimal('0.1', '0.2')).toBe('0.3');
    expect(addDecimal('10', '0.005')).toBe('10.005');
    expect(mulDecimal('0.1', '3')).toBe('0.3');
    expect(mulDecimal('61234.5', '0.002')).toBe('122.469');
    expect(mulDecimal('0', '5.5')).toBe('0');
  });
  it('max e truncamento de escala', () => {
    expect(maxDecimal('2', '10')).toBe('10');
    expect(maxDecimal('1.50', '1.5')).toBe('1.50');
    expect(truncateScale('1.123456789', 4)).toBe('1.1234');
    expect(truncateScale('2.5', 4)).toBe('2.5');
  });
  it('rejeita entradas inválidas', () => {
    expect(() => addDecimal('-1', '1')).toThrow(RangeError);
    expect(() => mulDecimal('1e3', '1')).toThrow(RangeError);
  });
});
