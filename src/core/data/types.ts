export const SAVED_GESTURES = ['tap', 'up', 'down', 'holdStart', 'holdEnd'] as const;
/** At most this many gestures are kept for the minute in progress. */
export const MAX_SAVED_GESTURES = 200;

/** A gesture the player made in the active minute, `t` ms after it started. */
export interface SavedGesture {
	gesture: (typeof SAVED_GESTURES)[number];
	t: number;
}

export interface Settings {
	reminders: number[];
	disabledGames: string[];
}

export interface LogEntry {
	at: number;
	game: string;
	shared: boolean;
	n: number | null;
}

/** Everything that survives a restart, stored as one JSON string. */
export interface SavedData {
	uid: string;
	days: string[];
	log: LogEntry[];
	total: number;
	settings: Settings;
	bag: string[];
	lastGame: string | null;
	handledSlot: number;
	focus: { endsAt: number; minutes: number; done?: boolean } | null;
	/** The minute in progress, so a reload can pick it up again. */
	active: { startsAt: number; joinedAt: number; shared: boolean; gameId: string; gestures: SavedGesture[] } | null;
}
