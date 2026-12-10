import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearPreferences,
  DEFAULT_PREFERENCES,
  exportFavorites,
  importFavorites,
  MAX_FAVORITES,
  parsePreferences,
  PREFERENCES_KEY,
  resetPreferencesCache,
  setDefaultStrategy,
  toggleFavorite,
} from './preferences.ts';

// Símbolos SINTÉTICOS (AAAUSDT...).
const stored = () => JSON.parse(window.localStorage.getItem(PREFERENCES_KEY) ?? 'null') as unknown;

describe('preferências no navegador (proposta 0010)', () => {
  afterEach(() => vi.restoreAllMocks());

  it('dado ausente, corrompido ou de outro formato volta ao padrão', () => {
    expect(parsePreferences(null)).toEqual(DEFAULT_PREFERENCES);
    expect(parsePreferences('{quebrado')).toEqual(DEFAULT_PREFERENCES);
    expect(parsePreferences(JSON.stringify({ version: 2, favorites: [] }))).toEqual(
      DEFAULT_PREFERENCES,
    );
    expect(
      parsePreferences(
        JSON.stringify({
          ...DEFAULT_PREFERENCES,
          favorites: [{ symbol: '<script>', assetClass: 'CRYPTO' }],
        }),
      ),
    ).toEqual(DEFAULT_PREFERENCES);
  });

  it('remove favoritos repetidos ao ler', () => {
    const f = { symbol: 'AAAUSDT', assetClass: 'CRYPTO' };
    const p = parsePreferences(JSON.stringify({ ...DEFAULT_PREFERENCES, favorites: [f, f] }));
    expect(p.favorites).toEqual([f]);
  });

  it('liga e desliga favorito e guarda no localStorage', () => {
    expect(toggleFavorite({ symbol: 'AAAUSDT', assetClass: 'CRYPTO' })).toBe(true);
    expect(stored()).toMatchObject({ favorites: [{ symbol: 'AAAUSDT', assetClass: 'CRYPTO' }] });
    setDefaultStrategy('DAY_TRADE');
    expect(stored()).toMatchObject({ defaultStrategy: 'DAY_TRADE' });
    toggleFavorite({ symbol: 'AAAUSDT', assetClass: 'CRYPTO' });
    expect(stored()).toMatchObject({ favorites: [] });
    clearPreferences();
    expect(stored()).toEqual(DEFAULT_PREFERENCES);
  });

  it(`não passa de ${MAX_FAVORITES} favoritos`, () => {
    const favorites = Array.from({ length: MAX_FAVORITES }, (_, i) => ({
      symbol: `S${i}USDT`,
      assetClass: 'CRYPTO' as const,
    }));
    window.localStorage.setItem(
      PREFERENCES_KEY,
      JSON.stringify({ ...DEFAULT_PREFERENCES, favorites }),
    );
    resetPreferencesCache();
    expect(toggleFavorite({ symbol: 'NOVOUSDT', assetClass: 'CRYPTO' })).toBe(false);
  });

  it('exporta e importa juntando sem repetir; recusa arquivo estranho', () => {
    toggleFavorite({ symbol: 'AAAUSDT', assetClass: 'CRYPTO' });
    const file = exportFavorites(
      {
        ...DEFAULT_PREFERENCES,
        favorites: [
          { symbol: 'AAAUSDT', assetClass: 'CRYPTO' },
          { symbol: 'SSSBUSDT', assetClass: 'TOKENIZED_STOCK' },
        ],
      },
      new Date('2026-12-08T00:00:00Z'),
    );
    expect(JSON.parse(file)).toMatchObject({ app: 'CryptoK', kind: 'favoritos', version: 1 });
    expect(importFavorites(file)).toEqual({ ok: true, added: 1, total: 2, skipped: 0 });
    // Cópia feita antes do rebranding continua importável.
    const legacy = file.replace('"CryptoK"', '"CryptoRadar"');
    expect(JSON.parse(legacy)).toMatchObject({ app: 'CryptoRadar' });
    expect(importFavorites(legacy)).toMatchObject({ ok: true });
    expect(importFavorites(file.replace('"CryptoK"', '"CRYPTK"'))).toMatchObject({ ok: true });
    expect(importFavorites(file.replace('"CryptoK"', '"OutroApp"'))).toMatchObject({ ok: false });
    expect(importFavorites('{}')).toMatchObject({ ok: false });
    expect(importFavorites('não é json')).toMatchObject({ ok: false });
  });

  it('sem localStorage (bloqueado), segue funcionando só na memória', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    resetPreferencesCache();
    expect(toggleFavorite({ symbol: 'AAAUSDT', assetClass: 'CRYPTO' })).toBe(true);
    expect(parsePreferences(window.localStorage.getItem(PREFERENCES_KEY)).favorites).toEqual([]);
  });
});
