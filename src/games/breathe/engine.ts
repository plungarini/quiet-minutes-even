import { BREATHS, PHASES } from './config';

const CYCLE_MS = PHASES.reduce((sum, p) => sum + p.ms, 0);
/** Whatever the breaths leave of the minute shows the rhythm before it starts. */
export const INTRO_MS = 60_000 - BREATHS * CYCLE_MS;

/** Where the minute is: still in the intro, or in a part of a breath and how far into that part. */
export type Position = { intro: true; msLeft: number } | { intro: false; phase: number; into: number };

export function positionAt(t: number): Position {
	if (t < INTRO_MS) return { intro: true, msLeft: INTRO_MS - t };
	let into = (t - INTRO_MS) % CYCLE_MS;
	let phase = 0;
	while (into >= PHASES[phase].ms) into -= PHASES[phase++].ms;
	return { intro: false, phase, into };
}

export const summary = () => `You took ${BREATHS === 4 ? 'four' : BREATHS} slow breaths`;
