import { devClockShift } from './dev-clock';

export interface DevParams {
	shift: number | null;
	game: string | null;
	reset: boolean;
	focusSeconds: number;
	offline: boolean;
}

/**
 * Development only: `?clock=14:59:30` shifts the clock, `?game=breathe` forces a game, `?reset` clears storage,
 * `?focus=20` cuts a focus block to 20 seconds, `?offline` points at a server that is not there.
 */
export function devParams(): DevParams {
	if (!import.meta.env.DEV) return { shift: null, game: null, reset: false, focusSeconds: 0, offline: false };
	const params = new URLSearchParams(location.search);
	return {
		shift: devClockShift(params.get('clock'), Date.now(), sessionStorage),
		game: params.get('game'),
		reset: params.has('reset'),
		focusSeconds: Number(params.get('focus')) || 0,
		offline: params.has('offline'),
	};
}
