import { describe, expect, it, vi } from 'vitest';
import app from '../../server/index';
import { resetRateLimits } from '../../server/lib/ratelimit';
import { DAY, HOUR, MINUTE, RID, at, column, db, env, minute, poll, register, send, totals } from '../support/backend';
import { useBackend } from '../support/backend';

vi.mock('cloudflare:workers', () => ({
	DurableObject: class {
		constructor(
			protected ctx: unknown,
			protected env: unknown,
		) {}
	},
}));

useBackend();

describe('retention', () => {
	it('caches totals for one minute', async () => {
		await send('/minutes', 'person-one', [minute()]);
		expect(await totals()).toEqual({ minutes24h: 1, people24h: 1, minutes7d: 1 });
		await send('/minutes', 'person-two', [minute()]);
		vi.advanceTimersByTime(MINUTE - 1);
		expect(await totals()).toMatchObject({ minutes24h: 1 });
		vi.advanceTimersByTime(1);
		expect(await totals()).toEqual({ minutes24h: 2, people24h: 2, minutes7d: 2 });
	});

	it('counts a resent minute once and prunes minutes after 8 days, at most hourly', async () => {
		const first = minute();
		await send('/minutes', 'person-one', [first, first]);
		await send('/minutes', 'person-one', [first]);
		expect(column('SELECT at FROM minutes')).toHaveLength(1);

		vi.advanceTimersByTime(8 * DAY - 10 * MINUTE);
		await send('/minutes', 'person-two', [minute()]);
		expect(column('SELECT at FROM minutes')).toHaveLength(2);
		vi.advanceTimersByTime(20 * MINUTE); // past 8 days, but purged 20 minutes ago
		await send('/minutes', 'person-two', []);
		expect(column('SELECT at FROM minutes')).toHaveLength(2);
		vi.advanceTimersByTime(40 * MINUTE);
		await send('/minutes', 'person-two', []);
		expect(column('SELECT id FROM minutes')).toEqual(['person-two']);
	});

	it('refreshes `seen` daily and purges recipients unused for 60 days', async () => {
		const seen = () => column(`SELECT seen FROM recipients WHERE rid = '${RID}'`)[0];
		const start = Date.now();
		await register('reminders=9');
		await register('reminders=9', 'abandoned-recipient');

		vi.advanceTimersByTime(HOUR);
		await register('reminders=9');
		expect(seen()).toBe(start);
		vi.advanceTimersByTime(DAY);
		await register('reminders=9');
		expect(seen()).toBe(Date.now());

		// With the widget off the Dashboard, notification polls alone keep a recipient alive.
		at('2027-01-20T11:58:00Z');
		await poll();
		expect(seen()).toBe(Date.now());

		at('2027-02-07T11:00:00Z'); // 61 days after the abandoned one registered
		await register('reminders=9', 'another-recipient');
		expect(column('SELECT rid FROM recipients ORDER BY rid')).toEqual([RID, 'another-recipient']);
	});
});

describe('protection against inflated counts', () => {
	it('counts one minute per id per hourly slot, and a resend of it stays a no-op', async () => {
		const slot = Math.floor(Date.now() / HOUR) * HOUR;
		const m = (offset: number) => ({ at: slot - HOUR + offset, shared: true, game: 'breathe' });
		await send('/minutes', 'person-one', [m(0), m(0), m(120_000), m(1_800_000)]);
		await send('/minutes', 'person-one', [m(0)]);
		expect(column('SELECT at FROM minutes')).toEqual([slot - HOUR]);
		await send('/minutes', 'person-one', [{ at: slot - 2 * HOUR, shared: true, game: 'breathe' }]);
		await send('/minutes', 'person-two', [m(0)]);
		expect(column('SELECT id FROM minutes ORDER BY id, at')).toEqual(['person-one', 'person-one', 'person-two']);
	});

	it('cannot be inflated by many posts from one id', async () => {
		for (let i = 0; i < 20; i++) await send('/minutes', 'person-one', [{ at: Date.now() - 2 * MINUTE - i * 1000, shared: true, game: 'breathe' }]);
		expect(column('SELECT at FROM minutes')).toHaveLength(1);
	});

	it('takes at most 24 minutes from one batch', async () => {
		const items = Array.from({ length: 50 }, (_, i) => ({ at: Date.now() - 2 * MINUTE - i * HOUR, shared: true, game: 'breathe' }));
		await send('/minutes', 'person-one', items);
		expect(column('SELECT at FROM minutes')).toHaveLength(24);
	});

	it('limits minute submissions per address with a 429, and others are unaffected', async () => {
		const post = (ip: string, i: number) =>
			app.request('/minutes', { method: 'POST', headers: { 'CF-Connecting-IP': ip }, body: JSON.stringify({ id: `person-${i}00`, items: [minute()] }) }, env);
		const statuses: number[] = [];
		for (let i = 0; i < 125; i++) statuses.push((await post('203.0.113.9', i)).status);
		expect(statuses.filter((s) => s === 200)).toHaveLength(120);
		expect(statuses.slice(120)).toEqual([429, 429, 429, 429, 429]);
		expect((await post('203.0.113.10', 1)).status).toBe(200);
		vi.advanceTimersByTime(10 * MINUTE);
		expect((await post('203.0.113.9', 999)).status).toBe(200);
	});

	it('limits room joins per address', async () => {
		const ROOM = { idFromName: (n: string) => n, get: () => ({ fetch: async () => new Response('ok') }) };
		const join = (i: number) => app.request(`/room/${Math.floor(Date.now() / HOUR)}?id=fake-${String(i).padStart(6, '0')}`, { headers: { Upgrade: 'websocket', 'CF-Connecting-IP': '198.51.100.1' } }, { ROOM, ALLOW_ANY_SLOT: '1' });
		const statuses: number[] = [];
		for (let i = 0; i < 500; i++) statuses.push((await join(i)).status);
		expect(statuses.filter((s) => s === 200)).toHaveLength(120);
		expect(statuses.filter((s) => s === 429)).toHaveLength(380);
		vi.advanceTimersByTime(MINUTE);
		expect((await join(1)).status).toBe(200);
	});
});

