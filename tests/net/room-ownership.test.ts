import { afterEach, describe, expect, it, vi } from 'vitest';
import { Room } from '../../src/net/room';
import { FakeSocket } from '../support/socket';

describe('room ownership end to end', () => {
	afterEach(() => {
		FakeSocket.all = [];
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});
	it('skipping a heads-up leaves with the token the room issued', () => {
		vi.useFakeTimers();
		vi.stubGlobal('WebSocket', FakeSocket);
		const room = new Room('http://x');
		room.join(0, 'u');
		const socket = FakeSocket.all[0];
		socket.onmessage!({ data: JSON.stringify({ type: 'token', token: 'abc' }) });
		room.leave();
		expect(socket.send).toHaveBeenCalledWith('{"type":"leave","token":"abc"}');
		room.join(0, 'u');
		expect(FakeSocket.all.at(-1)).not.toBe(socket);
	});
});
