import type { GameFrame } from '../types';
import { SWEEP_STEPS } from './config';
import type { Step } from './engine';

export function frameOf(step: Step): GameFrame {
	if (step.part === 'look') return { lines: step.instruction ? ['', '', 'Look at the farthest', 'thing you can see'] : ['', '', 'Keep looking far away'] };
	if (step.part === 'blink') return { lines: ['', '', 'Blink slowly, along with these eyes', '', step.closed ? '—   —' : '○   ○'] };
	const { position } = step;
	return { lines: ['', 'Follow the dot with your eyes', '', `${'·  '.repeat(position)}●${'  ·'.repeat(SWEEP_STEPS - position)}`] };
}
