/** Development only: the fake-clock shift for `?clock=HH:MM:SS`, kept across reloads of the same value. */
const KEY = 'qm.devclock';

export function devClockShift(
	query: string | null,
	nowMs: number,
	storage: Pick<Storage, 'getItem' | 'setItem'>,
): number | null {
	if (!query) return null;
	try {
		const saved = JSON.parse(storage.getItem(KEY) ?? 'null') as { query?: unknown; shift?: unknown } | null;
		if (saved?.query === query && typeof saved.shift === 'number' && Number.isFinite(saved.shift)) return saved.shift;
	} catch {
		// unreadable: compute it again
	}
	const [h, m, s] = query.split(':').map(Number);
	const target = new Date(nowMs);
	target.setHours(h || 0, m || 0, s || 0, 0);
	const shift = target.getTime() - nowMs;
	try {
		storage.setItem(KEY, JSON.stringify({ query, shift }));
	} catch {
		// private mode: the shift just will not survive a reload
	}
	return shift;
}
