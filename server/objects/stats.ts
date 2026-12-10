import { DurableObject } from 'cloudflare:workers';
import { COUNTED_MINUTES_PER_IP_PER_DAY } from '../lib/limits';
import type { CompletedMinute, MinuteRejection, MinutesResult, Totals } from '../shared/protocol';
import { HOUR_MS } from '../shared/time';
import type { Env } from '../types';

const DAY_MS = 86_400_000;
const RETENTION_MS = 60 * DAY_MS;
/** Totals look back 7 days; the extra day is margin. */
const MINUTES_RETENTION_MS = 8 * DAY_MS;
const PURGE_EVERY_MS = 3_600_000;
const MAX_ACKED = 8;
const RATE_PURGE_EVERY_MS = 600_000;
const MAX_LISTED_REJECTIONS = 50;

export interface Recipient {
	tz: number;
	reminders: number[];
}

/** One instance holds anonymous completions and notification recipients. */
export class Stats extends DurableObject<Env> {
	private cached: { at: number; totals: Totals } | null = null;
	private minutesPurgedAt = 0;
	private ratePurgedAt = 0;

	constructor(ctx: DurableObjectState, env: Env) {
		super(ctx, env);
		ctx.storage.sql.exec(`
			CREATE TABLE IF NOT EXISTS minutes (id TEXT, at INTEGER, shared INTEGER, game TEXT, PRIMARY KEY (id, at));
			CREATE INDEX IF NOT EXISTS minutes_at ON minutes (at);
			CREATE TABLE IF NOT EXISTS rate (k TEXT, w INTEGER, n INTEGER, exp INTEGER, PRIMARY KEY (k, w));
			CREATE TABLE IF NOT EXISTS recipients (rid TEXT PRIMARY KEY, tz INTEGER, reminders TEXT, acked TEXT, seen INTEGER);
		`);
	}

	/**
	 * Fixed-window counter shared by every isolate. `key` holds a salted hash of the address, never the address.
	 * A refused hit is not written, so a flood costs reads only. Returns whether the hit is within `limit`.
	 */
	rateHit(key: string, limit: number, windowMs: number, now: number = Date.now()): boolean {
		const w = Math.floor(now / windowMs);
		const [row] = this.ctx.storage.sql.exec<{ n: number }>('SELECT n FROM rate WHERE k = ? AND w = ?', key, w).toArray();
		if (row && row.n >= limit) return false;
		this.bumpRate(key, w, (w + 1) * windowMs, 1);
		this.purgeRate(now);
		return true;
	}

	private bumpRate(key: string, w: number, exp: number, by: number): void {
		this.ctx.storage.sql.exec(
			'INSERT INTO rate (k, w, n, exp) VALUES (?, ?, ?, ?) ON CONFLICT (k, w) DO UPDATE SET n = n + excluded.n',
			key,
			w,
			by,
			exp,
		);
	}

	private purgeRate(now: number): void {
		if (now - this.ratePurgedAt < RATE_PURGE_EVERY_MS) return;
		this.ratePurgedAt = now;
		this.ctx.storage.sql.exec('DELETE FROM rate WHERE exp < ?', now);
	}

