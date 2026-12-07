import type { Direction } from '@cryptoradar/core';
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
}: {
  direction: Direction | null;
  status: AnalysisStatus;
  className?: string;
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
      {DIRECTION_LABEL[direction]}
    </span>
  );
}

/** Barra de força do alinhamento (|score|, 0–100). Não é percentual nem probabilidade. */
export function StrengthBar({
  strength,
  direction,
}: {
  strength: number | null;
  direction: Direction | null;
}) {
  if (strength === null) return <span className="text-muted-foreground">—</span>;
  const color =
    direction === 'BULLISH' ? 'bg-bullish' : direction === 'BEARISH' ? 'bg-bearish' : 'bg-neutral';
  return (
    <div className="flex items-center gap-2">
      <div
        role="meter"
        aria-label="Força do alinhamento"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={strength}
        aria-valuetext={`${strength} de 100`}
        className="h-2 w-20 overflow-hidden rounded-full bg-muted"
      >
        <div className={cn('h-full rounded-full', color)} style={{ width: `${strength}%` }} />
      </div>
      <span className="tabular-nums">{strength}/100</span>
    </div>
  );
}
