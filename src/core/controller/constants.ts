import { MINUTE_MS } from '../../../server/shared/time';

export const HOME_ITEMS = ['take', 'focus', 'stats'] as const;
export const FOCUS_MINUTES = [25, 50] as const;
/** Inside this window "take a minute" waits for the shared one instead of starting alone. */
export const WAIT_FOR_SHARED_MS = 2 * MINUTE_MS;
export const RESULT_MS = MINUTE_MS;
/** A minute that ended this recently while the app was away still counts. */
export const ENDED_AWAY_MS = 5 * MINUTE_MS;
