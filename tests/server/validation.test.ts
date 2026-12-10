import { describe, expect, it, vi } from 'vitest';
import { dueNotification, liveStreak, parseHours, parseTz, widgetText } from '../../server/lib/glance';
import app, { SlotRoom } from '../../server/index';
import { computeStreak, widgetStreak } from '../../server/shared/streak';
import { shiftDay } from '../../server/shared/time';
import { parseBatch, validMinutes } from '../../server/lib/validate';

vi.mock('cloudflare:workers', () => ({
	DurableObject: class {
		constructor(
			protected ctx: unknown,
			protected env: unknown,
		) {}
	},
}));

vi.stubGlobal('WebSocketRequestResponsePair', class { constructor(public request: string, public response: string) {} });

const now = Date.parse('2026-12-08T11:58:00Z');
const totals = { minutes24h: 12, people24h: 5, minutes7d: 40 };

describe('widget text', () => {
	it('shows local time, a live streak and reminders within the byte budget', () => {
		const text = widgetText(new URLSearchParams('tz=60&streak=4&afterMiss=4&lastDay=2026-12-07&reminders=9,13,17'), totals, now);
		expect(text).toEqual({ next: 'Shared minute 13:00', streak: 'Streak 4 days', community: '12 minutes in the last 24 h', reminders: 'Reminders 09:00  13:00  17:00' });
		for (const value of Object.values(text)) expect(Buffer.byteLength(value)).toBeLessThanOrEqual(512);
	});
	it('drops a streak that has lapsed', () => {
		expect(liveStreak(4, 3, '2026-12-07', '2026-12-08')).toBe(4);
		expect(liveStreak(4, 3, '2026-12-06', '2026-12-08')).toBe(3);
		expect(liveStreak(4, 3, '2026-12-05', '2026-12-08')).toBe(0);
		expect(liveStreak(4, 3, 'none', '2026-12-08')).toBe(0);
	});
	it('shows the same streak as the app on every later day, for any history', () => {
		// Every pattern of done and missed days over the twelve days before the last minute.
		const last = '2026-12-07';
		for (let pattern = 0; pattern < 4096; pattern++) {
			const days = [last, ...Array.from({ length: 12 }, (_, i) => i).filter((i) => pattern & (1 << i)).map((i) => shiftDay(last, -i - 1))];
			const sent = widgetStreak(days)!;
			for (let later = 0; later <= 4; later++) {
				const today = shiftDay(last, later);
				expect(liveStreak(sent.streak, sent.afterMiss, sent.lastDay, today), `${pattern} +${later}`).toBe(computeStreak(days, today));
			}
		}
	});
	it('drops the days before an older miss once a new miss uses the allowance', () => {
		const days = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-05', '2026-12-06'];
		expect(widgetStreak(days)).toEqual({ lastDay: '2026-12-06', streak: 5, afterMiss: 2 });
		expect(widgetStreak([])).toBeNull();
	});
	it('summarises a long reminder list so it stays on one line', () => {
		expect(widgetText(new URLSearchParams('reminders=8,9,10,11,12'), totals, now).reminders).toBe('5 reminders a day');
	});
	it('ignores an impossible date or a non-finite number instead of failing', () => {
		expect(liveStreak(4, 3, '2026-99-99', '2026-12-08')).toBe(0);
		expect(liveStreak(4, 3, '2026-02-31', '2026-03-01')).toBe(0);
		expect(liveStreak(Infinity, 3, '2026-12-07', '2026-12-08')).toBe(0);
		expect(widgetText(new URLSearchParams('lastDay=2026-99-99&streak=4&afterMiss=4'), totals, now).streak).toBe('Start a streak today');
		expect(widgetText(new URLSearchParams('lastDay=2026-12-07&streak=Infinity&afterMiss=Infinity'), totals, now).streak).toBe('Start a streak today');
	});
	it('ignores junk parameters', () => {
		expect(parseTz('9999')).toBe(0);
		expect(parseHours('9,abc,31,13')).toEqual([9, 13]);
		expect(widgetText(new URLSearchParams(), { ...totals, minutes24h: 0 }, now).community).toBe('No minutes yet. Be the first.');
	});
});

describe('notifications', () => {
	const recipient = { tz: 60, reminders: [13], acked: '' };
	it('is due just before a reminder hour', () => expect(dueNotification(recipient, now)?.description).toContain('Shared minute at 13:00, in 2 min'));
	it('is not repeated once acknowledged', () => {
		const first = dueNotification(recipient, now)!;
		expect(dueNotification({ ...recipient, acked: first.id }, now)).toBeNull();
	});
	it('is not repeated when its id is anywhere in the acknowledged list', () => {
		const id = dueNotification(recipient, now)!.id;
		expect(dueNotification({ ...recipient, acked: `qm-1,${id},qm-2` }, now)).toBeNull();
	});
	it('stays silent at other times and other hours', () => {
		expect(dueNotification(recipient, now - 10 * 60_000)).toBeNull();
		expect(dueNotification({ ...recipient, reminders: [9] }, now)).toBeNull();
	});
});

describe('input validation', () => {
	it('rejects bad batches', () => {
		expect(parseBatch('nope')).toBeNull();
		expect(parseBatch('{"id":"x","items":[]}')).toBeNull();
		expect(parseBatch('{"id":"abcdef12-34","items":[]}')).not.toBeNull();
	});
	it('caps how many minutes one batch can carry', () => {
		const items = Array.from({ length: 50 }, (_, i) => ({ at: now - 120_000 - i * 3_600_000, shared: true, game: 'breathe' }));
		expect(validMinutes(items, now)).toHaveLength(24);
	});
	it('only accepts finished, recent minutes', () => {
		const at = now - 120_000;
		expect(validMinutes([{ at, shared: true, game: 'breathe' }, { at: now + 60_000, shared: true, game: 'breathe' }, null], now)).toHaveLength(1);
	});
});

describe('joining a room', () => {
	const HOUR = 3_600_000;
	const join = async (sinceStart: number) => {
		let forwarded: URL | null = null;
		const ROOM = { idFromName: (name: string) => name, get: () => ({ fetch: (r: Request) => ((forwarded = new URL(r.url)), new Response('ok')) }) };
		vi.spyOn(Date, 'now').mockReturnValue(1000 * HOUR + sinceStart);
		const response = await app.request('/room/1000?id=abcdef12-34&rejoin=1', { headers: { Upgrade: 'websocket' } }, { ROOM });
		vi.restoreAllMocks();
		return { status: response.status, rejoin: (forwarded as URL | null)?.searchParams.has('rejoin') };
	};

	it('marks late connections and refuses them once the room has closed', async () => {
		expect(await join(10_000)).toEqual({ status: 200, rejoin: false });
		// A phone that was offline at the top of the hour may still join until 30 s in.
		expect(await join(17_500)).toEqual({ status: 200, rejoin: false });
		expect(await join(30_000)).toEqual({ status: 200, rejoin: false });
		expect(await join(30_001)).toEqual({ status: 200, rejoin: true });
		expect(await join(40_000)).toEqual({ status: 200, rejoin: true });
		expect(await join(66_000)).toEqual({ status: 409, rejoin: undefined });
	});
	it('refuses a late id that is not a participant', async () => {
		const ctx = { setWebSocketAutoResponse: vi.fn(), storage: { list: async () => new Map([['p:someone-else', 1]]) } };
		const room = new SlotRoom(ctx as never, {} as never);
		const response = await room.fetch(new Request('http://x/room/1000?slot=1000&id=abcdef12-34&rejoin=1'));
		expect(response.status).toBe(409);
	});
});
