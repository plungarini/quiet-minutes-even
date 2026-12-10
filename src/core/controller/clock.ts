import { HEADS_UP_MS, LATE_JOIN_MS } from '../../../server/shared/rules';
import { MINUTE_MS, nextSlotStart, slotStart } from '../../../server/shared/time';
import { RESULT_MS } from './constants';
import type { Env } from './env';
import { abandon, enterHeadsUp, finishMinute, goHome, startMinute } from './lifecycle';

/** Moves the state forward with the clock: ends focus blocks, starts and finishes minutes, clears old results. */
export function runClock(env: Env): void {
	const { state: s } = env;
	const now = env.now();

	if (env.focusRunning() && now >= s.data.focus!.endsAt) {
		s.focusDone = true;
		s.data.focus!.done = true;
		env.persist();
		if (s.screen !== 'minute' && s.screen !== 'headsup') s.screen = 'focus';
	}

	if (s.screen === 'headsup' && s.headsUp && now >= s.headsUp.startsAt) {
		const { startsAt, gameId } = s.headsUp;
		if (now - startsAt <= LATE_JOIN_MS) startMinute(env, startsAt, true, gameId);
		else {
			abandon(env);
			goHome(s);
		}
	} else if (s.screen === 'minute' && s.minute && now >= s.minute.startsAt + MINUTE_MS) {
		finishMinute(env);
	} else if (s.screen !== 'minute' && s.screen !== 'headsup') {
		const next = nextSlotStart(now);
		const current = slotStart(now);
		// A focus block keeps shared minutes quiet; an old result still clears itself.
		const open = !env.focusRunning();
		if (open && now - current <= LATE_JOIN_MS && s.data.handledSlot !== current) {
			startMinute(env, current, true, env.offeredGame());
		} else if (open && next - now <= HEADS_UP_MS && s.data.handledSlot !== next) {
			enterHeadsUp(env, next);
		} else if (s.screen === 'result' && s.result && now - s.result.shownAt >= RESULT_MS) {
			goHome(s);
		}
	}
}
