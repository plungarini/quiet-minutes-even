import type { GameFrame } from '../types';
import { STEPS } from './config';
import type { View } from './engine';

export function frameOf({ step, last, canSkip }: View): GameFrame {
	const dots = STEPS.map((_, i) => (i <= step ? '●' : '○')).join('  ');
	const next = last ? 'This is the last move' : canSkip ? 'Tap to skip ahead' : '';
	return { lines: [...STEPS[step], next, '', dots], tapIdle: !canSkip };
}
