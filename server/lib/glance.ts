/** Text for the Dashboard widget and glasses notifications. Pure, so it is unit tested. */
import { plural } from '../shared/copy';
import type { Totals } from '../shared/protocol';
import { MINUTE_MS, clockText, dayKey, localHour, nextSlotStart, shiftDay, slotOf } from '../shared/time';

export const NOTIFY_BEFORE_MS = 3 * MINUTE_MS;

export const parseTz = (value: string | null): number => {
	const n = Number(value);
	return value && Number.isInteger(n) && Math.abs(n) <= 14 * 60 ? n : 0;
};

export const parseHours = (value: string | null): number[] =>
	(value ?? '')
		.split(',')
		.filter((v) => /^\d{1,2}$/.test(v))
		.map(Number)
		.filter((h) => h < 24)
		.slice(0, 24);

/** The streak today, from the two numbers the phone saved (see `widgetStreak`). */
export function liveStreak(saved: number, afterMiss: number, lastDay: string, today: string): number {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(lastDay) || !Number.isFinite(saved) || !Number.isFinite(afterMiss)) return 0;
	const parsed = Date.parse(`${lastDay}T00:00:00Z`);
	if (Number.isNaN(parsed) || new Date(parsed).toISOString().slice(0, 10) !== lastDay) return 0;
	const value = today <= shiftDay(lastDay, 1) ? saved : today === shiftDay(lastDay, 2) ? afterMiss : 0;
	return value > 0 ? Math.floor(value) : 0;
}

/** One widget line: past four hours the list would not fit, so only count them. */
function reminderLine(hours: number[]): string {
	if (!hours.length) return 'Reminders off';
	if (hours.length > 4) return `${hours.length} reminders a day`;
	return `Reminders ${[...hours].sort((a, b) => a - b).map((h) => `${String(h).padStart(2, '0')}:00`).join('  ')}`;
}

export function widgetText(params: URLSearchParams, totals: Totals, now: number) {
	const tz = parseTz(params.get('tz'));
	const streak = liveStreak(Number(params.get('streak')), Number(params.get('afterMiss')), params.get('lastDay') ?? '', dayKey(now, tz));
	const hours = parseHours(params.get('reminders'));
	return {
		next: `Shared minute ${clockText(nextSlotStart(now), tz)}`,
		streak: streak ? `Streak ${plural(streak, 'day')}` : 'Start a streak today',
		community: totals.minutes24h ? `${plural(totals.minutes24h, 'minute')} in the last 24 h` : 'No minutes yet. Be the first.',
		reminders: reminderLine(hours),
	};
}

/** True only in the minutes before any hour, so other polls never touch storage. */
export const inNotifyWindow = (now: number): boolean => nextSlotStart(now) - now <= NOTIFY_BEFORE_MS;

export function dueNotification(recipient: { tz: number; reminders: number[]; acked: string }, now: number) {
	const next = nextSlotStart(now);
	if (next - now > NOTIFY_BEFORE_MS || !recipient.reminders.includes(localHour(next, recipient.tz))) return null;
	const id = `qm-${slotOf(next)}`;
	if (recipient.acked.split(',').includes(id)) return null;
	const minutes = Math.max(1, Math.ceil((next - now) / MINUTE_MS));
	return {
		available: true,
		id,
		title: 'Quiet Minutes',
		description: `Shared minute at ${clockText(next, recipient.tz)}, in ${minutes} min. Open to join.`,
	};
}
