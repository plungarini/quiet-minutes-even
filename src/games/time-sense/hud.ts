import type { GameFrame } from '../types';
import { TARGETS_S } from './config';
import type { View } from './engine';

/** How close a tap was, in words. */
function verdict(guess: number, target: number): string {
	const diff = guess - target;
	const miss = Math.round(Math.abs(diff) * 10) / 10;
	return miss < 0.2 ? 'Right on time' : miss < 0.5 ? 'So close' : `${Math.abs(diff).toFixed(1)} s ${diff > 0 ? 'late' : 'early'}`;
}

export function frameOf(view: View): GameFrame {
	if (view.phase === 'done') return { lines: ['', '', 'All three rounds done', '', 'Breathe out'], tapIdle: true };
	const { round, target } = view;
	const header = `Round ${round + 1} of ${TARGETS_S.length}`;
	const ask = `Tap when you think ${target} seconds have passed`;
	// No clock for the whole round: it would give the answer away.
	const during = (...lines: string[]) => ({ lines: [header, '', ...lines], hideClock: true });
	const waiting = (...lines: string[]): GameFrame => ({ ...during(...lines), tapIdle: true });

	if (view.phase === 'feedback') {
		const goal = `Goal: ${target} s`;
		if (view.guess === null) return waiting('You did not tap', goal, 'Time ran out');
		return waiting(`You tapped at ${view.guess.toFixed(1)} s`, goal, verdict(view.guess, target));
	}
	if (view.phase === 'countdown') return waiting(ask, '', `Starting in ${Math.ceil(view.msLeft / 1000)}`);
	return during('●  GO, timing now  ●', '', ask);
}
