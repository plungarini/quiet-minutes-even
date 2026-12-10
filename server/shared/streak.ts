import { shiftDay } from './time';

/**
 * Days with a completed minute, counted back from today. One missed day is forgiven
 * per seven days. Today not being done yet never breaks the streak.
 */
export function computeStreak(days: readonly string[], today: string): number {
	const done = new Set(days);
	let cursor = done.has(today) ? today : shiftDay(today, -1);
	let streak = 0;
	let sinceMiss = 7;
	for (;;) {
		if (done.has(cursor)) {
			streak += 1;
			sinceMiss += 1;
		} else if (sinceMiss >= 7 && done.has(shiftDay(cursor, -1))) {
			sinceMiss = 0;
		} else {
			return streak;
		}
		cursor = shiftDay(cursor, -1);
	}
}

/**
 * What the widget needs to agree with the app without the day history: the streak as it stands
 * until the day after the last minute, and what is left of it once that day has been missed.
 * A new miss can use up the allowance and cut off days before an older miss.
 */
export function widgetStreak(days: readonly string[]): { lastDay: string; streak: number; afterMiss: number } | null {
	const lastDay = [...days].sort().at(-1);
	if (!lastDay) return null;
	return { lastDay, streak: computeStreak(days, lastDay), afterMiss: computeStreak(days, shiftDay(lastDay, 2)) };
}
