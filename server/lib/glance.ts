/** Text for the Dashboard widget and glasses notifications. Pure, so it is unit tested. */
import { HOUR_MS, MINUTE_MS, clockText, dayKey, localHour, nextSlotStart, shiftDay, slotOf, slotStart } from '../shared/time';
import { centered, drawPlant, drawRing, drawWeek, encodeBmp, plantStage, promptFor } from './widget';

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

const parseDays = (value: string | null): string[] => (value ?? '').split(',').filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(0, 14);

/** Thin rules of 20 px `─`: 16 fill the card, 27 the expanded view (its own container names). One line, so nothing wraps or scrolls. */
const RULE = '─'.repeat(16);
const RULE_WIDE = '─'.repeat(27);
const CARD_RULE_PX = 320;
const WIDE_RULE_PX = 540;

function streakText(streak: number, taken: boolean, droop: boolean): { streak: string; streakNote: string } {
	if (!streak) return { streak: 'No streak yet', streakNote: 'Start one today' };
	return { streak: `${streak}-day streak`, streakNote: taken ? 'Today is done' : droop ? 'Pick it back up today' : 'Today is open' };
}

export function widgetData(params: URLSearchParams, now: number) {
	const tz = parseTz(params.get('tz'));
	const today = dayKey(now, tz);
	const lastDay = params.get('lastDay') ?? '';
	const streak = liveStreak(Number(params.get('streak')), Number(params.get('afterMiss')), lastDay, today);
	const taken = lastDay === today;
	const droop = streak > 0 && today === shiftDay(lastDay, 2);
	const days = new Set(parseDays(params.get('days')));
	const week = Array.from({ length: 7 }, (_, i) => days.has(shiftDay(today, i - 6)));
	const sinceSlot = now - slotStart(now);
	const live = sinceSlot < MINUTE_MS;
	return {
		nextLabel: live ? 'Shared minute' : 'Next minute',
		next: live ? 'Now' : clockText(nextSlotStart(now), tz),
		...streakText(streak, taken, droop),
		prompt: centered(promptFor(slotOf(now)), CARD_RULE_PX),
		promptWide: centered(promptFor(slotOf(now)), WIDE_RULE_PX),
		rule: RULE,
		ruleWide: RULE_WIDE,
		ring: encodeBmp(drawRing(sinceSlot / HOUR_MS)),
		plant: encodeBmp(drawPlant({ stage: plantStage(streak), droop })),
		week: encodeBmp(drawWeek(week, !taken)),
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
