import type { GameFrame } from '../types';
import { EXPLAIN_MS, NO_SENSOR_MS } from './config';
import type { Dot } from './engine';

/** As wide as one dot, to balance a line around the centre. */
const DOT_SPACE = '    ';

/** Before the first motion sample: a plain "be still" minute. */
export function waitingFrame(t: number): GameFrame {
	const settling = t < NO_SENSOR_MS;
	return { lines: ['', '', settling ? 'Settle in and hold still' : 'Rest your eyes on', settling ? '' : 'one point and be still', '', '◎'] };
}

export function frameOf(dot: Dot, stillMs: number, t: number): GameFrame {
	const rows = [-2, -1, 0, 1, 2].map((row) => {
		if (row !== dot.row) return row === 0 ? '○' : '';
		if (dot.col === 0) return row === 0 ? '◎' : '●';
		const gap = '      '.repeat(Math.abs(dot.col));
		// Padding on the far side keeps the centre fixed once the line is centred.
		const home = row === 0 ? '○' : DOT_SPACE;
		const far = `${DOT_SPACE}${gap}`;
		return dot.col > 0 ? `${far}${home}${gap}●` : `●${gap}${home}${far}`;
	});
	const caption =
		t < EXPLAIN_MS ? 'The dot is your head: keep it in the ring'
		: dot.col || dot.row ? 'Hold still, or tap to bring the dot back'
		: `Keep the dot in the ring  ·  still ${Math.floor(stillMs / 1000)} s`;
	return { lines: [...rows, caption] };
}
