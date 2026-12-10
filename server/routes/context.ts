import type { Context } from 'hono';
import type { Env } from '../types';

export const stats = (env: Env) => env.STATS.get(env.STATS.idFromName('global'));
export const clientIp = (c: Context) => c.req.header('CF-Connecting-IP') ?? 'local';
export const tooMany = (c: Context) => c.text('slow down', 429, { 'Retry-After': '30' });
