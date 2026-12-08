import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LogOut, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Badge } from '../components/ui/badge.tsx';
import { Button } from '../components/ui/button.tsx';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card.tsx';
import { LoadingState } from '../components/page.tsx';
import { DualTime } from '../components/time.tsx';
import { SNAPSHOT_MODE } from '../lib/api.ts';
import {
  AdminApiError,
  adminApi,
  type AdminSettings,
  type AdminStatus,
  type AdminUniverse,
  type InterpretationValue,
  type SettingChange,
} from '../lib/admin-api.ts';
import { STRATEGY_LABEL } from '../lib/format.ts';

const MIN_PASSWORD = 12;
const inputClass =
  'h-10 w-full rounded-lg border border-input bg-card px-3 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 text-sm">
      <label className="flex flex-col gap-1">
        <span className="font-medium">{label}</span>
        {children}
      </label>
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </div>
  );
}

function ErrorText({ error }: { error: unknown }) {
  if (!error) return null;
  const message =
    error instanceof AdminApiError && error.status === 429
      ? 'Muitas tentativas. Aguarde um pouco e tente de novo.'
      : error instanceof Error
        ? error.message
        : 'Erro inesperado';
  return (
    <p role="alert" className="text-sm text-destructive">
      {message}
    </p>
  );
}

export function AdminPage() {
  if (SNAPSHOT_MODE) {
    return (
      <Card className="mx-auto max-w-md">
        <CardHeader>
          <CardTitle>Painel do administrador</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Esta é uma demonstração com dados fotografados. O painel só funciona com o site no ar.
        </CardContent>
      </Card>
    );
  }
  return <AdminGate />;
}

function AdminGate() {
  const setup = useQuery({
    queryKey: ['admin', 'setup'],
    queryFn: adminApi.setupState,
    retry: false,
  });
  const me = useQuery({
    queryKey: ['admin', 'me'],
    queryFn: adminApi.me,
    retry: false,
    enabled: setup.data?.needed === false,
  });

  if (setup.isPending) return <LoadingState label="Carregando…" rows={2} />;
  if (setup.isError) {
    const off = setup.error instanceof AdminApiError && setup.error.status === 503;
    return (
      <Card className="mx-auto max-w-md">
        <CardHeader>
          <CardTitle>Painel do administrador</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          {off
            ? 'O painel ainda não foi configurado no servidor (BETTER_AUTH_SECRET e BETTER_AUTH_URL).'
            : 'Não foi possível falar com a API. Tente de novo em instantes.'}
        </CardContent>
      </Card>
    );
  }
  if (setup.data.needed) return <SetupForm codeConfigured={setup.data.codeConfigured} />;
  if (me.isPending) return <LoadingState label="Carregando…" rows={2} />;
  if (me.isError) return <LoginForm />;
  return <Panel name={me.data.name} email={me.data.email} />;
}