	/**
	 * `ipKey` is the salted address hash; it caps how many minutes one source gets counted per UTC day.
	 * A minute already stored is a no-op that costs none of the cap, so retries stay idempotent.
	 */
	addMinutes(id: string, items: CompletedMinute[], ipKey?: string, rejections: MinuteRejection[] = [], indices?: number[]): MinutesResult {
		const now = Date.now();
		const day = Math.floor(now / DAY_MS);
		const capKey = ipKey ? `mins:${ipKey}` : null;
		let used = 0;
		if (capKey) used = this.ctx.storage.sql.exec<{ n: number }>('SELECT n FROM rate WHERE k = ? AND w = ?', capKey, day).toArray()[0]?.n ?? 0;
		const rejected = [...rejections];
		let accepted = 0;
		let duplicate = 0;
		items.forEach((m, index) => {
			// One counted minute per id per hourly slot; the same minute sent again is a no-op.
			const slot = Math.floor(m.at / HOUR_MS) * HOUR_MS;
			const taken = this.ctx.storage.sql.exec('SELECT 1 FROM minutes WHERE id = ? AND at >= ? AND at < ?', id, slot, slot + HOUR_MS).toArray();
			if (taken.length) {
				duplicate++;
				return;
			}
			if (used + accepted >= COUNTED_MINUTES_PER_IP_PER_DAY) {
				rejected.push({ index: indices?.[index] ?? index, reason: 'daily_cap' });
				return;
			}
			this.ctx.storage.sql.exec('INSERT OR IGNORE INTO minutes VALUES (?, ?, ?, ?)', id, m.at, m.shared ? 1 : 0, m.game);
			accepted++;
		});
		if (capKey && accepted) this.bumpRate(capKey, day, (day + 2) * DAY_MS, accepted);
		// At most hourly (and once after a restart), not on every request.
		if (Date.now() - this.minutesPurgedAt >= PURGE_EVERY_MS) {
			this.minutesPurgedAt = Date.now();
			this.ctx.storage.sql.exec('DELETE FROM minutes WHERE at < ?', this.minutesPurgedAt - MINUTES_RETENTION_MS);
		}
		return { accepted, duplicate, rejected: rejected.length, rejections: rejected.slice(0, MAX_LISTED_REJECTIONS) };
	}

	/** Totals scan a week of rows, so they are recomputed at most once a minute. */
	totals(now: number): Totals {
		if (this.cached && now - this.cached.at < 60_000) return this.cached.totals;
		const since = (ms: number) =>
			this.ctx.storage.sql.exec<{ minutes: number; people: number }>('SELECT COUNT(*) AS minutes, COUNT(DISTINCT id) AS people FROM minutes WHERE at >= ?', now - ms).one();
		const day = since(DAY_MS);
		const totals = { minutes24h: day.minutes, people24h: day.people, minutes7d: since(7 * DAY_MS).minutes };
		this.cached = { at: now, totals };
		return totals;
	}

	saveRecipient(rid: string, recipient: Recipient): void {
		// The widget asks every few minutes; only write when something changed or once a day.
		const [row] = this.ctx.storage.sql.exec<{ tz: number; reminders: string; seen: number }>('SELECT tz, reminders, seen FROM recipients WHERE rid = ?', rid).toArray();
		if (row && row.tz === recipient.tz && row.reminders === recipient.reminders.join(',') && Date.now() - row.seen < DAY_MS) return;
		this.ctx.storage.sql.exec(
			`INSERT INTO recipients (rid, tz, reminders, acked, seen) VALUES (?, ?, ?, '', ?)
			 ON CONFLICT (rid) DO UPDATE SET tz = excluded.tz, reminders = excluded.reminders, seen = excluded.seen`,
			rid,
			recipient.tz,
			recipient.reminders.join(','),
			Date.now(),
		);
		this.ctx.storage.sql.exec('DELETE FROM recipients WHERE seen < ?', Date.now() - RETENTION_MS);
	}

	/** Applies acknowledgments, marks the recipient as in use, then returns it. */
	recipient(rid: string, receivedIds: string[]): (Recipient & { acked: string }) | null {
		const rows = this.ctx.storage.sql
			.exec<{ tz: number; reminders: string; acked: string; seen: number }>('SELECT tz, reminders, acked, seen FROM recipients WHERE rid = ?', rid)
			.toArray();
		if (!rows.length) return null;
		const row = rows[0];
		// Every acknowledged id counts, whatever order the list comes in; the newest few are kept.
		const known = row.acked ? row.acked.split(',') : [];
		const acked = [...new Set([...known, ...receivedIds.filter((v) => /^[\w-]{1,40}$/.test(v))])].slice(-MAX_ACKED).join(',');
		if (acked !== row.acked || Date.now() - row.seen >= DAY_MS) this.ctx.storage.sql.exec('UPDATE recipients SET acked = ?, seen = ? WHERE rid = ?', acked, Date.now(), rid);
		return { tz: row.tz, reminders: row.reminders ? row.reminders.split(',').map(Number) : [], acked };
	}

}
