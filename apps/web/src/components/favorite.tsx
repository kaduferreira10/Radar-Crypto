import type { AssetClass } from '@cryptoradar/core';
import { Star } from 'lucide-react';
import { useState } from 'react';
import { isFavorite, MAX_FAVORITES, toggleFavorite, usePreferences } from '../lib/preferences.ts';
import { cn } from '../lib/utils.ts';

/** Estrela de favorito (guardado só neste navegador; proposta 0010). */
export function FavoriteButton({
  symbol,
  label,
  assetClass,
  className,
}: {
  symbol: string;
  /** Nome curto para leitores de tela (ex.: BTC). */
  label: string;
  assetClass: AssetClass;
  className?: string;
}) {
  const prefs = usePreferences();
  const active = isFavorite(prefs, symbol);
  const [full, setFull] = useState(false);
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={active ? `Tirar ${label} dos favoritos` : `Marcar ${label} como favorito`}
      title={
        full
          ? `Limite de ${MAX_FAVORITES} favoritos atingido`
          : active
            ? 'Favorito (guardado só neste navegador)'
            : 'Marcar como favorito'
      }
      onClick={() => setFull(!toggleFavorite({ symbol, assetClass }))}
      className={cn(
        'inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        active && 'text-warning hover:text-warning',
        className,
      )}
    >
      <Star aria-hidden className={cn('size-4', active && 'fill-current')} />
    </button>
  );
}
