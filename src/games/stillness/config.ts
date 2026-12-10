import type { GameConfig } from '../types';

// IMU units are not documented by Even yet; these assume values around 1 g and
// need confirming on hardware.
export const STILL_JITTER = 0.04;
export const DRIFT_PER_STEP = 0.08;
/** Without a motion sample for this long, the game falls back to a plain "be still" minute. */
export const NO_SENSOR_MS = 4_000;
/** How long the caption explains the dot and the ring. */
export const EXPLAIN_MS = 10_000;
/** How far the dot may drift from the ring, in columns and rows. */
export const MAX_COLS = 3;
export const MAX_ROWS = 2;

export const config: GameConfig = {
	id: 'stillness',
	name: 'Stillness',
	tagline: 'Hold your head still, keep the dot home',
	controls: 'Tap: set the centre again',
	gestures: [['Tap', 'set the centre again']],
	usesTap: true,
	about: 'The glasses motion sensor moves a dot when your head moves. See how long you can keep it in the centre.',
	usesMotion: true,
};
