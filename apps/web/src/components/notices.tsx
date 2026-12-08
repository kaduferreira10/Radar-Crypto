import { useQuery } from '@tanstack/react-query';
import { Info, TriangleAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, SNAPSHOT_MODE } from '../lib/api.ts';
import { formatLocal, formatUtc, isWorkerStale } from '../lib/format.ts';

/** Aviso informativo, visível sem rolar a página (regra F4). */
export function DisclaimerNotice({ text }: { text: string }) {
  return (
    <aside
      aria-label="Aviso informativo"
      className="flex gap-2.5 rounded-xl border bg-card px-3.5 py-3 text-xs leading-relaxed text-muted-foreground shadow-xs"
    >
      <Info aria-hidden className="mt-px size-4 shrink-0 text-primary" />
      <p>{text}</p>
    </aside>
  );
}

export function useMeta() {
  return useQuery({
    queryKey: ['meta'],
    queryFn: ({ signal }) => api.meta(signal),
    refetchInterval: 60_000,
  });
}

/** Faixa no topo quando o último heartbeat do worker tem mais de 5 minutos. */
export function WorkerStaleBanner() {
  if (SNAPSHOT_MODE) return <SnapshotBanner />;
  return <LiveWorkerBanner />;
}

/** Modo demonstração: deixa claro que os dados são uma foto e não se atualizam. */
function SnapshotBanner() {
  const info = useQuery({
    queryKey: ['snapshot-info'],
    queryFn: ({ signal }) => api.snapshotInfo(signal),
  });
  return (
    <div
      role="status"
      className="border-b border-primary/15 bg-accent px-4 py-2 text-center text-xs text-accent-foreground sm:text-sm"
    >
      <span className="sm:hidden">
        Demonstração: foto de dados reais
        {info.data ? ` de ${formatUtc(info.data.takenAt)}` : ''}. Não se atualiza.
      </span>
      <span className="hidden sm:inline">
        Demonstração: foto de dados reais da Binance Spot
        {info.data
          ? ` tirada em ${formatUtc(info.data.takenAt)} · ${formatLocal(info.data.takenAt)} · ${info.data.symbols} ativos`
          : ''}
        . Não se atualiza e não inclui derivativos.
      </span>
    </div>
  );
}

function LiveWorkerBanner() {
  const meta = useMeta();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  if (!meta.data) return null;
  if (!isWorkerStale(meta.data.worker.lastHeartbeatAt, now)) return null;
  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 border-b border-warning/40 bg-warning/10 px-4 py-2 text-sm text-warning"
    >
      <TriangleAlert aria-hidden className="size-4" />
      Os dados podem estar desatualizados: a coleta não dá sinal de vida há mais de 5 minutos.
    </div>
  );
}
