/**
 * Agenda da atualização do universo (proposta 0007, U3): toda segunda-feira às
 * 00:30 UTC. Funções puras, usadas pelo worker (quando atualizar) e pela API
 * (próxima atualização no painel).
 */
const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;
const WEEK_MS = 7 * DAY_MS;

export const UNIVERSE_REFRESH_SCHEDULE = {
  /** 1 = segunda-feira (Date.getUTCDay). */
  weekday: 1,
  minuteOfDayUtc: 30,
} as const;

/** Instante (epoch ms) da última atualização agendada que já passou em `now`. */
export function lastUniverseRefreshAt(now: number): number {
  const dayStart = Math.floor(now / DAY_MS) * DAY_MS;
  const weekday = new Date(dayStart).getUTCDay();
  const daysBack = (weekday - UNIVERSE_REFRESH_SCHEDULE.weekday + 7) % 7;
  let at = dayStart - daysBack * DAY_MS + UNIVERSE_REFRESH_SCHEDULE.minuteOfDayUtc * MINUTE_MS;
  if (at > now) at -= WEEK_MS;
  return at;
}

/** Instante da próxima atualização agendada depois de `now`. */
export function nextUniverseRefreshAt(now: number): number {
  return lastUniverseRefreshAt(now) + WEEK_MS;
}
