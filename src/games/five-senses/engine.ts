import type { GameGesture } from '../types';
import { STAGES } from './config';

export type View = { done: true; rest: number } | { done: false; ask: string; count: number; marks: number };

export function createEngine() {
	let stage = 0;
	let stageStart = 0;
	let marks = 0;
	let noticed = 0;

	const advance = (t: number) => {
		while (stage < STAGES.length) {
			const { count, ms } = STAGES[stage];
			if (marks >= count) stageStart = t;
			else if (t - stageStart >= ms) stageStart += ms;
			else return;
			stage += 1;
			marks = 0;
		}
	};

	return {
		view(t: number): View {
			advance(t);
			// A countdown, so the tail after an early finish does not look frozen.
			if (stage >= STAGES.length) return { done: true, rest: Math.max(0, Math.ceil((60_000 - t) / 1000)) };
			const { ask, count } = STAGES[stage];
			return { done: false, ask, count, marks };
		},
		input(gesture: GameGesture, t: number) {
			if (gesture !== 'tap') return;
			advance(t);
			if (stage >= STAGES.length) return;
			marks += 1;
			noticed += 1;
			advance(t);
		},
		summary: () => (noticed ? `You noticed ${noticed} thing${noticed === 1 ? '' : 's'} around you` : 'You took a minute to look around'),
	};
}
