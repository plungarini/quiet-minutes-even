import { MINUTE_MS } from './time';

/** A minute counts when the wearer was present for at least this long and did not leave. */
export const COMPLETE_MIN_MS = 45_000;
/** Latest moment after hh:00 at which a wearer can still join the shared minute. */
export const LATE_JOIN_MS = MINUTE_MS - COMPLETE_MIN_MS;
export const HEADS_UP_MS = MINUTE_MS;
export const DEFAULT_REMINDERS = [9, 13, 17];
export const ID_PATTERN = /^[a-z0-9-]{8,40}$/;
