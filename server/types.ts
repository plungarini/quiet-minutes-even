import type { SlotRoom } from './objects/room';
import type { Stats } from './objects/stats';

export interface Env {
	ROOM: DurableObjectNamespace<SlotRoom>;
	STATS: DurableObjectNamespace<Stats>;
	/** Local testing only (.dev.vars): accept rooms outside their real time window. */
	ALLOW_ANY_SLOT?: string;
	/** Salt for the stored hash of client addresses. A fixed default is used when unset (tests, local); set a secret in production. */
	RATE_SALT?: string;
}
