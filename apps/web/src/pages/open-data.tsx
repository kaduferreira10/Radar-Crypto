import { Link } from 'react-router';
import { DisclaimerNotice, useMeta } from '../components/notices.tsx';
import { PageHeader } from '../components/page.tsx';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card.tsx';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table.tsx';
import { apiBaseUrl, SNAPSHOT_MODE } from '../lib/api.ts';
import { formatLocal, formatUtc } from '../lib/format.ts';

/** Endpoints da API pública v1 (docs/api.md). Só leitura. */
const ENDPOINTS: readonly [string, string][] = [
  [
    'GET /v1/meta',
    'Versão do motor, hash SHA-256 e configuração completa (pesos e limiares), horizontes e último registro de atividade da coleta.',
  ],
  [
    'GET /v1/radar?strategy=…&assetClass=…',
    'Análise mais recente de cada ativo no horizonte (DAY_TRADE, SWING_TRADE ou POSITION_TRADE), com preço de 15m e variação em 24 h. assetClass = CRYPTO (padrão) ou TOKENIZED_STOCK.',
  ],
  [
    'GET /v1/assets/:symbol',
    'Última análise de cada horizonte, com fatores, valores usados, janela de dados e resumo por regras.',
  ],
  [
    'GET /v1/assets/:symbol/history?strategy=…&limit=…&before=…',
    'Histórico de análises, do mais novo para o mais antigo. limit até 500; before para paginar.',
  ],
  [
    'GET /v1/assets/:symbol/candles?interval=…&limit=…&before=…',
    'Candles fechados em ordem cronológica: [openTime, open, high, low, close, volume]. limit até 1000.',
  ],
];

/**
 * Dados abertos: a API pública documentada, a versão do motor e onde exportar
 * o histórico. Transforma a imutabilidade do histórico em prova pública.
 */
export function OpenDataPage() {
  const meta = useMeta();
  const base = apiBaseUrl() || (typeof window !== 'undefined' ? window.location.origin : '');
  return (
    <article className="mx-auto flex w-full max-w-3xl flex-col gap-4 sm:gap-5">
      <PageHeader
        title="Dados abertos"
        description="Tudo o que o site mostra vem de uma API pública, somente leitura. Cada análise fica gravada sem possibilidade de alteração, com a versão do motor que a produziu."
      />
      {meta.data && <DisclaimerNotice text={meta.data.disclaimer} />}

      <Card>
        <CardHeader>
          <CardTitle>Versão do motor</CardTitle>
          <CardDescription>
            Qualquer mudança de peso ou limiar gera uma versão nova; a configuração de cada versão é
            identificada pelo hash.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-1 text-sm">
          {meta.data ? (
            <>
              <p>
                Motor <strong>v{meta.data.engine.version}</strong>
              </p>
              <p className="font-mono text-xs break-all text-muted-foreground">
                SHA-256 {meta.data.engine.configHash ?? 'não registrado'}
              </p>
              {meta.data.engine.registeredAt && (
                <p className="text-xs text-muted-foreground">
                  Registrada em {formatUtc(meta.data.engine.registeredAt)} ·{' '}
                  {formatLocal(meta.data.engine.registeredAt)}
                </p>
              )}
            </>
          ) : (
            <p className="text-muted-foreground">Carregando…</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>API pública v1</CardTitle>
          <CardDescription>
            {SNAPSHOT_MODE
              ? 'Esta é uma demonstração com uma foto dos dados: a API não está no ar aqui.'
              : `Endereço base: ${base}. Respostas em JSON, com cache de 30 s; preços e volumes vêm como texto decimal exato.`}
          </CardDescription>
        </CardHeader>
        <CardContent className="px-0 pb-0 sm:px-0 sm:pb-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Endpoint</TableHead>
                <TableHead>O que devolve</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ENDPOINTS.map(([path, text]) => (
                <TableRow key={path}>
                  <TableCell className="align-top font-mono text-xs break-all">{path}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{text}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Exportar e conferir</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="list-disc space-y-1.5 pl-5 text-sm">
            <li>
              Na página de cada ativo, <strong>Exportar CSV</strong> baixa o histórico do score da
              horizonte aberto, e <strong>Conferir o cálculo</strong> refaz a conta do score com os
              fatores exibidos.
            </li>
            <li>
              Na{' '}
              <Link to="/calibracao" className="font-medium text-primary hover:underline">
                Calibração
              </Link>
              , dá para baixar a amostra completa usada nas estatísticas.
            </li>
            <li>
              A{' '}
              <Link to="/metodologia" className="font-medium text-primary hover:underline">
                Metodologia
              </Link>{' '}
              publica pesos, limiares e regras de seleção lidos da configuração registrada.
            </li>
            <li className="text-muted-foreground">
              Uso em outros sites: o acesso direto pelo navegador só funciona a partir das origens
              autorizadas. Limites de requisição por endereço ainda serão definidos antes do
              lançamento público.
            </li>
          </ul>
        </CardContent>
      </Card>
    </article>
  );
}
