import { CircleCheck, Clock, DatabaseZap, Layers, TriangleAlert } from 'lucide-react';
import type * as React from 'react';
import type { AnalysisStatus } from '../lib/api.ts';
import { formatUtc, STATUS_LABEL } from '../lib/format.ts';
import { cn } from '../lib/utils.ts';
import { Badge } from './ui/badge.tsx';

/**
 * Selos persistentes de honestidade: cobertura, status, verificações com dado e
 * ausência de derivativos. São a forma mais barata de mostrar o que a leitura
 * tem e o que lhe falta.
 */
export function TrustBadges({
  coverage,
  status,
  flags,
  checks,
  asOf,
  className,
}: {
  coverage: number | null;
  status: AnalysisStatus;
  flags: readonly string[];
  /** Verificações com dado / total (fatores × timeframes). */
  checks?: { withData: number; total: number } | null;
  asOf?: string;
  className?: string;
}) {
  const noDerivatives = flags.includes('sem_derivativos');
  return (
    <ul aria-label="Selos da análise" className={cn('flex flex-wrap gap-1.5', className)}>
      <Seal
        icon={<Layers aria-hidden className="size-3" />}
        title="Parte do peso dos fatores que tinha dados"
        variant={coverage !== null && coverage < 60 ? 'warning' : 'outline'}
      >
        Cobertura {coverage === null ? '—' : `${coverage}%`}
      </Seal>
      {checks && (
        <Seal
          icon={<CircleCheck aria-hidden className="size-3" />}
          title="Verificações (fatores × timeframes) que tinham dados"
        >
          {checks.withData} de {checks.total} verificações com dados
        </Seal>
      )}
      <Seal
        icon={
          status === 'COMPLETE' ? (
            <CircleCheck aria-hidden className="size-3" />
          ) : (
            <TriangleAlert aria-hidden className="size-3" />
          )
        }
        variant={status === 'COMPLETE' ? 'outline' : 'warning'}
      >
        {STATUS_LABEL[status]}
      </Seal>
      {noDerivatives && (
        <Seal
          icon={<DatabaseZap aria-hidden className="size-3" />}
          variant="warning"
          title="Open interest e funding não entraram nesta análise"
        >
          Sem derivativos
        </Seal>
      )}
      {asOf && (
        <Seal icon={<Clock aria-hidden className="size-3" />}>Dados de {formatUtc(asOf)}</Seal>
      )}
    </ul>
  );
}

function Seal({
  children,
  icon,
  title,
  variant = 'outline',
}: {
  children: React.ReactNode;
  icon: React.ReactNode;
  title?: string;
  variant?: 'outline' | 'warning';
}) {
  return (
    <li>
      <Badge variant={variant} title={title}>
        {icon}
        {children}
      </Badge>
    </li>
  );
}
