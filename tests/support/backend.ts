import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, expect, vi } from 'vitest';
import app, { Stats } from '../../server/index';
import { resetRateLimits } from '../../server/lib/ratelimit';

export const MINUTE = 60_000;
export const HOUR = 3_600_000;
export const DAY = 86_400_000;
export const at = (iso: string) => vi.setSystemTime(new Date(iso));

export let db: DatabaseSync;
export let env: { STATS: unknown };

/** Registers the fixture's hooks: call once at the top of a test file. */
export function useBackend() {
beforeEach(() => {
	vi.useFakeTimers();
	resetRateLimits();
	vi.stubGlobal('WebSocketRequestResponsePair', class { constructor(public request: string, public response: string) {} });
	at('2026-12-08T11:00:00Z');
	db = new DatabaseSync(':memory:');
	const sql = {
		exec(query: string, ...args: (string | number | null)[]) {
			// Only the schema is multi-statement; prepare() would run just its first statement.
			const rows = query.includes('CREATE TABLE') ? (db.exec(query), []) : db.prepare(query).all(...args);
			return {
				toArray: () => rows,
				one: () => {
					if (rows.length !== 1) throw new Error(`expected one row, got ${rows.length}`);
					return rows[0];
				},
			};
		},
	};
	const stats = new Stats({ storage: { sql } } as never, {} as never);
	env = { STATS: { idFromName: (name: string) => name, get: () => stats } };
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});
}

export const column = (query: string) => db.prepare(query).all().map((row) => Object.values(row)[0]);
export const RID = '3f9c2a7be1d04c58a6b0f4e2d917c83a';
export const register = (query: string, rid = RID) => app.request(`/widget?${query}`, { headers: { 'X-EvenHub-Recipient-Id': rid } }, env);
export type Notification = { id: string; title: string; description: string } | null;
export const poll = async (receivedIds: string[] = [], rid = RID) => {
	const response = await app.request(
		'/notifications',
		{ method: 'POST', headers: { 'X-EvenHub-Recipient-Id': rid, 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify({ receivedIds }) },
		env,
	);
	expect(response.status).toBe(200);
	expect(response.headers.get('Cache-Control')).toBe('no-store');
	return ((await response.json()) as { notification: Notification }).notification;
};
export const send = (path: '/minutes', id: string, items: object[]) => app.request(path, { method: 'POST', body: JSON.stringify({ id, items }) }, env);
export const minute = (ago = 2 * MINUTE) => ({ at: Date.now() - ago, shared: true, game: 'breathe' });
export const totals = async () => (await app.request('/totals', {}, env)).json();

