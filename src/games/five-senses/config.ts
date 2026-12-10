import type { GameConfig } from '../types';

/** What to find at each stage, how many, and how long the stage waits before moving on by itself. */
export const STAGES = [
	{ ask: 'things you can see', count: 5, ms: 15_000 },
	{ ask: 'things you can touch', count: 4, ms: 14_000 },
	{ ask: 'sounds you can hear', count: 3, ms: 12_000 },
	{ ask: 'things you can smell', count: 2, ms: 10_000 },
	{ ask: 'thing you can taste', count: 1, ms: 8_000 },
];

export const config: GameConfig = {
	id: 'five-senses',
	name: 'Five senses',
	tagline: 'Notice what is around you right now',
	controls: '',
	gestures: [['Tap', 'one for each you notice']],
	usesTap: true,
	about: 'A short grounding game: find things you can see, touch, hear, smell and taste, tapping once for each.',
};
