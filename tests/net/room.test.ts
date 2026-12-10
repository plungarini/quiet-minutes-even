import { afterEach, describe, expect, it, vi } from 'vitest';
import { Room } from '../../src/net/room';

class FakeSocket {
	static readonly CONNECTING = 0;
	static readonly OPEN = 1;
	static all: FakeSocket[] = [];
	readyState = 0;
	onopen?: () => void;
	onmessage?: (event: { data: string }) => void;
	onclose?: (event: { code: number }) => void;
	send = vi.fn();
	close = vi.fn();
	constructor() {
		FakeSocket.all.push(this);
	}
}

const count = (n: number) => ({ data: JSON.stringify({ type: 'count', n }) });
const joined = () => {
	vi.useFakeTimers();
	vi.stubGlobal('WebSocket', FakeSocket);
	const room = new Room('http://x');
	room.join(0, 'someone');
	return { room, socket: FakeSocket.all.at(-1)! };
};

afterEach(() => {
	FakeSocket.all = [];
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('room', () => {
	it('stops trusting the count when the room goes silent, until it is heard again', () => {
		const { room, socket } = joined();
		socket.onmessage!(count(3));
		vi.advanceTimersByTime(9_000);
		expect(room.count).toBe(3);
		vi.advanceTimersByTime(2_000);
		expect(room.count).toBeNull();
		socket.onmessage!(count(4));
		expect(room.count).toBe(4);
	});

	it('keeps the final count after the room closes normally', () => {
		const { room, socket } = joined();
		socket.onmessage!(count(3));
		socket.onclose!({ code: 1000 });
		vi.advanceTimersByTime(60_000);
		expect(room.count).toBe(3);
		room.join(3_600_000, 'someone');
		expect(room.count).toBeNull();
	});

	it('reconnects to say it is leaving when the socket had dropped', () => {
		vi.useFakeTimers();
		vi.stubGlobal('WebSocket', FakeSocket);
		const room = new Room('http://x');
		room.join(0, 'someone');
		FakeSocket.all[0].onclose!({ code: 1006 });
		room.leave();
		const last = FakeSocket.all[1];
		expect(last.close).not.toHaveBeenCalled();
		last.onopen!();
		expect(last.send).toHaveBeenCalledWith('{"type":"leave"}');
		expect(last.close).toHaveBeenCalledWith(1000);
		vi.runAllTimers();
		expect(FakeSocket.all).toHaveLength(2);
	});

	it('keeps the join token in memory, sends it on reconnect and with leave', () => {
		const { room, socket } = joined();
		expect(FakeSocket.all[0]).toBe(socket);
		socket.onmessage!({ data: JSON.stringify({ type: 'token', token: 'tok-1' }) });
		socket.onclose!({ code: 1006 });
		vi.advanceTimersByTime(4_000);
		const again = FakeSocket.all[1];
		expect(again).toBeDefined();
		again.readyState = 1;
		room.leave();
		expect(again.send).toHaveBeenCalledWith('{"type":"leave","token":"tok-1"}');
	});

	it('asks for the reconnect with the token in the url, and forgets it for another minute', () => {
		const urls: string[] = [];
		vi.useFakeTimers();
		vi.stubGlobal('WebSocket', class extends FakeSocket { constructor(url: string) { super(); urls.push(url); } });
		const room = new Room('http://x');
		room.join(0, 'someone');
		FakeSocket.all[0].onmessage!({ data: JSON.stringify({ type: 'token', token: 'tok-1' }) });
		FakeSocket.all[0].onclose!({ code: 1006 });
		vi.advanceTimersByTime(4_000);
		expect(urls[1]).toContain('&token=tok-1');
		room.join(3_600_000, 'someone');
		expect(urls.at(-1)).not.toContain('token');
	});

});
