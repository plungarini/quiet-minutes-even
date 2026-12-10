import { DEFAULT_REMINDERS, ID_PATTERN } from '../../../server/shared/rules';
import { MAX_SAVED_GESTURES, SAVED_GESTURES, type SavedData, type SavedGesture } from './types';

const MINUTE_LIMIT_MS = 60_000;

const newId = () => crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

export function freshData(): SavedData {
	return {
		uid: newId(),
		days: [],
		log: [],
		total: 0,
		settings: { reminders: [...DEFAULT_REMINDERS], disabledGames: [] },
		bag: [],
		lastGame: null,
		handledSlot: 0,
		focus: null,
		active: null,
	};
}

/** Tolerates missing or damaged storage: anything unreadable falls back field by field. */
export function parseData(raw: string | null | undefined): SavedData {
	const base = freshData();
	if (!raw) return base;
	try {
		const saved = JSON.parse(raw) as Partial<SavedData>;
		const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
		const focus = saved.focus;
		const a = saved.active;
		const active =
			a && Number.isFinite(a.startsAt) && Number.isFinite(a.joinedAt) && typeof a.gameId === 'string' ?
				{ startsAt: a.startsAt, joinedAt: a.joinedAt, shared: a.shared === true, gameId: a.gameId, gestures: parseGestures(a.gestures) }
			:	null;
		return {
			uid: typeof saved.uid === 'string' && ID_PATTERN.test(saved.uid) ? saved.uid : base.uid,
			days: strings(saved.days),
			log: Array.isArray(saved.log) ? saved.log.filter((e) => typeof e?.at === 'number') : [],
			total: Number.isFinite(saved.total) ? saved.total! : 0,
			settings: {
				reminders: Array.isArray(saved.settings?.reminders) ?
					saved.settings.reminders.filter((h) => Number.isInteger(h) && h >= 0 && h < 24)
				:	base.settings.reminders,
				disabledGames: strings(saved.settings?.disabledGames),
			},
			bag: strings(saved.bag),
			lastGame: typeof saved.lastGame === 'string' ? saved.lastGame : null,
			handledSlot: Number.isFinite(saved.handledSlot) ? saved.handledSlot! : 0,
			focus: focus && Number.isFinite(focus.endsAt) && Number.isFinite(focus.minutes) ? focus : null,
			active,
		};
	} catch {
		return base;
	}
}

/** Keeps only well-formed gestures inside the minute, in order, and no more than the cap. */
function parseGestures(raw: unknown): SavedGesture[] {
	if (!Array.isArray(raw)) return [];
	const out: SavedGesture[] = [];
	for (const g of raw) {
		if (out.length >= MAX_SAVED_GESTURES) break;
		const gesture = (g as SavedGesture | null)?.gesture;
		const t = (g as SavedGesture | null)?.t;
		if (!gesture || !SAVED_GESTURES.includes(gesture) || typeof t !== 'number' || !Number.isFinite(t) || t < 0 || t > MINUTE_LIMIT_MS) continue;
		out.push({ gesture, t: Math.round(t) });
	}
	return out;
}
