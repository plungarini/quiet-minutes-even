import type { GameGesture } from '../types';
import { COUNTDOWN_MS, FEEDBACK_MS, GRACE_MS, TARGETS_S } from './config';

/** What the player should be seeing right now. */
export type View =
	| { phase: 'done' }
	| { phase: 'feedback'; round: number; target: number; guess: number | null }
	| { phase: 'countdown'; round: number; target: number; msLeft: number }
	| { phase: 'go'; round: number; target: number };

export function createEngine() {
	let round = 0;
	let roundStart = 0;
	let guess: number | null = null;
	let feedbackStart: number | null = null;
	const misses: number[] = [];

	const advance = (t: number) => {
		while (round < TARGETS_S.length) {
			if (feedbackStart === null) {
				const limit = roundStart + COUNTDOWN_MS + TARGETS_S[round] * 1000 + GRACE_MS;
				if (t < limit) return;
				guess = null;
				feedbackStart = limit;
			}
			if (t < feedbackStart + FEEDBACK_MS) return;
			roundStart = feedbackStart + FEEDBACK_MS;
			feedbackStart = null;
			round += 1;
		}
	};
	const average = () => misses.reduce((a, b) => a + b, 0) / misses.length;

	return {
		view(t: number): View {
			advance(t);
			if (round >= TARGETS_S.length) return { phase: 'done' };
			const target = TARGETS_S[round];
			if (feedbackStart !== null) return { phase: 'feedback', round, target, guess };
			const wait = roundStart + COUNTDOWN_MS - t;
			if (wait > 0) return { phase: 'countdown', round, target, msLeft: wait };
			return { phase: 'go', round, target };
		},
		input(gesture: GameGesture, t: number) {
			if (gesture !== 'tap') return;
			advance(t);
			if (round >= TARGETS_S.length || feedbackStart !== null || t - roundStart < COUNTDOWN_MS) return;
			// Rounded here, so the numbers shown always add up.
			guess = Math.round((t - roundStart - COUNTDOWN_MS) / 100) / 10;
			misses.push(Math.abs(guess - TARGETS_S[round]));
			feedbackStart = t;
		},
		summary: () => {
			if (!misses.length) return 'No taps this time';
			const off = `off by ${average().toFixed(1)} s`;
			return misses.length === 1 ? `Your time guess was ${off}` : `Your time guesses were ${off} on average`;
		},
	};
}
