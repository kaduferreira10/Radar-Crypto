import { Compass } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '../components/ui/button.tsx';

export function NotFoundPage() {
  return (
    <div className="flex flex-col items-center gap-4 py-16 text-center">
      <span className="flex size-12 items-center justify-center rounded-xl bg-accent text-accent-foreground">
        <Compass aria-hidden className="size-6" />
      </span>
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold">Página não encontrada</h1>
        <p className="text-sm text-muted-foreground">O endereço não existe ou mudou.</p>
      </div>
      <Button asChild>
        <Link to="/">Voltar ao radar</Link>
      </Button>
    </div>
  );
}
