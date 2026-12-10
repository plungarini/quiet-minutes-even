export const MINUTE_MS = 60_000;
export const HOUR_MS = 3_600_000;

/** Epoch hour. The shared minute of slot N starts at N * HOUR_MS for everyone. */
export const slotOf = (ms: number): number => Math.floor(ms / HOUR_MS);
export const slotStart = (ms: number): number => slotOf(ms) * HOUR_MS;
export const nextSlotStart = (ms: number): number => slotStart(ms) + HOUR_MS;

/** `tz` is minutes east of UTC. */
export const localDate = (ms: number, tz: number): Date => new Date(ms + tz * MINUTE_MS);
export const dayKey = (ms: number, tz: number): string => localDate(ms, tz).toISOString().slice(0, 10);
export const clockText = (ms: number, tz: number): string => localDate(ms, tz).toISOString().slice(11, 16);
export const localHour = (ms: number, tz: number): number => localDate(ms, tz).getUTCHours();

export const shiftDay = (day: string, by: number): string =>
	new Date(Date.parse(`${day}T00:00:00Z`) + by * 86_400_000).toISOString().slice(0, 10);
