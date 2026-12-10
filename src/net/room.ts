import type { RoomMessage } from '../../server/shared/protocol';
import { slotOf } from '../../server/shared/time';
import type { ConnectionStatus, RoomPort } from '../core/controller';

const RETRY_MS = 4_000;
/** The room sends the count every few seconds, so this much silence means the connection is dead. */
const SILENCE_MS = 10_000;
const PING_MS = 15_000;
/** Nothing at all (not even a pong) for this long: the socket is dead without having said so. */
const DEAD_MS = 40_000;
const WATCH_MS = 5_000;
/** No first answer after this long: say offline (it keeps retrying). */
const CONNECT_MS = 6_000;

/** Socket to the room of one shared minute. The count is null whenever we are not sure of it. */
export class Room implements RoomPort {
	private last: number | null = null;
	/** When last arrived; Infinity once the room has finished and the number is final. */
	private heardAt = 0;
	private socket: WebSocket | null = null;
	private target: { startsAt: number; uid: string } | null = null;
	private retry: ReturnType<typeof setTimeout> | undefined;
	private watchdog: ReturnType<typeof setInterval> | undefined;
	private lastAny = 0;
	/** Proof of owning our id in this room, kept in memory only. */
	private token: string | null = null;
	private joinedFor: { startsAt: number; uid: string } | null = null;
	private state: ConnectionStatus = 'connecting';
	private joinedAt = 0;

	constructor(private readonly apiUrl: string) {}

	get count(): number | null {
		return Date.now() - this.heardAt > SILENCE_MS ? null : this.last;
	}

	/** Connecting until the first answer or failure; offline after a failure or a silent room. */
	get status(): ConnectionStatus {
		const now = Date.now();
		if (this.state === 'connecting') return now - this.joinedAt > CONNECT_MS ? 'offline' : 'connecting';
		if (this.state === 'online' && now - this.heardAt > SILENCE_MS) return 'offline';
		return this.state;
	}

	join(startsAt: number, uid: string): void {
		if (this.target?.startsAt === startsAt && this.socket && this.socket.readyState <= WebSocket.OPEN) return;
		const same = this.joinedFor?.startsAt === startsAt && this.joinedFor.uid === uid;
		this.close();
		this.last = null;
		// The same minute again (the socket had dropped): we still own our id there.
		if (!same) this.token = null;
		this.joinedFor = { startsAt, uid };
		this.state = 'connecting';
		this.joinedAt = Date.now();
		this.target = { startsAt, uid };
		this.connect();
	}

	leave(): void {
		const token = this.token ?? undefined;
		const send = (socket: WebSocket) => socket.send(JSON.stringify({ type: 'leave', token } satisfies RoomMessage));
		if (this.socket?.readyState === WebSocket.OPEN) send(this.socket);
		else if (this.target) {
			// The server still counts us, so connect just long enough to say we are leaving.
			try {
				const socket = this.socket?.readyState === WebSocket.CONNECTING ? this.socket : new WebSocket(this.url(this.target));
				socket.onopen = () => {
					send(socket);
					socket.close(1000);
				};
				this.socket = null; // so close() does not cut it off
			} catch {
				// could not tell the room we left
			}
		}
		this.close();
		this.last = null;
		this.token = null;
		this.joinedFor = null;
	}

	close(): void {
		this.target = null;
		clearTimeout(this.retry);
		this.stopWatchdog();
		this.socket?.close(1000);
		this.socket = null;
	}

	private url(target: { startsAt: number; uid: string }): string {
		const token = this.token ? `&token=${this.token}` : '';
		return `${this.apiUrl.replace(/^http/, 'ws')}/room/${slotOf(target.startsAt)}?id=${target.uid}${token}`;
	}

	private stopWatchdog(): void {
		clearInterval(this.watchdog);
		this.watchdog = undefined;
	}

	private startWatchdog(socket: WebSocket): void {
		this.stopWatchdog();
		this.lastAny = Date.now();
		let sinceLastPing = 0;
		this.watchdog = setInterval(() => {
			if (socket !== this.socket) return this.stopWatchdog();
			if (Date.now() - this.lastAny >= DEAD_MS) {
				this.stopWatchdog();
				this.socket = null;
				this.last = null;
				this.state = 'offline';
				try {
					socket.close();
				} catch {
					// already gone
				}
				this.retry = setTimeout(() => this.connect(), RETRY_MS);
				return;
			}
			sinceLastPing += WATCH_MS;
			if (sinceLastPing >= PING_MS && socket.readyState === WebSocket.OPEN) {
				sinceLastPing = 0;
				try {
					socket.send('ping');
				} catch {
					// the silence check will catch a dead socket
				}
			}
		}, WATCH_MS);
	}

	private connect(): void {
		const target = this.target;
		if (!target) return;
		try {
			const socket = new WebSocket(this.url(target));
			this.socket = socket;
			this.startWatchdog(socket);
			socket.onmessage = (event) => {
				if (socket !== this.socket) return;
				this.lastAny = Date.now();
				let message: RoomMessage;
				try {
					message = JSON.parse(String(event.data)) as RoomMessage;
				} catch {
					return; // "pong" is not JSON
				}
				if (message.type === 'token') {
					this.token = message.token;
					return;
				}
				if (message.type !== 'count') return;
				this.last = message.n;
				this.heardAt = Date.now();
				this.state = 'online';
			};
			socket.onclose = (event) => {
				if (socket !== this.socket) return;
				this.socket = null;
				this.stopWatchdog();
				if (event.code === 1000) {
					this.heardAt = Infinity; // the room finished; keep the last count
					if (this.last !== null) this.state = 'online';
					return;
				}
				this.last = null;
				this.state = 'offline';
				this.retry = setTimeout(() => this.connect(), RETRY_MS);
			};
		} catch {
			this.last = null;
			this.state = 'offline';
		}
	}
}
