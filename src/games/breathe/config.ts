import type { GameConfig } from '../types';

/** In 4, hold 2, out 6, hold 2: a longer breath out than in. */
export const PHASES = [
	{ label: 'in 4', say: 'Breathe in', ms: 4_000 },
	{ label: 'hold 2', say: 'Hold your breath', ms: 2_000 },
	{ label: 'out 6', say: 'Breathe out', ms: 6_000 },
	{ label: 'hold 2', say: 'Hold', ms: 2_000 },
];

export const BREATHS = 4;

export const config: GameConfig = {
	id: 'breathe',
	name: 'Breathe',
	tagline: 'In 4, hold 2, out 6, hold 2',
	controls: '',
	gestures: [],
	about: 'Breathe in for 4 seconds, hold for 2, out for 6, hold for 2: four slow breaths. Skip the holds if they feel uncomfortable.',
};
