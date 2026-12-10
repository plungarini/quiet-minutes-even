import { afterEach, describe, expect, it, vi } from 'vitest';
import { Room } from '../../src/net/room';
import { FakeSocket } from '../support/socket';

describe('room watchdog', () => {
	afterEach(() => {
		FakeSocket.all = [];
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	it('pings, and reconnects after 40 s of silence', () => {
		vi.useFakeTimers();
		vi.stubGlobal('WebSocket', FakeSocket);
		const room = new Room('http://x');
		room.join(0, 'u');
		const first = FakeSocket.all[0];
		vi.advanceTimersByTime(16_000);
		expect(first.send).toHaveBeenCalledWith('ping');
		first.onmessage!({ data: 'pong' }); // not JSON, still counts as life
		vi.advanceTimersByTime(35_000);
		expect(FakeSocket.all).toHaveLength(1);
		vi.advanceTimersByTime(10_000);
		expect(first.close).toHaveBeenCalled();
		vi.advanceTimersByTime(4_000);
		expect(FakeSocket.all).toHaveLength(2);
		room.close();
	});
});
