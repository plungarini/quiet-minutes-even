import type { GameFrame } from '../types';
import type { View } from './engine';

export function frameOf(view: View): GameFrame {
	if (view.done) return { lines: ['', '', 'Now take one slow breath', '', `Rest  ·  ${view.rest}`], tapIdle: true };
	const dots = Array.from({ length: view.count }, (_, i) => (i < view.marks ? '●' : '○')).join('  ');
	return { lines: [`Find ${view.count} ${view.ask}`, 'and tap once for each one', '', dots] };
}
