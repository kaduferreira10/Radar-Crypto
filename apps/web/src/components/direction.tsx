import type { Direction } from '@cryptoradar/core';
import type * as React from 'react';
import { ArrowDownRight, ArrowRight, ArrowUpRight } from 'lucide-react';
import type { AnalysisStatus } from '../lib/api.ts';
import { DIRECTION_LABEL, STATUS_LABEL } from '../lib/format.ts';
import { cn } from '../lib/utils.ts';

const STYLE: Record<Direction, { className: string; Icon: typeof ArrowRight }> = {
  BULLISH: { className: 'text-bullish', Icon: ArrowUpRight },
  BEARISH: { className: 'text-bearish', Icon: ArrowDownRight },
  NEUTRAL: { className: 'text-neutral', Icon: ArrowRight },
};

/**
 * Direção em TEXTO + cor + ícone (a cor nunca é o único indicador). Sem direção,
 * mostra o motivo (dados desatualizados ou evidências insuficientes).
 */
export function DirectionLabel({
  direction,
  status,
  className,
  children,
}: {
  direction: Direction | null;
  status: AnalysisStatus;
  className?: string;
  /** Texto no lugar do rótulo padrão (a seta e a cor continuam). */
  children?: React.ReactNode;
}) {
  if (!direction) {
    return (
      <span className={cn('text-sm text-warning', className)}>
        Sem direção: {STATUS_LABEL[status]}
      </span>
    );
  }
  const { className: color, Icon } = STYLE[direction];
  return (
    <span className={cn('inline-flex items-center gap-1 font-medium', color, className)}>
      <Icon aria-hidden className="size-4" />
      {children ?? DIRECTION_LABEL[direction]}
    </span>
  );
}

/**
 * Alinhamento como barra DIVERGENTE a partir do zero: para a direita quando as
 * evidências apontam alta, para a esquerda quando apontam baixa. O comprimento
 * é |score| (0–100). Não é percentual nem probabilidade.
 */
export function StrengthBar({
  strength,
  direction,
  score,
  className,
}: {
  strength: number | null;
  direction: Direction | null;
  /** Score com sinal (−100 a +100); sem ele, o lado vem da direção. */
  score?: number | null;
  className?: string;
}) {
  if (strength === null) return <span className="text-muted-foreground">—</span>;
  const negative = score != null ? score < 0 : direction === 'BEARISH';
  const color =
    direction === 'BULLISH'
      ? 'bg-bullish-fill'
      : direction === 'BEARISH'
        ? 'bg-bearish-fill'
        : 'bg-neutral-fill';
  const half = Math.min(50, strength / 2);
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <div
        role="meter"
        aria-label="Força do alinhamento"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={strength}
        aria-valuetext={`${strength} de 100${negative ? ', lado de baixa' : direction === 'BULLISH' ? ', lado de alta' : ''}`}
        className="relative h-1.5 w-20 overflow-hidden rounded-full bg-secondary sm:w-24"
      >
        <span aria-hidden className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-border" />
        <div
          className={cn(
            'absolute inset-y-0',
            color,
            negative ? 'rounded-l-full' : 'rounded-r-full',
          )}
          style={
            negative ? { right: '50%', width: `${half}%` } : { left: '50%', width: `${half}%` }
          }
        />
      </div>
      <span className="text-sm font-medium tabular-nums">{strength}/100</span>
    </div>
  );
}
