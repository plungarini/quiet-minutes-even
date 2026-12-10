import type { Game } from '../types';
import { config } from './config';
import { createEngine } from './engine';
import { frameOf } from './hud';

export const fiveSenses: Game = {
	...config,
	create() {
		const engine = createEngine();
		return {
			frame: (t) => frameOf(engine.view(t)),
			input: engine.input,
			summary: engine.summary,
		};
	},
};
