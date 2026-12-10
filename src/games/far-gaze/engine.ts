import { BLINK_CYCLE_MS, BLINK_MS, BLINK_OPEN_MS, INSTRUCTION_MS, LOOK_FAR_MS, SWEEP_MS, SWEEP_STEPS } from './config';

export type Step =
	| { part: 'look'; instruction: boolean }
	| { part: 'blink'; closed: boolean }
	| { part: 'follow'; position: number };

/** Which part of the minute `t` falls in. The game has no state of its own: it only follows the clock. */
export function stepAt(t: number): Step {
	if (t < LOOK_FAR_MS) return { part: 'look', instruction: t < INSTRUCTION_MS };
	if (t < BLINK_MS) return { part: 'blink', closed: t % BLINK_CYCLE_MS >= BLINK_OPEN_MS };
	// A dot that sweeps left to right and back, to trace with the eyes.
	const sweep = ((t - BLINK_MS) % SWEEP_MS) / SWEEP_MS;
	return { part: 'follow', position: Math.round((sweep < 0.5 ? sweep * 2 : 2 - sweep * 2) * SWEEP_STEPS) };
}

export const summary = () => 'Your eyes had a minute off close work';
