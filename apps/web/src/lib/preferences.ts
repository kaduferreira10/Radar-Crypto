/**
 * Favoritos e preferências guardados SÓ no navegador (proposta 0010, etapa 5A).
 * Nada sai do aparelho: sem conta, sem cookie, sem chamada à API. O conteúdo é
 * validado ao ler; dado corrompido ou de formato desconhecido é ignorado.
 */
import {
  ASSET_CLASSES,
  BRAND,
  StrategySchema,
  type AssetClass,
  type Strategy,
} from '@cryptoradar/core';
import { useSyncExternalStore } from 'react';
import { z } from 'zod';

export const PREFERENCES_KEY = 'cryptoradar:prefs:v1';
export const MAX_FAVORITES = 200;

// Mesmo formato de símbolo aceito pela API (letras e dígitos Unicode).
const SymbolSchema = z.string().regex(/^[\p{Lu}\p{Lo}\p{N}]{2,40}$/u);

const FavoriteSchema = z.object({
  symbol: SymbolSchema,
  assetClass: z.enum(ASSET_CLASSES),
});
export type Favorite = z.infer<typeof FavoriteSchema>;

const PreferencesSchema = z.object({
  version: z.literal(1),
  favorites: z.array(FavoriteSchema).max(MAX_FAVORITES),
  /** Com que estratégia e seção o radar abre. Sem valor: Swing e Criptomoedas. */
  defaultStrategy: StrategySchema.nullable(),
  defaultAssetClass: z.enum(ASSET_CLASSES).nullable(),
});
export type Preferences = z.infer<typeof PreferencesSchema>;

export const DEFAULT_PREFERENCES: Preferences = {
  version: 1,
  favorites: [],
  defaultStrategy: null,
  defaultAssetClass: null,
};

/** Lê e valida; qualquer problema devolve o padrão (o site nunca quebra por isso). */
export function parsePreferences(raw: string | null): Preferences {
  if (!raw) return DEFAULT_PREFERENCES;
  try {
    const parsed = PreferencesSchema.safeParse(JSON.parse(raw));
    return parsed.success ? dedupe(parsed.data) : DEFAULT_PREFERENCES;
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

function dedupe(prefs: Preferences): Preferences {
  const seen = new Set<string>();
  const favorites = prefs.favorites.filter((f) => !seen.has(f.symbol) && seen.add(f.symbol));
  return favorites.length === prefs.favorites.length ? prefs : { ...prefs, favorites };
}

// ---------------------------------------------------------------------------
// Armazenamento: localStorage quando disponível; senão, só na memória da aba
// (navegação anônima restrita, frame sem armazenamento).
// ---------------------------------------------------------------------------

function storage(): Storage | null {
  try {
    const s = window.localStorage;
    const probe = `${PREFERENCES_KEY}:probe`;
    s.setItem(probe, '1');
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

let cache: Preferences | null = null;
let persistent = true;
const listeners = new Set<() => void>();

function read(): Preferences {
  if (cache) return cache;
  const s = storage();
  persistent = s !== null;
  cache = parsePreferences(s?.getItem(PREFERENCES_KEY) ?? null);
  return cache;
}

function write(next: Preferences) {
  cache = next;
  const s = storage();
  persistent = s !== null;
  try {
    s?.setItem(PREFERENCES_KEY, JSON.stringify(next));
  } catch {
    persistent = false; // cota cheia ou bloqueado: segue só na memória
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Outra aba mudou as preferências: relê.
  const onStorage = (e: StorageEvent) => {
    if (e.key !== PREFERENCES_KEY) return;
    cache = null;
    listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** Só para testes: esquece o que está na memória (o localStorage é a fonte). */
export function resetPreferencesCache() {
  cache = null;
}

// ---------------------------------------------------------------------------
// Ações
// ---------------------------------------------------------------------------

export function isFavorite(prefs: Preferences, symbol: string): boolean {
  return prefs.favorites.some((f) => f.symbol === symbol);
}

/** Liga ou desliga; devolve false se o limite de favoritos impediu. */
export function toggleFavorite(favorite: Favorite): boolean {
  const prefs = read();
  if (isFavorite(prefs, favorite.symbol)) {
    write({ ...prefs, favorites: prefs.favorites.filter((f) => f.symbol !== favorite.symbol) });
    return true;
  }
  if (prefs.favorites.length >= MAX_FAVORITES) return false;
  write({ ...prefs, favorites: [...prefs.favorites, FavoriteSchema.parse(favorite)] });
  return true;
}

export function setDefaultStrategy(strategy: Strategy | null) {
  write({ ...read(), defaultStrategy: strategy });
}

export function setDefaultAssetClass(assetClass: AssetClass | null) {
  write({ ...read(), defaultAssetClass: assetClass });
}

export function clearPreferences() {
  write(DEFAULT_PREFERENCES);
}

// ---------------------------------------------------------------------------
// Exportar e importar (arquivo JSON)
// ---------------------------------------------------------------------------

const ExportSchema = z.object({
  // Cópias feitas com nomes anteriores (CryptoRadar, CRYPTK) continuam aceitas.
  app: z.enum([BRAND.name, ...BRAND.formerNames]),
  kind: z.literal('favoritos'),
  version: z.literal(1),
  exportedAt: z.string(),
  favorites: z.array(FavoriteSchema).max(MAX_FAVORITES),
});

export function exportFavorites(prefs: Preferences, now = new Date()): string {
  return JSON.stringify(
    {
      app: BRAND.name,
      kind: 'favoritos',
      version: 1,
      exportedAt: now.toISOString(),
      favorites: prefs.favorites,
    },
    null,
    2,
  );
}

export type ImportResult =
  { ok: true; added: number; total: number; skipped: number } | { ok: false; reason: string };

/** Junta os favoritos do arquivo aos atuais (sem duplicar), até o limite. */
export function importFavorites(text: string): ImportResult {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'O arquivo não é um JSON válido.' };
  }
  const parsed = ExportSchema.safeParse(json);
  if (!parsed.success) {
    return { ok: false, reason: `O arquivo não é uma cópia de favoritos do ${BRAND.name}.` };
  }
  const prefs = read();
  const favorites = [...prefs.favorites];
  let added = 0;
  let skipped = 0;
  for (const f of parsed.data.favorites) {
    if (favorites.some((x) => x.symbol === f.symbol)) continue;
    if (favorites.length >= MAX_FAVORITES) {
      skipped++;
      continue;
    }
    favorites.push(f);
    added++;
  }
  write({ ...prefs, favorites });
  return { ok: true, added, total: favorites.length, skipped };
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function usePreferences(): Preferences {
  return useSyncExternalStore(subscribe, read, () => DEFAULT_PREFERENCES);
}

/** false quando o navegador não deixa guardar (as escolhas valem só nesta aba). */
export function usePreferencesPersistent(): boolean {
  usePreferences();
  return persistent;
}
