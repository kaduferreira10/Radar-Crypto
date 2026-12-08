import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { resetPreferencesCache } from '../lib/preferences.ts';

afterEach(() => {
  cleanup();
  // Favoritos e preferências (proposta 0010) não passam de um teste para outro.
  window.localStorage.clear();
  resetPreferencesCache();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
