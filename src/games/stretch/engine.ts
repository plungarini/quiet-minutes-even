import type { GameGesture } from '../types';
import { MIN_DWELL_MS, STEPS, STEP_MS } from './config';

export interface View {
	step: number;
	last: boolean;
	canSkip: boolean;
}

export function createEngine() {
	let step = 0;
	let since = 0;
	let skipped = false;

	const advance = (t: number) => {
		while (step < STEPS.length - 1 && t - since >= STEP_MS) {
			step += 1;
			since += STEP_MS;
		}
	};
	const canSkip = (t: number) => step < STEPS.length - 1 && t - since >= MIN_DWELL_MS;

	return {
		view(t: number): View {
			advance(t);
			return { step, last: step === STEPS.length - 1, canSkip: canSkip(t) };
		},
		input(gesture: GameGesture, t: number) {
			advance(t);
			if (gesture === 'tap' && canSkip(t)) {
				step += 1;
				since = t;
				skipped = true;
			}
		},
		summary: () => (skipped ? 'You moved through the stretch at your own pace' : 'You took a minute to stretch'),
	};
}
