import type { CompletedMinute, Totals } from '../../server/shared/protocol';

const TIMEOUT_MS = 4_000;
const MAX_QUEUE = 200;

async function request(url: string, init: RequestInit = {}): Promise<Response> {
	const abort = new AbortController();
	const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
	try {
		const response = await fetch(url, { ...init, signal: abort.signal });
		if (!response.ok) throw new Error(`HTTP ${response.status}`);
		return response;
	} finally {
		clearTimeout(timer);
	}
}

/** Best of three round trips. Returns null when the server cannot be reached. */
export async function fetchClockOffset(apiUrl: string): Promise<number | null> {
	let best: { rtt: number; offset: number } | null = null;
	for (let i = 0; i < 3; i++) {
		try {
			const sent = Date.now();
			const { now } = (await (await request(`${apiUrl}/time`, { cache: 'no-store' })).json()) as { now: number };
			const received = Date.now();
			const rtt = received - sent;
			if (Number.isFinite(now) && (!best || rtt < best.rtt)) best = { rtt, offset: now - (sent + rtt / 2) };
		} catch {
			if (!best) return null;
		}
	}
	return best ? Math.round(best.offset) : null;
}

export async function fetchTotals(apiUrl: string): Promise<Totals | null> {
	try {
		return (await (await request(`${apiUrl}/totals`, { cache: 'no-store' })).json()) as Totals;
	} catch {
		return null;
	}
}

export interface QueueStorage {
	get(key: string): Promise<string>;
	set(key: string, value: string): Promise<unknown>;
}

/** Items wait on the phone until the server accepts them, so offline minutes are not lost. */
export class Outbox<T extends CompletedMinute> {
	private items: T[] = [];
	private sending = false;

	constructor(
		private readonly key: string,
		private readonly url: string,
		private readonly uid: string,
		private readonly storage: QueueStorage,
	) {}

	async load(): Promise<void> {
		try {
			const saved = JSON.parse((await this.storage.get(this.key)) || '[]') as T[];
			this.items = [...saved, ...this.items].slice(-MAX_QUEUE);
		} catch {
			// damaged queue: start again
		}
	}

	push(item: T): void {
		this.items = [...this.items, item].slice(-MAX_QUEUE);
		void this.save();
	}

	async flush(): Promise<void> {
		if (this.sending || !this.items.length) return;
		this.sending = true;
		const batch = this.items.slice(0, 50);
		try {
			// text/plain keeps this a simple request, so it survives the page being closed.
			await request(this.url, {
				method: 'POST',
				headers: { 'Content-Type': 'text/plain' },
				body: JSON.stringify({ id: this.uid, items: batch }),
				keepalive: true,
			});
			this.items = this.items.filter((i) => !batch.includes(i));
			await this.save();
		} catch {
			// keep them for the next flush
		} finally {
			this.sending = false;
		}
	}

	private async save(): Promise<void> {
		await this.storage.set(this.key, JSON.stringify(this.items));
	}
}