function SetupForm({ codeConfigured }: { codeConfigured: boolean }) {
  const client = useQueryClient();
  const [form, setForm] = useState({ code: '', name: '', email: '', password: '', confirm: '' });
  const [localError, setLocalError] = useState<string | null>(null);
  const create = useMutation({
    mutationFn: () =>
      adminApi.setup({
        code: form.code,
        name: form.name,
        email: form.email,
        password: form.password,
      }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['admin'] }),
  });
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm({ ...form, [k]: e.target.value });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (form.password.length < MIN_PASSWORD) {
      setLocalError(`A senha precisa ter pelo menos ${MIN_PASSWORD} caracteres.`);
      return;
    }
    if (form.password !== form.confirm) {
      setLocalError('As senhas não conferem.');
      return;
    }
    create.mutate();
  };

  return (
    <Card className="mx-auto max-w-md">
      <CardHeader>
        <CardTitle>Primeiro acesso</CardTitle>
        <p className="text-sm text-muted-foreground">
          Crie a conta do administrador. Isso só pode ser feito uma vez.
        </p>
      </CardHeader>
      <CardContent>
        {!codeConfigured ? (
          <p className="text-sm text-muted-foreground">
            Defina ADMIN_SETUP_CODE no painel da hospedagem para liberar o primeiro acesso.
          </p>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-3">
            <Field
              label="Código de primeiro acesso"
              hint="O código que você definiu na hospedagem."
            >
              <input
                className={inputClass}
                type="password"
                autoComplete="off"
                required
                value={form.code}
                onChange={set('code')}
              />
            </Field>
            <Field label="Seu nome">
              <input className={inputClass} required value={form.name} onChange={set('name')} />
            </Field>
            <Field label="E-mail">
              <input
                className={inputClass}
                type="email"
                autoComplete="username"
                required
                value={form.email}
                onChange={set('email')}
              />
            </Field>
            <Field label="Senha" hint={`Pelo menos ${MIN_PASSWORD} caracteres.`}>
              <input
                className={inputClass}
                type="password"
                autoComplete="new-password"
                required
                value={form.password}
                onChange={set('password')}
              />
            </Field>
            <Field label="Repita a senha">
              <input
                className={inputClass}
                type="password"
                autoComplete="new-password"
                required
                value={form.confirm}
                onChange={set('confirm')}
              />
            </Field>
            {localError && (
              <p role="alert" className="text-sm text-destructive">
                {localError}
              </p>
            )}
            <ErrorText error={create.error} />
            <Button type="submit" disabled={create.isPending}>
              Criar conta
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}

function LoginForm() {
  const client = useQueryClient();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const login = useMutation({
    mutationFn: () => adminApi.signIn(email, password),
    onSuccess: () => client.invalidateQueries({ queryKey: ['admin'] }),
  });
  const failed =
    login.error instanceof AdminApiError && login.error.status !== 429
      ? new Error('E-mail ou senha incorretos.')
      : login.error;
  return (
    <Card className="mx-auto max-w-md">
      <CardHeader>
        <CardTitle>Entrar no painel</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            login.mutate();
          }}
          className="flex flex-col gap-3"
        >
          <Field label="E-mail">
            <input
              className={inputClass}
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          <Field label="Senha">
            <input
              className={inputClass}
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          <ErrorText error={failed} />
          <Button type="submit" disabled={login.isPending}>
            Entrar
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function Panel({ name, email }: { name: string; email: string }) {
  const client = useQueryClient();
  const status = useQuery({ queryKey: ['admin', 'status'], queryFn: adminApi.status });
  const universe = useQuery({
    queryKey: ['admin', 'universe', 'CRYPTO'],
    queryFn: () => adminApi.universe('CRYPTO'),
  });
  const stockUniverse = useQuery({
    queryKey: ['admin', 'universe', 'TOKENIZED_STOCK'],
    queryFn: () => adminApi.universe('TOKENIZED_STOCK'),
  });
  const settings = useQuery({ queryKey: ['admin', 'settings'], queryFn: adminApi.settings });
  const changes = useQuery({ queryKey: ['admin', 'changes'], queryFn: adminApi.changes });
  const logout = useMutation({
    mutationFn: adminApi.signOut,
    onSettled: () => client.resetQueries({ queryKey: ['admin'] }),
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold">
            <ShieldCheck aria-hidden className="size-5 text-primary" />
            Painel do administrador
          </h1>
          <p className="text-sm text-muted-foreground">
            {name} · {email}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => logout.mutate()}>
          <LogOut aria-hidden className="size-4" />
          Sair
        </Button>
      </div>
      {status.data ? <StatusCard status={status.data} /> : <ErrorText error={status.error} />}
      {universe.data ? (
        <UniverseCard universe={universe.data} />
      ) : (
        <ErrorText error={universe.error} />
      )}
      {stockUniverse.data ? (
        <UniverseCard universe={stockUniverse.data} />
      ) : (
        <ErrorText error={stockUniverse.error} />
      )}
      {settings.data ? (
        <InterpretationCard
          key={JSON.stringify(settings.data.interpretation.value)}
          settings={settings.data}
        />
      ) : (
        <ErrorText error={settings.error} />
      )}
      <AiUsageCard />
      {changes.data ? (
        <ChangesCard items={changes.data.items} models={settings.data?.aiModels ?? []} />
      ) : (
        <ErrorText error={changes.error} />
      )}
    </div>
  );
}

const RUN_STATUS: Record<string, string> = {
  RUNNING: 'em andamento',
  SUCCEEDED: 'concluído',
  PARTIAL: 'parcial',
  FAILED: 'falhou',
};

function mb(bytes: number) {
  return `${(bytes / 1_048_576).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} MB`;
}

function StatusCard({ status }: { status: AdminStatus }) {
  const db = status.database;
  const dbWarn = db.usedPercent >= 80;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Saúde do sistema</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 text-sm sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <span className="font-medium">Coleta de dados (worker)</span>
          <span>
            {status.worker.running ? (
              <Badge>Funcionando</Badge>
            ) : (
              <Badge variant="warning">Parado ou sem sinal</Badge>
            )}
          </span>
          {status.worker.lastBeatAt && (
            <DualTime iso={status.worker.lastBeatAt} prefix="Último sinal:" />
          )}
        </div>
        <div className="flex flex-col gap-1">
          <span className="font-medium">Espaço no banco</span>
          <span className={dbWarn ? 'text-warning' : undefined}>
            {mb(db.sizeBytes)} de {mb(db.limitBytes)} ({db.usedPercent.toLocaleString('pt-BR')}%)
          </span>
          <div
            className="h-2 w-full overflow-hidden rounded bg-muted"
            role="meter"
            aria-label="Espaço usado no banco"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={db.usedPercent}
          >
            <div
              className={dbWarn ? 'h-full bg-warning' : 'h-full bg-primary'}
              style={{ width: `${Math.min(100, db.usedPercent)}%` }}
            />
          </div>
          {dbWarn && (
            <span className="text-xs text-warning">
              Acima de 80%: é hora de decidir sobre retenção ou plano.
            </span>
          )}
        </div>
        <div className="flex flex-col gap-1 sm:col-span-2">
          <span className="font-medium">Últimos ciclos de análise</span>
          <ul className="flex flex-col gap-1">
            {status.lastRuns.map((r) => (
              <li key={r.strategy} className="flex flex-wrap items-baseline gap-x-2">
                <span className="w-16 font-medium">
                  {STRATEGY_LABEL[r.strategy as keyof typeof STRATEGY_LABEL] ?? r.strategy}
                </span>
                {r.startedAt ? (
                  <span className="text-muted-foreground">
                    {RUN_STATUS[r.status ?? ''] ?? r.status} · {r.assetsTotal} ativos,{' '}
                    {r.withDirection} com direção
                    {r.failed > 0 ? `, ${r.failed} com falha` : ''} ·{' '}
                    {new Date(r.startedAt).toLocaleString('pt-BR')}
                  </span>
                ) : (
                  <span className="text-muted-foreground">nenhum ciclo ainda</span>
                )}
              </li>
            ))}
          </ul>
        </div>
        <div className="text-muted-foreground sm:col-span-2">
          Lacunas de dados abertas: {status.openDataGaps}
        </div>
      </CardContent>
    </Card>
  );
}

/** Motivos de saída da lista (docs/universe.md), em linguagem simples. */
const REMOVAL_REASON: Record<string, string> = {
  SPOT_NOT_TRADING: 'deixou de ser negociada',
  EXCLUDED_BASE_ASSET: 'stablecoin, moeda fiduciária ou ouro',
  WRAPPED_ASSET: 'versão embrulhada de outra moeda',
  LEVERAGED_TOKEN: 'token alavancado',
  INCOMPLETE_VOLUME_WINDOW: 'dados incompletos nos últimos 30 dias',
  INSUFFICIENT_HISTORY: 'histórico curto',
  ZERO_VOLUME_DAY: 'dia sem negociação',
  PEGGED_PRICE: 'preço preso como stablecoin',
  LOW_VOLUME: 'volume abaixo do mínimo',
  LOW_TRADES: 'poucos negócios por dia',
  BELOW_CUTOFF: 'saiu das primeiras posições',
  NOT_LISTED: 'não está mais listada',
  TOKENIZED_STOCK: 'é ação tokenizada (fica na outra seção)',
  PENDING_CLASSIFICATION: 'par novo aguardando classificação',
  OUT_OF_SCOPE: 'fora da lista de ações',
  CORPORATE_EVENT: 'salto de preço típico de desdobramento (volta após 90 dias)',
};

/** Textos que mudam entre as duas seções. */
const SEGMENT_TEXT = {
  CRYPTO: { title: 'Moedas acompanhadas', unit: 'moedas', selected: 'Selecionadas em:' },
  TOKENIZED_STOCK: {
    title: 'Ações tokenizadas acompanhadas',
    unit: 'ações',
    selected: 'Selecionadas em:',
  },
} as const;

function usdMillions(value: string) {
  return `US$ ${(Number(value) / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`;
}

function UniverseCard({ universe }: { universe: AdminUniverse }) {
  const { active, lastAttempt, segment } = universe;
  const failed = lastAttempt && lastAttempt.status === 'FAILED';
  const text = SEGMENT_TEXT[segment];
  const stocks = segment === 'TOKENIZED_STOCK';
  return (
    <Card>
      <CardHeader>
        <CardTitle>{text.title}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        {active ? (
          <>
            <p>
              <span className="font-medium">
                {active.members.length} {text.unit}
              </span>
              , escolhidas por volume no Spot entre {active.eligibleCount} que passaram nos
              critérios
              {active.criteriaVersion ? ` (v${active.criteriaVersion})` : ''}.{' '}
              {stocks
                ? 'Seção separada: não entram no ranking de criptomoedas.'
                : active.method === 'SPOT_ONLY'
                  ? 'Futures indisponível nesta seleção: análises só com Spot.'
                  : `${active.members.filter((m) => m.perpetual).length} com dados de Futures.`}
            </p>
            <DualTime iso={active.selectedAt} prefix={text.selected} />
            {active.changes &&
              (active.changes.added.length > 0 || active.changes.removed.length > 0) && (
                <div className="flex flex-col gap-1">
                  <span className="font-medium">Mudanças na última seleção</span>
                  {active.changes.added.length > 0 && (
                    <span>Entraram: {active.changes.added.join(', ')}</span>
                  )}
                  {active.changes.removed.length > 0 && (
                    <ul className="flex flex-col">
                      {active.changes.removed.map((r) => (
                        <li key={r.spotSymbol}>
                          Saiu {r.spotSymbol}: {REMOVAL_REASON[r.reason] ?? r.reason}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            <details>
              <summary className="cursor-pointer font-medium">Ver a lista</summary>
              <ol className="mt-2 flex flex-col gap-0.5">
                {active.members.map((m) => (
                  <li key={m.symbol} className="flex flex-wrap gap-x-2">
                    <span className="w-6 text-right text-muted-foreground">{m.rank}.</span>
                    <span className="font-medium">{m.baseAsset}</span>
                    <span className="text-muted-foreground">
                      {usdMillions(m.medianQuoteVolume)}/dia
                      {m.perpetual ? ' · com Futures' : ''}
                    </span>
                  </li>
                ))}
              </ol>
            </details>
          </>
        ) : (
          <p className="text-muted-foreground">
            Nenhuma seleção ainda. O worker escolhe as {text.unit} assim que conseguir consultar a
            Binance.
          </p>
        )}
        {stocks && universe.pendingClassification.length > 0 && (
          <div className="flex flex-col gap-1 text-warning">
            <p>
              {universe.pendingClassification.length === 1
                ? '1 par novo parece ação tokenizada e ainda não está na lista oficial.'
                : `${universe.pendingClassification.length} pares novos parecem ações tokenizadas e ainda não estão na lista oficial.`}{' '}
              Ficam fora das duas seções até a lista ser revisada.
            </p>
            <details>
              <summary className="cursor-pointer">Ver os pares</summary>
              <p className="mt-1 break-words text-xs">
                {universe.pendingClassification.join(', ')}
              </p>
            </details>
          </div>
        )}
        {failed && (
          <p className="text-warning">
            A última tentativa de atualizar a lista foi recusada ou falhou
            {lastAttempt.problems.length > 0 ? `: ${lastAttempt.problems.join('; ')}` : ''}.{' '}
            {active ? 'A lista atual continua valendo.' : 'O worker tenta de novo em 30 minutos.'}
          </p>
        )}
        <DualTime iso={universe.nextScheduledAt} prefix="Próxima atualização:" />
      </CardContent>
    </Card>
  );
}

const POLICY_LABEL: Record<InterpretationValue['aiPolicy'], string> = {
  directional_only: 'Só análises com direção (mais barato)',
  all: 'Todas as análises',
};

function InterpretationCard({ settings }: { settings: AdminSettings }) {
  const client = useQueryClient();
  const current = settings.interpretation.value;
  // O cartão é recriado (key) quando o valor salvo muda, então o rascunho parte dele.
  const [draft, setDraft] = useState<InterpretationValue>(current);
  const save = useMutation({
    mutationFn: () => adminApi.saveInterpretation(draft),
    onSuccess: () => client.invalidateQueries({ queryKey: ['admin'] }),
  });
  const dirty = JSON.stringify(draft) !== JSON.stringify(current);
  const model = settings.aiModels.find((m) => m.id === draft.aiModel);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Resumos em linguagem simples</CardTitle>
        <p className="text-sm text-muted-foreground">
          Como o texto que acompanha cada análise é montado.
        </p>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 font-medium">Modo</legend>
          <label className="flex items-start gap-2">
            <input
              type="radio"
              name="mode"
              checked={draft.mode === 'rules'}
              onChange={() => setDraft({ ...draft, mode: 'rules' })}
            />
            <span>
              Regras fixas <Badge>Grátis</Badge>
              <span className="block text-xs text-muted-foreground">
                Texto montado a partir dos dados da análise, sem IA e sem custo.
              </span>
            </span>
          </label>
          <label className="flex items-start gap-2">
            <input
              type="radio"
              name="mode"
              disabled={!settings.ai.available}
              checked={draft.mode === 'ai'}
              onChange={() => setDraft({ ...draft, mode: 'ai' })}
            />
            <span className={settings.ai.available ? undefined : 'text-muted-foreground'}>
              Inteligência artificial <Badge variant="outline">Pago por uso</Badge>
              {!settings.ai.available && (
                <span className="block text-xs">Indisponível: {settings.ai.reasons.join(' ')}</span>
              )}
            </span>
          </label>
        </fieldset>

        <div className="flex flex-col gap-3 rounded-lg border p-3">
          <p className="text-xs text-muted-foreground">
            Preferências para quando a IA for liberada. Ficam guardadas, mas não geram custo
            enquanto o modo for &quot;Regras fixas&quot;. Chave da IA no servidor:{' '}
            {settings.ai.keyConfigured ? 'configurada' : 'não configurada'}.
          </p>
          <Field
            label="Modelo"
            {...(model
              ? {
                  hint: `Custo estimado: US$ ${model.costPerInterpretationUsd.toLocaleString('pt-BR', { maximumFractionDigits: 4 })} por resumo.`,
                }
              : {})}
          >
            <select
              className={inputClass}
              value={draft.aiModel}
              onChange={(e) => setDraft({ ...draft, aiModel: e.target.value })}
            >
              {settings.aiModels.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </Field>
          <Field
            label="Teto de gasto mensal (US$)"
            hint="Limite que a IA não poderá ultrapassar quando for ligada."
          >
            <input
              className={inputClass}
              type="number"
              min={0}
              max={1000}
              step={1}
              value={draft.aiMonthlyBudgetUsd}
              onChange={(e) =>
                setDraft({ ...draft, aiMonthlyBudgetUsd: Math.trunc(Number(e.target.value) || 0) })
              }
            />
          </Field>
          <Field label="Quais análises usariam IA">
            <select
              className={inputClass}
              value={draft.aiPolicy}
              onChange={(e) =>
                setDraft({ ...draft, aiPolicy: e.target.value as InterpretationValue['aiPolicy'] })
              }
            >
              {Object.entries(POLICY_LABEL).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <ErrorText error={save.error} />
        <div className="flex flex-wrap items-center gap-3">
          <Button disabled={!dirty || save.isPending} onClick={() => save.mutate()}>
            Salvar alterações
          </Button>
          <span className="text-xs text-muted-foreground">
            {settings.interpretation.updatedAt && settings.interpretation.updatedBy
              ? `Última alteração por ${settings.interpretation.updatedBy} em ${new Date(settings.interpretation.updatedAt).toLocaleString('pt-BR')}.`
              : 'Usando os valores padrão.'}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

function AiUsageCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Gastos com IA</CardTitle>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        IA desligada: nenhum gasto neste mês.
      </CardContent>
    </Card>
  );
}

function describeValue(value: unknown, models: AdminSettings['aiModels']): string {
  if (value === null || value === undefined) return 'padrão';
  if (typeof value !== 'object') return String(value);
  const v = value as Partial<InterpretationValue>;
  const parts = [
    v.mode === 'ai' ? 'IA' : 'regras fixas',
    models.find((m) => m.id === v.aiModel)?.label ?? v.aiModel,
    v.aiMonthlyBudgetUsd !== undefined ? `teto US$ ${v.aiMonthlyBudgetUsd}` : undefined,
    v.aiPolicy ? POLICY_LABEL[v.aiPolicy] : undefined,
  ];
  return parts.filter(Boolean).join(' · ');
}

function ChangesCard({
  items,
  models,
}: {
  items: SettingChange[];
  models: AdminSettings['aiModels'];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Histórico de alterações</CardTitle>
        <p className="text-sm text-muted-foreground">
          Registro permanente: não pode ser editado nem apagado.
        </p>
      </CardHeader>
      <CardContent className="text-sm">
        {items.length === 0 ? (
          <p className="text-muted-foreground">Nenhuma alteração ainda.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {items.map((c) => (
              <li key={c.id} className="flex flex-col gap-0.5 border-b pb-2 last:border-0">
                <span className="text-xs text-muted-foreground">
                  {new Date(c.changedAt).toLocaleString('pt-BR')} · {c.changedBy}
                </span>
                <span>
                  <span className="text-muted-foreground">De:</span>{' '}
                  {describeValue(c.oldValue, models)}
                </span>
                <span>
                  <span className="text-muted-foreground">Para:</span>{' '}
                  {describeValue(c.newValue, models)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
