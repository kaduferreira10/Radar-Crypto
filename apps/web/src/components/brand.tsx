import { BRAND } from '@cryptoradar/core';
import { cn } from '../lib/utils.ts';

/**
 * Símbolo da marca: um "K" geométrico (haste + seta) com um ponto de dado em
 * verde-claro na ponta superior. Mesmo desenho de public/favicon.svg.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn('size-7 shrink-0', className)}>
      <rect width="32" height="32" rx="8" fill="var(--primary)" />
      <path d="M11 8.5v15" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      <path
        d="M21.5 8.5 14.5 16l7 7.5"
        fill="none"
        stroke="#fff"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="22.5" cy="8.5" r="2.25" fill="#6EE7B7" />
    </svg>
  );
}

/** Logotipo: símbolo + nome na escrita oficial (CryptoK). */
export function BrandLogo({ className }: { className?: string }) {
  return (
    <span className={cn('flex items-center gap-2', className)}>
      <BrandMark />
      {/* "Crypto" em grafite e o "K" no verde da marca, como no símbolo. */}
      <span aria-label={BRAND.name} className="text-[17px] font-semibold tracking-tight">
        <span aria-hidden>{BRAND.name.slice(0, -1)}</span>
        <span aria-hidden className="text-primary">
          {BRAND.name.slice(-1)}
        </span>
      </span>
    </span>
  );
}
