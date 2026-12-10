import type { GameGesture } from '../types';
import { DRIFT_PER_STEP, MAX_COLS, MAX_ROWS, STILL_JITTER } from './config';

export interface Dot {
	col: number;
	row: number;
}

const clamp = (v: number, max: number) => Math.max(-max, Math.min(max, v));

export function createEngine() {
	let base: { x: number; y: number } | null = null;
	let last: { x: number; y: number; z: number; t: number } | null = null;
	let dot: Dot = { col: 0, row: 0 };
	let stillMs = 0;

	return {
		/** True once the first motion sample has arrived. */
		hasSensor: () => last !== null,
		dot: () => dot,
		stillMs: () => stillMs,
		motion(x: number, y: number, z: number, t: number) {
			base ??= { x, y };
			if (last) {
				const jitter = Math.hypot(x - last.x, y - last.y, z - last.z);
				if (jitter < STILL_JITTER) stillMs += Math.min(1_000, Math.max(0, t - last.t));
			}
			last = { x, y, z, t };
			dot = {
				col: clamp(Math.round((x - base.x) / DRIFT_PER_STEP), MAX_COLS),
				row: clamp(Math.round((y - base.y) / DRIFT_PER_STEP), MAX_ROWS),
			};
		},
		input(gesture: GameGesture) {
			if (gesture !== 'tap' || !last) return;
			base = { x: last.x, y: last.y };
			dot = { col: 0, row: 0 };
		},
		summary: () => {
			const s = Math.floor(stillMs / 1000);
			return last ? `You held your head still for ${s} second${s === 1 ? '' : 's'}` : 'You took a still minute';
		},
	};
}
