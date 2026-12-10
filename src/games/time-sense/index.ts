import type { Game } from '../types';
import { config } from './config';
import { createEngine } from './engine';
import { frameOf } from './hud';

export const timeSense: Game = {
	...config,
	create() {
		const engine = createEngine();
		return {
			// The round's own lines say what to do; a second hint under them would repeat it.
			controls: () => '',
			frame: (t) => frameOf(engine.view(t)),
			input: engine.input,
			summary: engine.summary,
		};
	},
};
