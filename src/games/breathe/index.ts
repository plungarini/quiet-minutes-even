import type { Game } from '../types';
import { config } from './config';
import { positionAt, summary } from './engine';
import { frameOf } from './hud';

export const breathe: Game = {
	...config,
	create: () => ({
		frame: (t) => frameOf(positionAt(t)),
		summary,
	}),
};
