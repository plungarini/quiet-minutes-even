import type { Game } from '../types';
import { config } from './config';
import { stepAt, summary } from './engine';
import { frameOf } from './hud';

export const farGaze: Game = {
	...config,
	create: () => ({
		frame: (t) => frameOf(stepAt(t)),
		summary,
	}),
};
