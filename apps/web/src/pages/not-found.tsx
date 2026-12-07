import { Link } from 'react-router';
import { Button } from '../components/ui/button.tsx';

export function NotFoundPage() {
  return (
    <div className="flex flex-col items-start gap-3">
      <h1 className="text-xl font-semibold">Página não encontrada</h1>
      <Button asChild variant="outline">
        <Link to="/">Voltar ao radar</Link>
      </Button>
    </div>
  );
}
