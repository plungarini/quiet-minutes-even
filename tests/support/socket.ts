import { vi } from 'vitest';

/** A WebSocket stand-in that is open from the start. */
export class FakeSocket {
	static all: FakeSocket[] = [];
	static readonly CONNECTING = 0;
	static readonly OPEN = 1;
	readyState = 1;
	onmessage?: (e: { data: string }) => void;
	onclose?: (e: { code: number }) => void;
	send = vi.fn();
	close = vi.fn();
	constructor() {
		FakeSocket.all.push(this);
	}
}
