import type { GameFrame } from '../types';
import { PHASES } from './config';
import type { Position } from './engine';

const SHAPES = [
	['', '●', ''],
	['●', '●  ●  ●', '●'],
	['●  ●  ●', '●  ●  ●  ●  ●', '●  ●  ●'],
	['●  ●  ●  ●  ●', '●  ●  ●  ●  ●  ●  ●', '●  ●  ●  ●  ●'],
];
const FULL = SHAPES.length - 1;

/** The whole cycle on one line, with the current part marked like a menu choice. */
const rhythm = (current: number) => PHASES.map((p, i) => (i === current ? `[ ${p.label} ]` : p.label)).join('  ·  ');

export function frameOf(position: Position): GameFrame {
	if (position.intro) {
		return { lines: ['', 'Breathe with the circle', '', rhythm(-1), '', `Starting in ${Math.ceil(position.msLeft / 1000)}`] };
	}
	const { phase, into } = position;
	const { say, ms } = PHASES[phase];
	const progress = into / ms;
	const size =
		phase === 0 ? Math.floor(progress * SHAPES.length)
		: phase === 1 ? FULL
		: phase === 2 ? Math.floor((1 - progress) * SHAPES.length)
		: 0;
	return { lines: [...SHAPES[Math.min(FULL, size)], '', `${say}  ·  ${Math.ceil((ms - into) / 1000)}`, rhythm(phase)] };
}
