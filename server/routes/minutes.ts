import { Hono } from 'hono';
import { MINUTE_POSTS_PER_WINDOW, MINUTE_POST_WINDOW_MS } from '../lib/limits';
import { hashIp, overLimit } from '../lib/ratelimit';
import { classifyMinutes, parseBatch } from '../lib/validate';
import type { Env } from '../types';
import { clientIp, stats, tooMany } from './context';

export const minutesRoutes = new Hono<{ Bindings: Env }>();

minutesRoutes.post('/minutes', async (c) => {
	const batch = parseBatch(await c.req.text());
	if (!batch) return c.text('bad request', 400);
	const ip = clientIp(c);
	if (await overLimit(c.env, 'minutes', ip, MINUTE_POSTS_PER_WINDOW, MINUTE_POST_WINDOW_MS)) return tooMany(c);
	// 200 with counts, not 204: the client only checks `ok`, so the extra body is safe. A rejected minute (for
	// example from a phone clock that runs ahead) is not an error, so it is reported, not failed with a 4xx.
	const { valid, indices, rejections } = classifyMinutes(batch.items, Date.now(), batch.overflow);
	const ipKey = await hashIp(ip, c.env.RATE_SALT || undefined);
	return c.json(await stats(c.env).addMinutes(batch.id, valid, ipKey, rejections, indices));
});
