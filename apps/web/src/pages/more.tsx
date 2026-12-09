import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { NAV, TRUST_POINTS } from '../components/layout.tsx';
import { PageHeader } from '../components/page.tsx';
import { Card } from '../components/ui/card.tsx';

const DESCRIPTION: Record<string, string> = {
  '/metodologia': 'Fatores, pesos, limiares, glossário e regras de seleção.',
  '/dados': 'API pública, exportação do histórico e versão do motor.',
  '/preferencias': 'Favoritos e como o radar abre neste navegador.',
};

/** Celular e telas médias: as páginas secundárias da navegação. */
export function MorePage() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <PageHeader title="Mais" />
      <Card className="divide-y overflow-hidden p-0">
        {NAV.filter((n) => n.secondary).map(({ to, label, Icon }) => (
          <Link
            key={to}
            to={to}
            className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-secondary/50"
          >
            <span className="flex size-9 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <Icon aria-hidden className="size-4" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="font-medium">{label}</span>
              <span className="text-xs text-muted-foreground">{DESCRIPTION[to]}</span>
            </span>
            <ChevronRight aria-hidden className="size-4 text-muted-foreground" />
          </Link>
        ))}
      </Card>
      <p className="text-center text-xs text-muted-foreground">{TRUST_POINTS.join(' · ')}</p>
      <p className="flex justify-center gap-3 text-xs text-muted-foreground">
        <Link to="/termos" className="underline underline-offset-2">
          Termos de uso
        </Link>
        <Link to="/privacidade" className="underline underline-offset-2">
          Política de privacidade
        </Link>
      </p>
    </div>
  );
}