describe('durable limits and minute results', () => {
	const post = (id: string, items: object[], ip = '203.0.113.50') =>
		app.request('/minutes', { method: 'POST', headers: { 'CF-Connecting-IP': ip }, body: JSON.stringify({ id, items }) }, env);
	const body = async (r: Response) => (await r.json()) as { accepted: number; duplicate: number; rejected: number; rejections: { index: number; reason: string }[] };

	it('reports accepted, duplicate and rejected minutes with a reason each', async () => {
		const ok = minute(2 * MINUTE);
		const result = await body(
			await post('person-one', [ok, ok, { ...minute(), at: Date.now() + 30 * MINUTE }, { ...minute(), at: Date.now() - 9 * DAY }, { at: 'x' }, null]),
		);
		expect(result).toEqual({
			accepted: 1,
			duplicate: 1,
			rejected: 4,
			rejections: [
				{ index: 2, reason: 'in_future' },
				{ index: 3, reason: 'too_old' },
				{ index: 4, reason: 'malformed' },
				{ index: 5, reason: 'malformed' },
			],
		});
		expect(await body(await post('person-one', [ok]))).toMatchObject({ accepted: 0, duplicate: 1, rejected: 0 });
	});

	it('reports items past the batch limits', async () => {
		const items = Array.from({ length: 60 }, (_, i) => ({ at: Date.now() - 2 * MINUTE - i * HOUR, shared: true, game: 'breathe' }));
		const result = await body(await post('person-one', items));
		expect(result.accepted).toBe(24);
		expect(result.rejected).toBe(36);
		expect(result.rejections.every((r) => r.reason === 'batch_limit')).toBe(true);
	});

	it('caps counted minutes per address per day, whatever the ids, and keeps retries free', async () => {
		let accepted = 0;
		let capped = 0;
		for (let i = 0; i < 110; i++) {
			const r = await body(await post(`person-${i}00`, [minute(), { ...minute(), at: Date.now() - 3 * HOUR - 2 * MINUTE }]));
			accepted += r.accepted;
			capped += r.rejections.filter((x) => x.reason === 'daily_cap').length;
		}
		expect(accepted).toBe(200);
		expect(capped).toBe(20);
		expect(column('SELECT id FROM minutes')).toHaveLength(200);
		// An already counted minute is not refused at the cap.
		expect(await body(await post('person-000', [minute()]))).toMatchObject({ duplicate: 1, rejected: 0 });
		// Another address is unaffected; the next UTC day starts fresh.
		expect((await body(await post('other-person', [minute()], '203.0.113.51'))).accepted).toBe(1);
		vi.advanceTimersByTime(DAY);
		expect((await body(await post('late-person', [minute()]))).accepted).toBe(1);
	});

	it('shares the limit across isolates, stores only a salted hash, and purges old rows', async () => {
		await post('person-one', [minute()], '198.51.100.77');
		expect(JSON.stringify(db.prepare('SELECT * FROM rate').all())).not.toContain('198.51.100.77');
		const keys = column('SELECT k FROM rate') as string[];
		expect(keys.some((k) => k.startsWith('minutes:')) && keys.some((k) => k.startsWith('mins:'))).toBe(true);
		resetRateLimits(); // a fresh isolate has empty memory
		for (let i = 0; i < 119; i++) await post(`person-${i}00`, [], '198.51.100.77');
		expect((await post('person-x00', [], '198.51.100.77')).status).toBe(429);
		vi.advanceTimersByTime(2 * DAY);
		await post('person-y00', [], '198.51.100.78');
		expect(column('SELECT k FROM rate').length).toBeLessThanOrEqual(3);
	});

	it('limits widget requests per address', async () => {
		const get = () => app.request('/widget', { headers: { 'CF-Connecting-IP': '203.0.113.60' } }, env);
		for (let i = 0; i < 300; i++) expect((await get()).status).toBe(200);
		expect((await get()).status).toBe(429);
	});
});
