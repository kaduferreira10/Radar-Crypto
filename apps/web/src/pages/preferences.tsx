import { StrategySchema, type AssetClass, type Strategy } from '@cryptoradar/core';
import { Download, TriangleAlert, Upload } from 'lucide-react';
import { useRef, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router';
import { FavoriteButton } from '../components/favorite.tsx';
import { Button } from '../components/ui/button.tsx';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card.tsx';
import { STRATEGY_LABEL } from '../lib/format.ts';
import {
  clearPreferences,
  exportFavorites,
  importFavorites,
  MAX_FAVORITES,
  setDefaultAssetClass,
  setDefaultStrategy,
  usePreferences,
  usePreferencesPersistent,
} from '../lib/preferences.ts';

const SECTION_LABEL: Record<AssetClass, string> = {
  CRYPTO: 'Criptomoedas',
  TOKENIZED_STOCK: 'Ações tokenizadas',
};

/** Grupo de botões de escolha única (mesmo padrão dos filtros do radar). */
function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T | null;
  options: readonly { value: T | null; label: string }[];
  onChange: (v: T | null) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium">{label}</span>
      <div role="group" aria-label={label} className="flex flex-wrap gap-1">
        {options.map((o) => (
          <Button
            key={o.value ?? 'padrao'}
            size="sm"
            variant={value === o.value ? 'default' : 'outline'}
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
          >
            {o.label}
          </Button>
        ))}
      </div>
    </div>
  );
}

export function PreferencesPage() {
  const prefs = usePreferences();
  const persistent = usePreferencesPersistent();
  const fileInput = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const download = () => {
    const blob = new Blob([exportFavorites(prefs)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cryptoradar-favoritos-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 100_000) {
      setMessage({ ok: false, text: 'Arquivo grande demais para ser uma cópia de favoritos.' });
      return;
    }
    const result = importFavorites(await file.text());
    setMessage(
      result.ok
        ? {
            ok: true,
            text:
              `${result.added} favorito(s) adicionado(s); total ${result.total}.` +
              (result.skipped > 0 ? ` ${result.skipped} ficaram de fora pelo limite.` : ''),
          }
        : { ok: false, text: result.reason },
    );
  };

  const bySection = (a: AssetClass) => prefs.favorites.filter((f) => f.assetClass === a);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Preferências</h1>
        <p className="text-sm text-muted-foreground">
          Guardadas só neste navegador: nada é enviado para o CryptoRadar e não há conta. Não
          sincronizam sozinhas entre aparelhos (use a cópia em arquivo) e somem se os dados do
          navegador forem apagados.
        </p>
      </div>
      {!persistent && (
        <p
          role="status"
          className="flex items-center gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm text-warning"
        >
          <TriangleAlert aria-hidden className="size-4 shrink-0" />
          Este navegador não deixa guardar dados: as escolhas valem só até fechar esta aba.
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Como o radar abre</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Choice<Strategy>
            label="Estratégia"
            value={prefs.defaultStrategy}
            options={[
              { value: null, label: 'Padrão (Swing)' },
              ...StrategySchema.options.map((s) => ({ value: s, label: STRATEGY_LABEL[s] })),
            ]}
            onChange={setDefaultStrategy}
          />
          <Choice<AssetClass>
            label="Seção"
            value={prefs.defaultAssetClass}
            options={[
              { value: null, label: 'Padrão (Criptomoedas)' },
              { value: 'CRYPTO', label: SECTION_LABEL.CRYPTO },
              { value: 'TOKENIZED_STOCK', label: SECTION_LABEL.TOKENIZED_STOCK },
            ]}
            onChange={setDefaultAssetClass}
          />
          <p className="text-xs text-muted-foreground">
            Um link com a estratégia ou a seção no endereço continua abrindo do jeito do link.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            Favoritos ({prefs.favorites.length} de {MAX_FAVORITES})
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 text-sm">
          {prefs.favorites.length === 0 ? (
            <p className="text-muted-foreground">
              Nenhum favorito. Toque na estrela ao lado de um ativo no radar ou na página dele.
            </p>
          ) : (
            (['CRYPTO', 'TOKENIZED_STOCK'] as const).map(
              (a) =>
                bySection(a).length > 0 && (
                  <div key={a} className="flex flex-col gap-2">
                    <span className="font-medium">{SECTION_LABEL[a]}</span>
                    <ul className="flex flex-wrap gap-2">
                      {bySection(a).map((f) => (
                        <li
                          key={f.symbol}
                          className="flex items-center gap-1 rounded-md border px-2 py-1"
                        >
                          <FavoriteButton
                            symbol={f.symbol}
                            label={f.symbol}
                            assetClass={f.assetClass}
                          />
                          <Link to={`/ativo/${f.symbol}`} className="hover:underline">
                            {f.symbol}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ),
            )
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={download}
              disabled={prefs.favorites.length === 0}
            >
              <Download aria-hidden className="size-4" />
              Exportar favoritos
            </Button>
            <Button size="sm" variant="outline" onClick={() => fileInput.current?.click()}>
              <Upload aria-hidden className="size-4" />
              Importar favoritos
            </Button>
            <input
              ref={fileInput}
              type="file"
              accept="application/json,.json"
              aria-label="Arquivo de favoritos"
              className="hidden"
              onChange={(e) => void onFile(e)}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            A importação junta os favoritos do arquivo aos atuais, sem repetir.
          </p>
          {message && (
            <p role="status" className={message.ok ? 'text-bullish' : 'text-destructive'}>
              {message.text}
            </p>
          )}
        </CardContent>
      </Card>

      <div>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            if (window.confirm('Apagar favoritos e preferências deste navegador?')) {
              clearPreferences();
              setMessage(null);
            }
          }}
        >
          Apagar tudo deste navegador
        </Button>
      </div>
    </div>
  );
}
