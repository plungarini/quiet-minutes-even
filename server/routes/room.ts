import { Hono } from 'hono';
import { JOIN_GRACE_MS, JOINS_PER_MINUTE } from '../lib/limits';
import { overLimit } from '../lib/ratelimit';
import { CLOSE_AFTER_MS } from '../objects/room';
import { ID_PATTERN } from '../shared/rules';
import { HOUR_MS, MINUTE_MS } from '../shared/time';
import type { Env } from '../types';
import { clientIp, tooMany } from './context';

/** A room opens a little before its minute; after the late-join window only participants get back in. */
const EARLY_JOIN_MS = 150_000;

export const roomRoutes = new Hono<{ Bindings: Env }>();

roomRoutes.get('/room/:slot', async (c) => {
	const slot = Number(c.req.param('slot'));
	const id = c.req.query('id') ?? '';
	const sinceStart = Date.now() - slot * HOUR_MS;
	if (c.req.header('Upgrade') !== 'websocket') return c.text('expected a websocket', 426);
	if (!Number.isInteger(slot) || !ID_PATTERN.test(id)) return c.text('bad request', 400);
	if (await overLimit(c.env, 'join', clientIp(c), JOINS_PER_MINUTE, MINUTE_MS)) return tooMany(c);
	const open = sinceStart >= -EARLY_JOIN_MS && sinceStart <= CLOSE_AFTER_MS;
	if (!open && !c.env.ALLOW_ANY_SLOT) return c.text('this minute is not open', 409);

	// Ownership: the room issues a random token when an id joins. Reconnecting and leaving must present it
	// (`token` query parameter, or in the `leave` message), so knowing an id is not enough to remove it from a
	// room. The room answers 403 to a wrong token and changes nothing.
	const url = new URL(c.req.url);
	url.searchParams.set('slot', String(slot));
	// Only the room knows who already joined, so it decides about late connections.
	if (sinceStart > JOIN_GRACE_MS && !c.env.ALLOW_ANY_SLOT) url.searchParams.set('rejoin', '1');
	else url.searchParams.delete('rejoin');
	return c.env.ROOM.get(c.env.ROOM.idFromName(String(slot))).fetch(new Request(url, c.req.raw));
});
