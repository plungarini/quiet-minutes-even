import { DurableObject } from 'cloudflare:workers';
import type { RoomMessage } from '../shared/protocol';
import { MINUTE_MS, HOUR_MS } from '../shared/time';
import type { Env } from '../types';

/** How often the count is broadcast, changed or not: clients treat a silent room as offline. Outgoing messages are free. */
const BROADCAST_MS = 3_000;
export const CLOSE_AFTER_MS = MINUTE_MS + 5_000;

/**
 * One room per shared minute, using hibernating WebSockets. A participant is an ID that
 * joined and did not say it was leaving; a dropped socket stays counted.
 */
export class SlotRoom extends DurableObject<Env> {
	/** Cached so a join costs one write, not a read of every participant. Reloaded after hibernation. */
	private ids: Set<string> | null = null;

	constructor(ctx: DurableObjectState, env: Env) {
		super(ctx, env);
		// Heartbeat: the runtime answers "ping" itself, without waking a hibernating room.
		ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
	}

	async fetch(request: Request): Promise<Response> {
		const url = new URL(request.url);
		const slot = Number(url.searchParams.get('slot'));
		const id = url.searchParams.get('id')!;
		const token = url.searchParams.get('token') ?? '';
		const ids = await this.participants();
		const owner = ids.has(id) ? await this.ctx.storage.get<string>(`p:${id}`) : undefined;
		// A token that is not the one issued for this id: no state change.
		if (token && ids.has(id) && owner !== token) return new Response('forbidden', { status: 403 });
		// Past the late-join window only a dropped participant may come back.
		if (url.searchParams.has('rejoin') && !ids.has(id)) return new Response('this minute is not open', { status: 409 });

		// The right token takes over from the old socket of the same participant.
		const owned = token !== '' && owner === token;
		if (owned) for (const old of this.ctx.getWebSockets(id)) old.close(4000, 'replaced');

		const { 0: client, 1: server } = new WebSocketPair();
		this.ctx.acceptWebSocket(server, [id]);
		if (!ids.has(id)) {
			// New participant (or the stored one is gone): issue the token that owns the id from now on.
			const issued = crypto.randomUUID();
			ids.add(id);
			await this.ctx.storage.put({ [`p:${id}`]: issued, slot });
			this.send(server, { type: 'token', token: issued });
		}
		this.send(server, { type: 'count', n: ids.size });
		if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + BROADCAST_MS);
		return new Response(null, { status: 101, webSocket: client });
	}

	async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
		if (typeof message !== 'string' || message.length > 128 || !message.includes('"leave"')) return;
		let token: unknown;
		try {
			const parsed = JSON.parse(message) as RoomMessage;
			if (parsed.type !== 'leave') return;
			token = parsed.token;
		} catch {
			return;
		}
		const [id] = this.ctx.getTags(ws);
		const owner = await this.ctx.storage.get<string>(`p:${id}`);
		// Only the holder of the join token may remove the id; anything else changes nothing (the 403 of a socket).
		if (typeof owner !== 'string' || token !== owner) {
			ws.close(4403, 'forbidden');
			return;
		}
		(await this.participants()).delete(id);
		await this.ctx.storage.delete(`p:${id}`);
	}

	webSocketClose(): void {}

	async alarm(): Promise<void> {
		const slot = await this.ctx.storage.get<number>('slot');
		if (slot === undefined) return;
		const n = (await this.participants()).size;
		const over = Date.now() >= slot * HOUR_MS + CLOSE_AFTER_MS;
		for (const ws of this.ctx.getWebSockets()) {
			this.send(ws, { type: 'count', n });
			if (over) ws.close(1000, 'minute over');
		}
		if (over) {
			await this.ctx.storage.deleteAll();
			this.ids = null;
			return;
		}
		await this.ctx.storage.setAlarm(Date.now() + BROADCAST_MS);
	}

	private async participants(): Promise<Set<string>> {
		if (!this.ids) {
			const stored = new Set([...(await this.ctx.storage.list({ prefix: 'p:' })).keys()].map((k) => k.slice(2)));
			this.ids ??= stored; // keep the set another join may have loaded meanwhile
		}
		return this.ids;
	}

	private send(ws: WebSocket, message: RoomMessage): void {
		try {
			ws.send(JSON.stringify(message));
		} catch {
			// socket already gone
		}
	}
}
