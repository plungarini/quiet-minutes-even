import type { Env } from '../types';

/**
 * Two layers. This file's in-memory counter is a cheap pre-check that turns away a flood from one isolate
 * without touching storage. The authority is a fixed-window counter in the Stats Durable Object (SQLite), shared
 * by all isolates and keyed by a salted hash of the address, never the address itself.
 *
 * The in-memory layer is per isolate: it slows down a script but is not a guarantee on its own.
 */
const windows = new Map<string, { start: number; n: number }>();
const MAX_KEYS = 5_000;

/** Counts one hit and says whether it is within `limit` hits per `windowMs` for this key. */
export function allow(key: string, limit: number, windowMs: number, now: number = Date.now()): boolean {
	const entry = windows.get(key);
	if (!entry || now - entry.start >= windowMs) {
		if (windows.size >= MAX_KEYS) {
			for (const [k, v] of windows) if (now - v.start >= windowMs) windows.delete(k);
			if (windows.size >= MAX_KEYS) windows.clear();
		}
		windows.set(key, { start: now, n: 1 });
		return true;
	}
	entry.n++;
	return entry.n <= limit;
}

export const resetRateLimits = (): void => windows.clear();

const DEFAULT_SALT = 'quiet-minutes-local-salt';

/** Salted SHA-256 of the address, shortened: enough to tell sources apart, useless to recover an address. */
export async function hashIp(ip: string, salt: string = DEFAULT_SALT): Promise<string> {
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}|${ip}`));
	return [...new Uint8Array(digest).slice(0, 12)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * True when this address is over `limit` hits per `windowMs` for `kind`. Fails open if the shared counter is
 * unreachable: a limiter outage must not take the app down.
 */
export async function overLimit(env: Env, kind: string, ip: string, limit: number, windowMs: number, now: number = Date.now()): Promise<boolean> {
	if (!allow(`${kind}:${ip}`, limit, windowMs, now)) return true;
	try {
		const key = `${kind}:${await hashIp(ip, env.RATE_SALT || DEFAULT_SALT)}`;
		const stats = env.STATS.get(env.STATS.idFromName('global'));
		return !(await stats.rateHit(key, limit, windowMs, now));
	} catch {
		return false;
	}
}
