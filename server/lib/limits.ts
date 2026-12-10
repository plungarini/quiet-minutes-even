import { MINUTE_MS } from '../shared/time';

/** Until this long into the minute anyone may join; later only a participant who dropped may come back. */
export const JOIN_GRACE_MS = 30_000;
/** Per address: generous for a shared network at the top of the hour, far below a script. */
export const JOINS_PER_MINUTE = 120;
export const MINUTE_POSTS_PER_WINDOW = 120;
export const MINUTE_POST_WINDOW_MS = 10 * MINUTE_MS;
/** Widget polls per address. Generous on purpose: if the Even app polls from shared servers, many wearers share one address. */
export const WIDGET_PER_WINDOW = 300;
export const WIDGET_WINDOW_MS = 10 * MINUTE_MS;
/** Minutes one address may get counted per UTC day, so a single source cannot inflate the 24 h totals. */
export const COUNTED_MINUTES_PER_IP_PER_DAY = 200;
