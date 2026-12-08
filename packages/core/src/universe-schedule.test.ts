import { describe, expect, it } from 'vitest';
import { lastUniverseRefreshAt, nextUniverseRefreshAt } from './universe-schedule.ts';

const at = (iso: string) => Date.parse(iso);

describe('agenda do universo (segundas, 00:30 UTC)', () => {
  it('antes das 00:30 de segunda ainda vale a semana anterior', () => {
    expect(lastUniverseRefreshAt(at('2026-12-07T00:29:59Z'))).toBe(at('2026-11-30T00:30:00Z'));
    expect(nextUniverseRefreshAt(at('2026-12-07T00:29:59Z'))).toBe(at('2026-12-07T00:30:00Z'));
  });

  it('a partir das 00:30 de segunda vale a nova', () => {
    expect(lastUniverseRefreshAt(at('2026-12-07T00:30:00Z'))).toBe(at('2026-12-07T00:30:00Z'));
    expect(lastUniverseRefreshAt(at('2026-12-13T23:59:59Z'))).toBe(at('2026-12-07T00:30:00Z'));
    expect(nextUniverseRefreshAt(at('2026-12-08T12:00:00Z'))).toBe(at('2026-12-14T00:30:00Z'));
  });

  it('cai sempre numa segunda', () => {
    for (let d = 0; d < 14; d++) {
      const t = at('2026-12-01T05:00:00Z') + d * 86_400_000;
      expect(new Date(lastUniverseRefreshAt(t)).getUTCDay()).toBe(1);
      expect(new Date(nextUniverseRefreshAt(t)).getUTCDay()).toBe(1);
    }
  });
});
