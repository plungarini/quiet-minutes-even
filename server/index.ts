import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { minutesRoutes } from './routes/minutes';
import { roomRoutes } from './routes/room';
import { stats } from './routes/context';
import { widgetRoutes } from './routes/widget';
import type { Env } from './types';

export { SlotRoom } from './objects/room';
export { Stats } from './objects/stats';

const app = new Hono<{ Bindings: Env }>();

app.use('*', cors({ origin: '*', allowMethods: ['GET', 'POST'], allowHeaders: ['Content-Type'] }));
app.use('*', async (c, next) => {
	await next();
	if (c.res.status !== 101) c.res.headers.set('Cache-Control', 'no-store');
});

app.get('/time', (c) => c.json({ now: Date.now() }));
app.get('/totals', async (c) => c.json(await stats(c.env).totals(Date.now())));
app.route('/', roomRoutes);
app.route('/', minutesRoutes);
app.route('/', widgetRoutes);

export default app;
