import { Hono } from 'hono';
import { dueNotification, inNotifyWindow, parseHours, parseTz, widgetText } from '../lib/glance';
import { WIDGET_PER_WINDOW, WIDGET_WINDOW_MS } from '../lib/limits';
import { overLimit } from '../lib/ratelimit';
import type { Env } from '../types';
import { clientIp, stats, tooMany } from './context';

const RECIPIENT_PATTERN = /^[A-Za-z0-9_-]{8,128}$/;

export const widgetRoutes = new Hono<{ Bindings: Env }>();

// Polled by the Even Realities App, not by the plugin.
widgetRoutes.get('/widget', async (c) => {
	if (await overLimit(c.env, 'widget', clientIp(c), WIDGET_PER_WINDOW, WIDGET_WINDOW_MS)) return tooMany(c);
	const params = new URL(c.req.url).searchParams;
	const rid = c.req.header('X-EvenHub-Recipient-Id');
	if (rid && RECIPIENT_PATTERN.test(rid)) {
		await stats(c.env).saveRecipient(rid, { tz: parseTz(params.get('tz')), reminders: parseHours(params.get('reminders')) });
	}
	return c.json(widgetText(params, await stats(c.env).totals(Date.now()), Date.now()));
});

widgetRoutes.post('/notifications', async (c) => {
	const rid = c.req.header('X-EvenHub-Recipient-Id') ?? '';
	if (!RECIPIENT_PATTERN.test(rid)) return c.json({ notification: null });
	const body = (await c.req.json().catch(() => null)) as { receivedIds?: unknown } | null;
	const received = Array.isArray(body?.receivedIds) ? body.receivedIds.filter((v): v is string => typeof v === 'string').slice(0, 64) : [];
	if (!received.length && !inNotifyWindow(Date.now())) return c.json({ notification: null });
	const recipient = await stats(c.env).recipient(rid, received);
	return c.json({ notification: recipient ? dueNotification(recipient, Date.now()) : null });
});
