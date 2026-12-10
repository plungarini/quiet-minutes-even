import type { GameConfig } from '../types';

export const TARGETS_S = [7, 10, 13];
// Three rounds with no tap take 58.5 s: 30 s of targets plus three of each of these.
export const COUNTDOWN_MS = 3_000;
export const FEEDBACK_MS = 3_000;
export const GRACE_MS = 3_500;

export const config: GameConfig = {
	id: 'time-sense',
	name: 'Time sense',
	tagline: 'Feel the seconds pass, no counting aloud',
	controls: '',
	gestures: [['Tap', 'when you think time is up']],
	usesTap: true,
	about: 'Three rounds. After a 3, 2, 1 countdown, tap when you think the given number of seconds has passed.',
};
