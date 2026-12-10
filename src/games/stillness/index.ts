import type { Game } from '../types';
import { config } from './config';
import { createEngine } from './engine';
import { frameOf, waitingFrame } from './hud';

export const stillness: Game = {
	...config,
	create() {
		const engine = createEngine();
		return {
			// Without a sensor there is nothing to tap: say so, in place of the hint above.
			controls: () => (engine.hasSensor() ? undefined : 'Nothing to tap, just be still'),
			gestures: () => (engine.hasSensor() ? undefined : [['Tap', 'nothing, just be still']]),
			frame: (t) => (engine.hasSensor() ? frameOf(engine.dot(), engine.stillMs(), t) : waitingFrame(t)),
			motion: engine.motion,
			input: engine.input,
			summary: engine.summary,
		};
	},
};
