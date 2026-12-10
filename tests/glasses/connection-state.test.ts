import { afterEach, describe, expect, it, vi } from 'vitest';
import { HOUR_MS } from '../../server/shared/time';
import { freshData } from '../../src/core/data';
import { buildView } from '../../src/glasses/screens';
import { Room } from '../../src/net/room';
import { make } from '../support/leftovers';

describe('connection state', () => {
	it('says nothing about offline while connecting, and offline only when it is', () => {
		const { c, room } = make(HOUR_MS - 59_000, { ...freshData(), handledSlot: 0 }, 'connecting');
		c.tick();
		let v = buildView(c);
		expect(v.header).not.toContain('offline');
		expect(v.footer).toContain('everyone together');
		(room as { status: string }).status = 'offline';
		v = buildView(c);
		expect(v.header).toContain('offline');
		expect(v.footer).toContain('On your own');
	});

	describe('room client', () => {
		class FakeSocket {
			static CONNECTING = 0;
			static OPEN = 1;
			static all: FakeSocket[] = [];
			readyState = 0;
			onmessage?: (e: { data: string }) => void;
			onclose?: (e: { code: number }) => void;
			send = vi.fn();
			close = vi.fn();
			constructor() {
				FakeSocket.all.push(this);
			}
		}
		afterEach(() => {
			FakeSocket.all = [];
			vi.useRealTimers();
			vi.unstubAllGlobals();
		});
		it('is connecting until the first count, offline after a failure or a long wait', () => {
			vi.useFakeTimers();
			vi.stubGlobal('WebSocket', FakeSocket);
			const room = new Room('http://x');
			room.join(0, 'u');
			expect(room.status).toBe('connecting');
			vi.advanceTimersByTime(3_000);
			expect(room.status).toBe('connecting');
			FakeSocket.all[0].onmessage!({ data: JSON.stringify({ type: 'count', n: 2 }) });
			expect(room.status).toBe('online');
			FakeSocket.all[0].onclose!({ code: 1006 });
			expect(room.status).toBe('offline');
			room.join(1, 'u');
			expect(room.status).toBe('connecting');
			vi.advanceTimersByTime(7_000);
			expect(room.status).toBe('offline');
		});
	});
});
