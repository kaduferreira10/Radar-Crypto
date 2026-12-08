import { useSyncExternalStore } from 'react';

/** Abaixo de 768 px (breakpoint `md` do Tailwind) o radar vira lista de cartões. */
const QUERY = '(max-width: 767px)';

function subscribe(onChange: () => void) {
  if (typeof window.matchMedia !== 'function') return () => {};
  const mq = window.matchMedia(QUERY);
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}

const snapshot = () => typeof window.matchMedia === 'function' && window.matchMedia(QUERY).matches;

/**
 * Renderiza só um dos layouts (tabela ou cartões), em vez de esconder com CSS:
 * menos elementos na página e leitores de tela não leem tudo duas vezes.
 */
export function useIsMobile(): boolean {
  return useSyncExternalStore(subscribe, snapshot, () => false);
}
