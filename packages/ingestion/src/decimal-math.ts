/**
 * Aritmética exata para decimais não negativos em string (sem float), usada
 * para agregar liquidações. Ex.: mulDecimal('0.1', '3') === '0.3'.
 */
const NON_NEGATIVE = /^\d+(\.\d+)?$/;

function parse(value: string): { units: bigint; scale: number } {
  if (!NON_NEGATIVE.test(value)) throw new RangeError('decimal não negativo inválido');
  const [int = '0', frac = ''] = value.split('.');
  return { units: BigInt(int + frac), scale: frac.length };
}

function format(units: bigint, scale: number): string {
  const digits = units.toString().padStart(scale + 1, '0');
  if (scale === 0) return digits;
  const int = digits.slice(0, digits.length - scale);
  const frac = digits.slice(digits.length - scale).replace(/0+$/, '');
  return frac ? `${int}.${frac}` : int;
}

function align(a: string, b: string): [bigint, bigint, number] {
  const pa = parse(a);
  const pb = parse(b);
  const scale = Math.max(pa.scale, pb.scale);
  return [
    pa.units * 10n ** BigInt(scale - pa.scale),
    pb.units * 10n ** BigInt(scale - pb.scale),
    scale,
  ];
}

export function addDecimal(a: string, b: string): string {
  const [x, y, scale] = align(a, b);
  return format(x + y, scale);
}

export function mulDecimal(a: string, b: string): string {
  const pa = parse(a);
  const pb = parse(b);
  return format(pa.units * pb.units, pa.scale + pb.scale);
}

export function maxDecimal(a: string, b: string): string {
  const [x, y] = align(a, b);
  return x >= y ? a : b;
}

/**
 * Limita a escala a `scale` casas (truncando). O banco usa NUMERIC(38,18);
 * produtos de dois decimais podem passar de 18 casas.
 */
export function truncateScale(value: string, scale: number): string {
  const p = parse(value);
  if (p.scale <= scale) return format(p.units, p.scale);
  return format(p.units / 10n ** BigInt(p.scale - scale), scale);
}
