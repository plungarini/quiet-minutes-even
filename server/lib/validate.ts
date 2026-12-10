import type { CompletedMinute, MinuteRejection } from '../shared/protocol';
import { ID_PATTERN } from '../shared/rules';
import { MINUTE_MS } from '../shared/time';

const MAX_AGE_MS = 7 * 86_400_000;
const short = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9-]{1,24}$/.test(v);

const MAX_ITEMS = 50;

/** `overflow` is how many items past the 50 read were dropped unseen. */
export function parseBatch(raw: string): { id: string; items: unknown[]; overflow: number } | null {
	if (raw.length > 20_000) return null;
	try {
		const { id, items } = JSON.parse(raw) as { id?: unknown; items?: unknown };
		return typeof id === 'string' && ID_PATTERN.test(id) && Array.isArray(items) ? { id, items: items.slice(0, MAX_ITEMS), overflow: Math.max(0, items.length - MAX_ITEMS) } : null;
	} catch {
		return null;
	}
}

/** A phone queues at most one minute per hour, so a longer batch is a script. */
const MAX_MINUTES_PER_BATCH = 24;

/** Sorts a batch into minutes to store and rejected ones, each with a short reason a client can act on. */
export function classifyMinutes(items: unknown[], now: number, overflow = 0): { valid: CompletedMinute[]; indices: number[]; rejections: MinuteRejection[] } {
	const valid: CompletedMinute[] = [];
	const indices: number[] = [];
	const rejections: MinuteRejection[] = [];
	items.forEach((raw, index) => {
		const m = raw as Partial<CompletedMinute> | null;
		const reason = !m || typeof m !== 'object' || !Number.isInteger(m.at) || typeof m.shared !== 'boolean' || !short(m.game)
			? 'malformed'
			: m.at! <= now - MAX_AGE_MS
				? 'too_old'
				: m.at! + MINUTE_MS > now + 5_000
					? 'in_future' // a phone clock that runs ahead lands here
					: valid.length >= MAX_MINUTES_PER_BATCH
						? 'batch_limit'
						: null;
		if (reason) rejections.push({ index, reason });
		else {
			valid.push(m as CompletedMinute);
			indices.push(index);
		}
	});
	for (let i = 0; i < overflow; i++) rejections.push({ index: MAX_ITEMS + i, reason: 'batch_limit' });
	return { valid, indices, rejections };
}

/** Only minutes that have actually finished, within the last week. */
export const validMinutes = (items: unknown[], now: number): CompletedMinute[] => classifyMinutes(items, now).valid;
