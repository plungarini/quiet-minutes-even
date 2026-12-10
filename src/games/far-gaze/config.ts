import type { GameConfig } from '../types';

/** Seconds into the minute where each part ends. */
export const LOOK_FAR_MS = 20_000;
export const BLINK_MS = 40_000;
/** The first few seconds say what to do; after that the line only keeps you at it. */
export const INSTRUCTION_MS = 6_000;
/** One blink cycle: the eyes are shut for its last second. */
export const BLINK_CYCLE_MS = 4_000;
export const BLINK_OPEN_MS = 3_000;
/** The dot sweeps across and back in this long, over this many steps. */
export const SWEEP_MS = 10_000;
export const SWEEP_STEPS = 8;

export const config: GameConfig = {
	id: 'far-gaze',
	name: 'Far gaze',
	tagline: 'Rest your eyes on something far away',
	controls: '',
	gestures: [['Tap', 'nothing, just look']],
	about: 'The display goes almost blank while you look far away, then you blink and follow a moving dot.',
};
