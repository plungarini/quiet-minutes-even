import { describe, expect, it, vi } from 'vitest';
import { SlotRoom } from '../../server/index';
import { minute, send } from '../support/backend';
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

describe('late connections to a room', () => {
	it('lets a participant back in and refuses a stranger', async () => {
		const kv = new Map<string, unknown>();
		const ctx = {
			setWebSocketAutoResponse: vi.fn(),
			acceptWebSocket: () => {},
			storage: {
				list: async () => new Map([...kv].filter(([k]) => k.startsWith('p:'))),
				put: async (entries: object) => Object.entries(entries).forEach(([k, v]) => kv.set(k, v)),
				get: async (k: string) => kv.get(k),
				getAlarm: async () => 1,
			},
			getWebSockets: () => [],
		};
		vi.stubGlobal('WebSocketPair', class { 0 = {}; 1 = { send: () => {} }; });
		// Node's Response cannot carry status 101.
		vi.stubGlobal(
			'Response',
			class {
				status: number;
				constructor(_body: unknown, init?: { status?: number }) {
					this.status = init?.status ?? 200;
				}
			},
		);
		const room = new SlotRoom(ctx as never, {} as never);
		const join = async (id: string, late = false) => (await room.fetch({ url: `http://x/room/1?slot=1&id=${id}${late ? '&rejoin=1' : ''}` } as Request)).status;

		expect(await join('participant-1')).toBe(101);
		expect(await join('participant-1', true)).toBe(101);
		expect(await join('stranger-0001', true)).toBe(409);
		expect([...kv.keys()].filter((k) => k.startsWith('p:'))).toEqual(['p:participant-1']);
	});
});

describe('room broadcast', () => {
	it('sends the count on every tick, changed or not, then once more before closing', async () => {
		const ws = { send: vi.fn(), close: vi.fn() };
		const ctx = {
			setWebSocketAutoResponse: vi.fn(),
			getWebSockets: () => [ws],
			storage: {
				get: async () => 1,
				list: async () => new Map([['p:participant-1', 1]]),
				setAlarm: async () => {},
				deleteAll: async () => {},
			},
		};
		const room = new SlotRoom(ctx as never, {} as never);
		const clock = vi.spyOn(Date, 'now').mockReturnValue(3_600_000);
		await room.alarm();
		await room.alarm();
		expect(ws.send).toHaveBeenCalledTimes(2);
		expect(ws.close).not.toHaveBeenCalled();
		clock.mockReturnValue(3_600_000 + 65_000);
		await room.alarm();
		expect(ws.send).toHaveBeenLastCalledWith('{"type":"count","n":1}');
		expect(ws.send).toHaveBeenCalledTimes(3);
		expect(ws.close).toHaveBeenCalledWith(1000, 'minute over');
		clock.mockRestore();
	});
});

describe('room heartbeat', () => {
	it('lets the runtime answer "ping" with "pong" without waking the room', () => {
		const setWebSocketAutoResponse = vi.fn();
		new SlotRoom({ setWebSocketAutoResponse } as never, {} as never);
		const [pair] = setWebSocketAutoResponse.mock.calls[0];
		expect([pair.request, pair.response]).toEqual(['ping', 'pong']);
	});
});

describe('room ownership', () => {
	const setup = () => {
		const kv = new Map<string, unknown>();
		const sockets: { tag: string; close: ReturnType<typeof vi.fn>; send: ReturnType<typeof vi.fn> }[] = [];
		const ctx = {
			setWebSocketAutoResponse: vi.fn(),
			acceptWebSocket: () => {},
			getWebSockets: (tag: string) => sockets.filter((s) => s.tag === tag),
			getTags: (ws: { tag: string }) => [ws.tag],
			storage: {
				list: async () => new Map([...kv].filter(([k]) => k.startsWith('p:'))),
				put: async (entries: object) => Object.entries(entries).forEach(([k, v]) => kv.set(k, v)),
				delete: async (k: string) => kv.delete(k),
				get: async (k: string) => kv.get(k),
				getAlarm: async () => 1,
			},
		};
		vi.stubGlobal('WebSocketPair', class { 0 = {}; 1 = { send: vi.fn() }; });
		vi.stubGlobal('Response', class { status: number; constructor(_b: unknown, init?: { status?: number }) { this.status = init?.status ?? 200; } });
		const room = new SlotRoom(ctx as never, {} as never);
		const join = async (id: string, token = '') => (await room.fetch({ url: `http://x/room/1?slot=1&id=${id}${token ? `&token=${token}` : ''}` } as Request)).status;
		const owner = (id: string) => kv.get(`p:${id}`) as string;
		const socket = (tag: string) => {
			const s = { tag, close: vi.fn(), send: vi.fn() };
			sockets.push(s);
			return s;
		};
		const leave = (ws: object, token?: string) => room.webSocketMessage(ws as never, JSON.stringify({ type: 'leave', token }));
		return { join, owner, socket, leave, kv };
	};

	it('issues a token per join and only its holder may reconnect or leave', async () => {
		const { join, owner, socket, leave, kv } = setup();
		expect(await join('participant-1')).toBe(101);
		const token = owner('participant-1');
		expect(token).toMatch(/^[0-9a-f-]{36}$/);
		// Wrong token: 403, nothing changes.
		expect(await join('participant-1', 'guess')).toBe(403);
		expect(owner('participant-1')).toBe(token);
		// Right token: takes over the old socket.
		const old = socket('participant-1');
		expect(await join('participant-1', token)).toBe(101);
		expect(old.close).toHaveBeenCalledWith(4000, 'replaced');
		expect(owner('participant-1')).toBe(token);
		// A leave with the wrong or no token changes nothing; the right one removes the id.
		const ws = socket('participant-1');
		await leave(ws, 'wrong');
		await leave(ws);
		expect(ws.close).toHaveBeenCalledWith(4403, 'forbidden');
		expect(kv.has('p:participant-1')).toBe(true);
		await leave(ws, token);
		expect(kv.has('p:participant-1')).toBe(false);
	});

	it('treats an id without a token as a new participant only once the stored one is gone', async () => {
		const { join, owner, leave, socket } = setup();
		await join('participant-1');
		const first = owner('participant-1');
		expect(await join('participant-1')).toBe(101); // present: no new token, no ownership
		expect(owner('participant-1')).toBe(first);
		await leave(socket('participant-1'), first);
		expect(await join('participant-1')).toBe(101);
		expect(owner('participant-1')).not.toBe(first);
	});
});
