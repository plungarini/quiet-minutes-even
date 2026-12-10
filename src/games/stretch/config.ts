import type { GameConfig } from '../types';

export const STEPS = [
	['Stand up, if you can', 'and let your arms hang'],
	['Roll your shoulders', 'back, slowly'],
	['Tilt your head gently', 'left, then right'],
	['Reach up tall,', 'then let it all drop'],
];
export const STEP_MS = 15_000;
/** A tap is ignored this long after a move starts, so the moves cannot be skipped through. */
export const MIN_DWELL_MS = 5_000;

export const config: GameConfig = {
	id: 'stretch',
	name: 'Stretch',
	tagline: 'Four easy moves, only as far as is comfy',
	controls: '',
	gestures: [['Tap', 'next move']],
	usesTap: true,
	about: 'Four gentle moves of fifteen seconds each. Move only as far as is comfortable.',
};
