import { formatLocal, formatUtc } from '../lib/format.ts';

/** Horário em UTC, com o horário local abaixo (indicados explicitamente). */
export function DualTime({ iso, prefix }: { iso: string; prefix?: string }) {
  return (
    <time dateTime={iso} className="flex flex-col leading-tight whitespace-nowrap">
      <span className="tabular-nums">
        {prefix ? `${prefix} ` : ''}
        {formatUtc(iso)}
      </span>
      <span className="text-xs text-muted-foreground tabular-nums">{formatLocal(iso)}</span>
    </time>
  );
}
