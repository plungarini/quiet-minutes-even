// Spike: N hibernating sockets in one room of a local `wrangler dev`.
// Usage: node scripts/spike-rooms.mjs [clients] [baseUrl]
const clients = Number(process.argv[2] ?? 200);
const base = process.argv[3] ?? 'http://127.0.0.1:3001';
const HOUR = 3_600_000;
const slot = Math.floor(Date.now() / HOUR) + 1 + (clients % 97); // a fresh room per size // needs ALLOW_ANY_SLOT in .dev.vars
const leavers = Math.floor(clients / 10);

let received = 0;
let failed = 0;
const last = new Map();
const tokens = new Map();
const sockets = [];
const started = Date.now();
// Connect in waves, as real wearers arrive over a minute rather than in one instant.
const WAVE = 100;
const connect = (i) => {
	const ws = new WebSocket(`${base.replace(/^http/, 'ws')}/room/${slot}?id=spike-${String(i).padStart(6, '0')}`);
	sockets[i] = ws;
	ws.onmessage = (e) => {
		received += 1;
		const m = JSON.parse(e.data);
		if (m.type === 'token') tokens.set(i, m.token);
		else last.set(i, m.n);
	};
	return new Promise((resolve) => {
		ws.onopen = resolve;
		ws.onerror = () => {
			failed += 1;
			resolve();
		};
	});
};
for (let from = 0; from < clients; from += WAVE) {
	await Promise.all(Array.from({ length: Math.min(WAVE, clients - from) }, (_, i) => connect(from + i)));
}
const connectMs = Date.now() - started;
await new Promise((r) => setTimeout(r, 7_000));
const afterJoin = [...last.values()].filter((n) => n === clients).length;
for (let i = 0; i < leavers; i++) sockets[i].send(JSON.stringify({ type: 'leave', token: tokens.get(i) }));
await new Promise((r) => setTimeout(r, 7_000));
const afterLeave = [...last.entries()].filter(([i, n]) => i >= leavers && n === clients - leavers).length;

console.log(
	JSON.stringify(
		{ clients, failed, connectMs, sawFullCount: afterJoin, leavers, sawReducedCount: afterLeave, messagesReceived: received, messagesPerClient: +(received / clients).toFixed(2) },
		null,
		2,
	),
);
sockets.forEach((s) => s.close());
process.exit(failed || afterLeave !== clients - leavers ? 1 : 0);
