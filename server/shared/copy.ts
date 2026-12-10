/** Wording for the participant count. `n` includes the wearer; null means unknown. */
export function liveCountText(n: number | null): string {
	if (n === null) return 'offline';
	if (n <= 1) return 'just you so far';
	if (n === 2) return 'you and 1 other';
	return n < 10 ? `you and ${n - 1} others` : `${n} in this minute`;
}

export function resultCountText(n: number | null): string {
	if (n === null) return 'Offline: your minute still counts';
	if (n <= 1) return 'Just you this time';
	if (n === 2) return 'You and 1 other';
	return n < 10 ? `You and ${n - 1} others` : `You were one of ${n}`;
}

export function communityText(totals: { minutes24h: number; people24h: number } | null): string {
	if (!totals) return 'offline';
	if (!totals.minutes24h) return 'No minutes yet. Be the first.';
	const people = totals.people24h === 1 ? '1 person' : `${totals.people24h} people`;
	return `${plural(totals.minutes24h, 'minute')} by ${people}`;
}

export const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;
