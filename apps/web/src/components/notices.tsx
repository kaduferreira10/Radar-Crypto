import { useQuery } from '@tanstack/react-query';
import { Info, TriangleAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../lib/api.ts';
import { isWorkerStale } from '../lib/format.ts';

/** Aviso informativo, visível sem rolar a página (regra F4). */
export function DisclaimerNotice({ text }: { text: string }) {
  return (
    <aside
      aria-label="Aviso informativo"
      className="flex gap-2 rounded-lg border border-border bg-muted/50 p-3 text-xs text-muted-foreground"
    >
      <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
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
