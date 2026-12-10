export interface CompletedMinute {
	/** Start of the minute, server time. */
	at: number;
	shared: boolean;
	game: string;
}

export interface Totals {
	minutes24h: number;
	people24h: number;
	minutes7d: number;
}

/** `token` is issued once per join and proves ownership of the id: it is sent again on reconnect and with `leave`. */
export type RoomMessage = { type: 'count'; n: number } | { type: 'token'; token: string } | { type: 'leave'; token?: string };

export type MinuteRejectionReason = 'malformed' | 'too_old' | 'in_future' | 'batch_limit' | 'daily_cap';

export interface MinuteRejection {
	/** Position in the posted `items`. */
	index: number;
	reason: MinuteRejectionReason;
}

/** Body of a `POST /minutes` answer. Clients may ignore it: any 2xx still means "batch received". */
export interface MinutesResult {
	/** Stored now. */
	accepted: number;
	/** Already counted before (same id and hour): a retry, not an error. */
	duplicate: number;
	rejected: number;
	/** At most 50 entries. */
	rejections: MinuteRejection[];
}
