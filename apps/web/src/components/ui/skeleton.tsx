import type * as React from 'react';
import { cn } from '../../lib/utils.ts';

/** Bloco de carregamento (sem conteúdo inventado: só a forma). */
export function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      aria-hidden
      className={cn('animate-pulse rounded-md bg-secondary', className)}
      {...props}
    />
  );
}
